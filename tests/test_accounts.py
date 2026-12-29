"""Isolated SQLite migration, ownership and ledger checks. Never touches the local account file."""
import sys, unittest, tempfile, sqlite3, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import accounts as a

class AccountTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path=Path(folder.name)/'test.sqlite3'
        a.migrate(path)
        a.migrate(path)
        self.db=db=a.connect(path)
        self.addCleanup(db.close)
        for uid in ('a','b'):
            db.execute('INSERT INTO users(id,email,created_at,updated_at) VALUES(?,?,1,1)',(uid,uid+'@example.invalid'))
            db.execute("INSERT INTO edit_jobs VALUES (?,?,?,'running',3,1,NULL)",(uid,uid,'same-request-key'))
            db.execute("INSERT INTO credit_batches VALUES (?,?,'trial',?,NULL,1,NULL)",(uid,uid,uid))
        db.commit()

    def test_migrations_and_identity(self):
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM schema_history').fetchone()[0],2)
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(),[])
        self.db.execute("INSERT INTO identities VALUES('google','subject','a',1)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO identities VALUES('google','subject','b',2)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO edit_jobs VALUES('new','a','same-request-key','pending',1,1,NULL)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO users(id,email,created_at,updated_at) VALUES('c','A@example.invalid',2,2)")

    def test_auth_validation_and_expiry(self):
        now=int(time.time())
        self.db.execute("INSERT INTO sessions VALUES (?, 'a', 1, ?)",(b'key',now))
        self.assertIsNone(a.owner(self.db,b'key',now))
        self.assertEqual(a.owner(self.db,b'key',now-1),'a')
        self.db.commit()
        for data in ({'email':'x'},{'email':'x@test.invalid','password':'short'},{'email':[]}):
            with self.assertRaises(a.Invalid),self.db:
                a.handle(self.db,'register',data,b'')
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM users').fetchone()[0],2)

    def entry(self,ref,kind,delta,job=None):
        self.db.execute("INSERT INTO credit_entries VALUES (?, 'a','a',?,?,?,?,1)",(ref,job,ref,kind,delta))

    def test_scoped_history_and_entries(self):
        self.db.execute("INSERT INTO saved_edits VALUES('a','a','private','result',500,NULL)")
        self.entry('1','grant',3)
        self.assertEqual(len(a.profile(self.db,'a',2)['edits']),1)
        self.assertEqual(a.profile(self.db,'b',2)['edits'],[])
        self.assertEqual(a.profile(self.db,'b',2)['entries'],[])
        self.assertEqual(a.profile(self.db,'a',501)['edits'],[])
        with self.assertRaises(sqlite3.IntegrityError):
            self.entry('2','hold',-1,'b')

    def test_success_debits_once(self):
        self.entry('1','grant',2)
        self.entry('2','hold',-1,'a')
        self.entry('3','settle',0,'a')
        for values in [('4','hold',-1,'a'),('5','release',1,'a'),('6','settle',0,'a'),('7','grant',1,None)]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.entry(*values)
        self.assertEqual(a.profile(self.db,'a',2)['balance'],1)

    def test_failure_releases_once(self):
        self.entry('1','grant',1)
        with self.assertRaises(sqlite3.IntegrityError):
            self.entry('2','hold',-2,'a')
        self.entry('3','hold',-1,'a')
        with self.assertRaises(sqlite3.IntegrityError):
            self.entry('4','release',2,'a')
        self.entry('5','release',1,'a')
        with self.assertRaises(sqlite3.IntegrityError):
            self.entry('6','release',1,'a')
        self.assertEqual(a.profile(self.db,'a',2)['balance'],1)

if __name__=='__main__':
    unittest.main()
