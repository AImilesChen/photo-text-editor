import {operator,suspended} from './ops-schema.mjs'
import {ensure} from './stripe-ledger.mjs'
import {createRemoteJWKSet, jwtVerify, base64url} from 'jose'
import {visionAvailable} from './vision.mjs'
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
 return set(resultPage(status,stage),flowKey,'',0)
}
function resultPage(status,step){
 // Only fixed server-side values enter the script. Never echo OAuth parameters.
 const outcome=['success','cancelled'].includes(status)?status:'failed'
 const nonce=fresh()
 const hint=['start','state','consent','exchange','verify','account'].includes(step)?' ('+step+')':''
 const message=outcome==='success'?'Signed in':outcome==='cancelled'?'Sign-in cancelled':'Sign-in failed'+hint
 const headers={...opts,'content-type':'text/html; charset=utf-8',
  'content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`}
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Photo Text Editor</title>
<script nonce="${nonce}">
try{history.replaceState(null,'','/')}catch{}
const statusCode='${outcome}'
try{
 const channel=new BroadcastChannel('pte-account')
 channel.postMessage(statusCode)
 channel.close()
}catch{}
if(statusCode!=='failed')window.close()
</script>
<style nonce="${nonce}">body{display:grid;place-items:center;margin:0;min-height:100dvh;font:16px/1.5 system-ui;color:#14203a;background:#fafafa}main{max-width:24rem;padding:24px}strong,a{color:#214ce0}h1{font-size:25px;margin:20px 0 0}p{color:#495970}@media(prefers-reduced-motion:no-preference){main{animation:reveal .15s .35s backwards}@keyframes reveal{from{opacity:0}}}</style>
<main><strong>Photo Text Editor</strong><h1>${message}</h1><p>${outcome==='failed'?'Return to your editor tab and try signing in again.':'You can close this window and return to your editor tab.'}</p><a href="/">Open Photo Text Editor</a></main></html>`,{headers})
}
async function start(env){
 const verifier=fresh(),state=fresh(),nonce=fresh()
 const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:'openid email',state,nonce,code_challenge:await challenge(verifier),code_challenge_method:'S256'})
 return set(jump('https://accounts.google.com/o/oauth2/v2/auth?'+params),flowKey,[state,nonce,verifier,seconds()].join('.'),600)
}
async function exchange(env,code,verifier,nonce){
 // Overlap the cold public key fetch with the token exchange. jose still verifies every token.
 const warming=keys.fresh?null:keys.reload().catch(()=>{})
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({
  client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:verifier,
  grant_type:'authorization_code',redirect_uri:callback
 }).toString(),redirect:'manual',signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Token exchange failed')
 const {id_token}=await response.json()
 await warming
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
 const id=crypto.randomUUID(),secret=fresh()
 const owner="SELECT user_id FROM identities WHERE provider='google' AND subject=?"
 // Resolve the owner in the transaction so a returning login needs only one D1 trip.
 const statements=[
  q(`INSERT INTO users (id,email,verified_at,created_at,updated_at)
     SELECT ?,?,?,?,? WHERE NOT EXISTS (${owner})`,id,email,now,now,now,subject),
  q(`INSERT INTO identities (provider,subject,user_id,linked_at)
     SELECT 'google',?,?,? WHERE NOT EXISTS (${owner})`,subject,id,now,subject),
  q(`UPDATE users SET email=?,verified_at=?,updated_at=? WHERE id=(${owner}) AND email<>? COLLATE BINARY`,email,now,now,subject,email)
 ]
 if(previous)statements.push(q('DELETE FROM sessions WHERE digest=?',previous))
 statements.push(q('DELETE FROM sessions WHERE expires_at<=?',now),
  q(`INSERT OR IGNORE INTO agreements (user_id,document,version,accepted_at) VALUES ((${owner}),'terms',?,?)`,subject,'2026-12-29-google',now),
  q(`INSERT INTO sessions (digest,user_id,created_at,expires_at) VALUES (?,(${owner}),?,?)`,await hash(secret),subject,now,now+ttl))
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
export async function sessionOwner(request,env){
 const sid=cookie(request,sessionKey)
 if(!/^[\w-]{43}$/.test(sid))return null
 const id=(await env.DB.prepare('SELECT user_id FROM sessions WHERE digest=? AND expires_at>?').bind(await hash(sid),seconds()).first())?.user_id
 if(id&&env.PTE_OPERATOR_SHA256)await ensure(env.DB)
 return await suspended(env,id)?null:id
}
export async function account(request,env,redeem=exchange){
 const url=new URL(request.url),action=url.pathname.slice(base.length),method=request.method
 if(url.origin!==root&&!['localhost','127.0.0.1'].includes(url.hostname))return json({error:'not_found'},404)
 const actionPost=['logout','delete'].includes(action)
 if(!actionPost&&!['session','google/start','google/callback'].includes(action))return json({error:'not_found'},404)
 if(method!==(actionPost?'POST':'GET'))return json({error:'method'},405)
 if(actionPost&&(request.headers.get('origin')!==url.origin||request.headers.get('x-pte-action')!==action))return json({error:'forbidden'},403)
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
   const user=digest?await env.DB.prepare('SELECT u.email,u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.digest=? AND s.expires_at>?').bind(digest,seconds()).first():null
   if(user&&env.PTE_OPERATOR_SHA256){
    await ensure(env.DB)
    if(await suspended(env,user.id))return set(json({user:null,suspended:true}),sessionKey,'',0)
    if(await operator(user.email,env))user.admin=true
   }
   return json(user&&await visionAvailable(env)?{user,cloudScan:true}:{user})
  }
  if(action==='logout'){
   if(digest)await env.DB.prepare('DELETE FROM sessions WHERE digest=?').bind(digest).run()
  }else{
   if(!digest)return json({error:'reauthenticate'},401)
   if(env.PTE_STRIPE_CONFIG){
    await ensure(env.DB)
    const billing=await env.DB.prepare(`SELECT 1 FROM pte_orders o JOIN sessions s ON o.owner=s.user_id
      WHERE s.digest=? AND s.expires_at>? AND (o.state IN ('processing','active','past_due') OR (o.state='open' AND o.expires>?)) LIMIT 1`).bind(digest,seconds(),seconds()).first()
    if(billing)return json({error:'billing_active'},409)
   }
   const expected=decodeURIComponent(request.headers.get('x-pte-account')||'')
   const result=await env.DB.prepare('DELETE FROM users WHERE email=? AND id=(SELECT user_id FROM sessions WHERE digest=? AND expires_at>? AND created_at>=?)').bind(expected,digest,seconds(),seconds()-600).run()
   if(result.meta.changes!==1)return json({error:'reauthenticate'},401)
  }
  return set(json({user:null}),sessionKey,'',0)
 }catch{
  return action==='google/callback'?finish('failed'):json({error:'unavailable'},503)
 }
}
