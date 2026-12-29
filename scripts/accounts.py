"""Loopback-only account service. No mail, Google tokens, uploads or checkout."""
import hashlib, hmac, json, os, re, secrets, sqlite3, threading, time
from contextlib import closing
from http.cookies import SimpleCookie, CookieError
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / '.cache' / 'accounts.sqlite3'
MIGRATIONS = ROOT / 'db' / 'migrations'
TTL = 7*86400
COOKIE = 'pte_local_session'
gate = threading.BoundedSemaphore(2)
lock = threading.Lock()
timestamps = []

def connect(path):
    db = sqlite3.connect(path,timeout=5)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db

def migrate(path=DB):
    path.parent.mkdir(parents=True,exist_ok=True)
    with closing(connect(path)) as db:
        db.execute('CREATE TABLE IF NOT EXISTS schema_history(version TEXT PRIMARY KEY, checksum TEXT NOT NULL)')
        applied = dict(db.execute('SELECT version,checksum FROM schema_history'))
        files = sorted(MIGRATIONS.glob('*.sql'))
        if set(applied) != {p.name for p in files[:len(applied)]}:
            raise RuntimeError('Unexpected migration history')
        for p in files:
            sql = p.read_text(encoding='utf8')
            checksum = digest(sql).hex()
            if p.name in applied:
                if applied[p.name] != checksum:
                    raise RuntimeError('Changed migration '+p.name)
                continue
            db.executescript('BEGIN IMMEDIATE;\n'+sql)
            db.execute('INSERT INTO schema_history VALUES (?,?)',(p.name,checksum))
            db.commit()

def digest(s):
    return hashlib.sha256(s.encode()).digest()

def derive(password,salt):
    return hashlib.scrypt(password.encode(),salt=salt,n=2**15,r=8,p=3,maxmem=64*1024**2).hex()

def encode(password):
    if not 15<=len(password)<=128 or not password.strip():
        raise Invalid(422,'password')
    salt = secrets.token_bytes(16)
    return 'scrypt-v1$'+salt.hex()+'$'+derive(password,salt)

def matches(password,stored):
    _,salt,expected = (stored or ('dummy$'+'00'*16+'$'+'00'*64)).split('$')
    return hmac.compare_digest(derive(password,bytes.fromhex(salt)),expected)

class Invalid(Exception):
    pass

def session_digest(headers):
    jar = SimpleCookie()
    try:
        jar.load(headers.get('Cookie',''))
    except CookieError:
        return b''
    return digest(jar[COOKIE].value) if COOKIE in jar else b''

def owner(db,key,now):
    row = db.execute('SELECT user_id FROM sessions WHERE digest=? AND expires_at>?',(key,now)).fetchone()
    return row[0] if row else None

def profile(db,uid,now):
    if not uid:
        return {'user':None}
    u = db.execute('SELECT id,email,display_name AS name,created_at AS createdAt,verified_at IS NOT NULL AS verified FROM users WHERE id=?',(uid,)).fetchone()
    if not u:
        return {'user':None}
    credits = db.execute('''SELECT COALESCE(SUM(e.delta),0) FROM credit_entries e JOIN credit_batches b
        ON e.batch_id=b.id WHERE e.user_id=? AND (b.expires_at IS NULL OR b.expires_at>?)''',(uid,now)).fetchone()[0]
    def rows(query,params=(uid,)):
        return [dict(r) for r in db.execute(query,params)]
    return {'user':dict(u),'balance':credits,
        'edits':rows('''SELECT j.created_at AS date,j.area_count AS areas FROM saved_edits s JOIN edit_jobs j ON s.job_id=j.id
            WHERE s.user_id=? AND s.deleted_at IS NULL AND s.expires_at>? ORDER BY date DESC LIMIT 30''',(uid,now)),
        'entries':rows('SELECT kind,delta,created_at AS date FROM credit_entries WHERE user_id=? ORDER BY date DESC LIMIT 30'),
        'orders':rows('SELECT product_code AS product,state,amount_minor AS amount,currency,created_at AS date FROM orders WHERE user_id=? ORDER BY date DESC LIMIT 30'),
        'subscriptions':rows('SELECT plan_code AS plan,state,interval FROM subscriptions WHERE user_id=? ORDER BY term_end DESC LIMIT 10')}

