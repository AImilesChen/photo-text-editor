import {createRemoteJWKSet, jwtVerify, base64url} from 'jose'
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const root='https://phototexteditor.net', base='/api/account/', callback=root+base+'google/callback'
const sessionKey='__Host-pte_session', flowKey='__Host-pte_google'
const ttl=604800, seconds=()=>Math.floor(Date.now()/1000)
const fresh=()=>base64url.encode(crypto.getRandomValues(new Uint8Array(32)))
const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
const challenge=async s=>base64url.encode(new Uint8Array(await hash(s)))
const opts={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}
const json=(data,status=200)=>Response.json(data,{status,headers:opts})
const jump=location=>new Response(null,{status:303,headers:{...opts,location}})
function cookie(req,key){
 const line=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))
 return line?.slice(key.length+1)||''
}
function set(res,key,value,age){
 res.headers.append('set-cookie',`${key}=${value}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=${key===flowKey?'Lax':'Strict'}`)
 return res
}
function finish(status,stage){
 return set(jump(base+'google/result?status='+status+(stage?'&step='+stage:'')),flowKey,'',0)
}
function resultPage(status,step){
 const hint=['start','state','consent','exchange','verify','account'].includes(step)?' ('+step+')':''
 const message=status==='success'?'Sign-in complete.':status==='cancelled'?'Sign-in cancelled.':'Sign-in failed'+hint+'. Please try again.'
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Photo Text Editor</title><main><h1>${message}</h1><p>Close this tab to return to the editor.</p><a href="/">Photo Text Editor</a></main><script type="module" src="/assets/auth-result.mjs"></script></html>`,{headers:{...opts,'content-type':'text/html; charset=utf-8'}})
}
async function start(env){
 const verifier=fresh(),state=fresh(),nonce=fresh()
 const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:'openid email',state,nonce,code_challenge:await challenge(verifier),code_challenge_method:'S256',prompt:'select_account'})
 return set(jump('https://accounts.google.com/o/oauth2/v2/auth?'+params),flowKey,[state,nonce,verifier,seconds()].join('.'),600)
}
async function exchange(env,code,verifier,nonce){
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({
  client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:verifier,
  grant_type:'authorization_code',redirect_uri:callback
 }).toString(),redirect:'manual',signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Token exchange failed')
 const {id_token}=await response.json()
 try{return await validateIdentity(id_token,keys,env.GOOGLE_CLIENT_ID,nonce)}
 catch{throw Error('verify')}
}
export async function validateIdentity(token,key,audience,nonce){
 const {payload:p}=await jwtVerify(token,key,{algorithms:['RS256'],issuer:['https://accounts.google.com','accounts.google.com'],audience,
  requiredClaims:['sub','exp','iat','nonce','email','email_verified'],clockTolerance:5,maxTokenAge:'10m'})
 if(p.nonce!==nonce || p.email_verified!==true || (p.azp!==undefined&&p.azp!==audience)
  || typeof p.sub!=='string'||!p.sub||p.sub.length>255||typeof p.email!=='string'||p.email.length>254||!/^[^\s@]+@[^\s@]+$/.test(p.email))throw Error('Identity mismatch')
 return {subject:p.sub,email:p.email}
}
// Only the Google subject links a returning user. A collision on email must fail closed.
async function signIn(db,{subject,email},previous,now){
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 const existing=await q("SELECT user_id FROM identities WHERE provider='google' AND subject=?",subject).first()
 const id=existing?.user_id||crypto.randomUUID(),secret=fresh()
 const statements=existing?[
  q("UPDATE users SET email=?,verified_at=?,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM identities WHERE provider='google' AND subject=? AND user_id=?)",email,now,now,id,subject,id)
 ]:[
  q('INSERT INTO users (id,email,verified_at,created_at,updated_at) VALUES (?,?,?,?,?)',id,email,now,now,now),
  q("INSERT INTO identities (provider,subject,user_id,linked_at) VALUES ('google',?,?,?)",subject,id,now)
 ]
 if(previous)statements.push(q('DELETE FROM sessions WHERE digest=?',previous))
 statements.push(q('DELETE FROM sessions WHERE expires_at<=?',now),
  q("INSERT OR IGNORE INTO agreements (user_id,document,version,accepted_at) VALUES (?,'terms',?,?)",id,'2026-12-29-google',now),
  q("INSERT INTO sessions (digest,user_id,created_at,expires_at) SELECT ?,user_id,?,? FROM identities WHERE provider='google' AND subject=? AND user_id=?",await hash(secret),now,now+ttl,subject,id))
 const results=await db.batch(statements)
 if(results.at(-1).meta.changes!==1)throw Error('Session unavailable')
 return secret
}
async function complete(request,env,url,previous,redeem){
 const [state,nonce,verifier,created]=cookie(request,flowKey).split('.'),params=url.searchParams,now=seconds()
 if(![state,nonce,verifier].every(v=>/^[\w-]{43}$/.test(v))||params.get('state')!==state||!Number.isInteger(+created)||+created>now||now-(+created)>600)return finish('failed','state')
 if(params.has('error'))return params.get('error')==='access_denied'?finish('cancelled'):finish('failed','consent')
 const code=params.get('code')
 if(!code||code.length>4096||params.getAll('code').length!==1)return finish('failed')
 let identity
 try{identity=await redeem(env,code,verifier,nonce)}
 catch(error){return finish('failed',error.message==='verify'?'verify':'exchange')}
 try{
  const secret=await signIn(env.DB,identity,previous,now)
  return set(finish('success'),sessionKey,secret,ttl)
 }catch{return finish('failed','account')}
}
export async function account(request,env,redeem=exchange){
 const url=new URL(request.url),action=url.pathname.slice(base.length),method=request.method
 if(url.origin!==root&&!['localhost','127.0.0.1'].includes(url.hostname))return json({error:'not_found'},404)
 const actionPost=['logout','delete'].includes(action)
 if(!actionPost&&!['session','google/start','google/callback','google/result'].includes(action))return json({error:'not_found'},404)
 if(method!==(actionPost?'POST':'GET'))return json({error:'method'},405)
 if(actionPost&&(request.headers.get('origin')!==url.origin||request.headers.get('x-pte-action')!==action))return json({error:'forbidden'},403)
 if(action==='google/result')return resultPage(url.searchParams.get('status'),url.searchParams.get('step'))
 const sid=cookie(request,sessionKey)
 const digest=/^[\w-]{43}$/.test(sid)?await hash(sid):null
 try{
  if(action==='google/start'){
   if(request.headers.get('sec-fetch-site')!=='same-origin')return json({error:'forbidden'},403)
   if(url.origin!==root||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.DB)return finish('failed','start')
   return await start(env)
  }
  if(action==='google/callback')return url.origin===root?await complete(request,env,url,digest,redeem):finish('failed')
  if(action==='session'){
   const user=digest?await env.DB.prepare('SELECT u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.digest=? AND s.expires_at>?').bind(digest,seconds()).first():null
   return json({user})
  }
  if(action==='logout'){
   if(digest)await env.DB.prepare('DELETE FROM sessions WHERE digest=?').bind(digest).run()
  }else{
   if(!digest)return json({error:'reauthenticate'},401)
   const expected=decodeURIComponent(request.headers.get('x-pte-account')||'')
   const result=await env.DB.prepare('DELETE FROM users WHERE email=? AND id=(SELECT user_id FROM sessions WHERE digest=? AND expires_at>? AND created_at>=?)').bind(expected,digest,seconds(),seconds()-600).run()
   if(result.meta.changes!==1)return json({error:'reauthenticate'},401)
  }
  return set(json({user:null}),sessionKey,'',0)
 }catch{
  return action==='google/callback'?finish('failed'):json({error:'unavailable'},503)
 }
}