def handle(db,action,data,key):
    now = int(time.time())
    if action=='session':
        return profile(db,owner(db,key,now),now),None
    if action not in ('register','login','recover','logout','rename','password','delete'):
        raise Invalid(404,'not_found')
    if not isinstance(data,dict) or not all(isinstance(v,str) and len(v)<=512 for v in data.values()):
        raise Invalid(422,'invalid')
    email = data.get('email','').strip().lower()
    password = data.get('password','')
    if action in ('register','login','recover'):
        if len(email)>254 or not re.fullmatch(r'[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+',email):
            raise Invalid(422,'email')
    # Re-check the session and all credential preconditions inside one write transaction.
    db.execute('BEGIN IMMEDIATE')
    db.execute('DELETE FROM sessions WHERE expires_at<=?',(now,))
    uid = owner(db,key,now)
    if action=='logout':
        db.execute('DELETE FROM sessions WHERE digest=?',(key,))
        return {'user':None},''
    code = None
    if action in ('register','login','recover'):
        if uid:
            raise Invalid(409,'signed_in')
        row = db.execute('''SELECT u.id,c.password_hash,c.recovery_digest FROM users u
            JOIN credentials c ON u.id=c.user_id WHERE u.email=?''',(email,)).fetchone()
        if action=='register':
            hashed = encode(password)
            uid = secrets.token_hex(16)
            code = secrets.token_hex(16)
            try:
                db.execute('INSERT INTO users(id,email,created_at,updated_at) VALUES (?,?,?,?)',(uid,email,now,now))
            except sqlite3.IntegrityError:
                raise Invalid(409,'unavailable')
            db.execute('INSERT INTO credentials VALUES (?,?,?,?)',(uid,hashed,digest(code),now))
        elif action=='login':
            if not matches(password,row['password_hash'] if row else None) or not row:
                raise Invalid(401,'credentials')
            uid = row['id']
        else:
            recovery = data.get('code','').strip().lower()
            if not row or not hmac.compare_digest(row['recovery_digest'],digest(recovery)):
                raise Invalid(401,'recovery')
            uid = row['id']
    else:
        if not uid:
            raise Invalid(401,'expired')
        if data.get('userId')!=uid:
            raise Invalid(403,'owner')
        if action=='rename':
            name = data.get('name','').strip()
            if not 1<=len(name)<=60 or not name.isprintable():
                raise Invalid(422,'name')
            db.execute('UPDATE users SET display_name=?,updated_at=? WHERE id=?',(name,now,uid))
            return profile(db,uid,now),None
        auth = db.execute('SELECT password_hash FROM credentials WHERE user_id=?',(uid,)).fetchone()
        if not auth or not matches(data.get('current',''),auth[0]):
            raise Invalid(401,'current')
        if action=='delete':
            if data.get('confirm')!='DELETE':
                raise Invalid(422,'confirm')
            # Never silently remove external files, financial or subscription records.
            if any(db.execute('SELECT 1 FROM '+table+' WHERE user_id=? LIMIT 1',(uid,)).fetchone()
                   for table in ('subscriptions','orders','credit_batches','saved_edits')):
                raise Invalid(409,'retained')
            db.execute('DELETE FROM users WHERE id=?',(uid,))
            return {'user':None},''
    if action in ('recover','password'):
        code = secrets.token_hex(16)
        db.execute('UPDATE credentials SET password_hash=?,recovery_digest=?,changed_at=? WHERE user_id=?',
                   (encode(password),digest(code),now,uid))
        db.execute('DELETE FROM sessions WHERE user_id=?',(uid,))
        db.execute('DELETE FROM email_challenges WHERE user_id=?',(uid,))
    token = secrets.token_urlsafe(32)
    db.execute('INSERT INTO sessions VALUES (?,?,?,?)',(digest(token),uid,now,now+TTL))
    result = profile(db,uid,now)
    if code:
        result['recoveryCode'] = code
    return result,token

def respond(handler,action,host,path=DB):
    write = handler.command=='POST'
    if write and (handler.headers.get('Origin')!='http://'+host or handler.headers.get_content_type()!='application/json'):
        return handler.send(403,{'error':'origin'})
    if write==(action=='session'):
        return handler.send(405,{'error':'method'})
    if not gate.acquire(False):
        return handler.send(429,{'error':'busy'})
    try:
        data = {}
        if write:
            size = int(handler.headers.get('Content-Length','0'))
            if not 0<size<=4096:
                raise Invalid(413,'size')
            data = json.loads(handler.rfile.read(size))
            if action not in ('logout','rename'):
                with lock:
                    t = time.monotonic()
                    timestamps[:] = [a for a in timestamps if t-a<60]
                    if len(timestamps)>=30:
                        raise Invalid(429,'limit')
                    timestamps.append(t)
        with closing(connect(path)) as db, db:
            result,token = handle(db,action,data,session_digest(handler.headers))
        cookie = None if token is None else f'{COOKIE}={token}; Path=/api/account; HttpOnly; SameSite=Strict; Max-Age={TTL if token else 0}'
        return handler.send(200,result,cookie=cookie)
    except Invalid as e:
        return handler.send(e.args[0],{'error':e.args[1]})
    except (ValueError,RecursionError):
        return handler.send(400,{'error':'invalid'})
    except sqlite3.Error:
        return handler.send(503,{'error':'database'})
    finally:
        gate.release()

if __name__=='__main__':
    migrate()
    print('Local account database ready.')
