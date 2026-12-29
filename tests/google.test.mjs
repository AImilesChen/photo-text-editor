import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {generateKeyPair,SignJWT,base64url} from 'jose'
import {account,validateIdentity} from '../scripts/google-auth.mjs'
const root='https://phototexteditor.net',base=root+'/api/account/'
const env={GOOGLE_CLIENT_ID:'example-client',GOOGLE_CLIENT_SECRET:'fixture'}
const req=(path,cookie='',extra={})=>new Request(base+path,{headers:{cookie,'sec-fetch-site':'same-origin',...extra.headers},method:extra.method||'GET'})
const post=(action,cookie,origin=root,email='test@example.invalid')=>req(action,cookie,{method:'POST',headers:{origin,'x-pte-action':action,'x-pte-account':encodeURIComponent(email)}})
const readCookie=(res,name)=>res.headers.getSetCookie().find(s=>s.startsWith('__Host-pte_'+name+'=')).split(';')[0]
function database(){
 const sqlite=new DatabaseSync(':memory:')
 sqlite.exec(readFileSync('db/migrations/001_accounts.sql','utf8'))
 return {sqlite,prepare(sql){return {bind(...values){
  const args=values.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x),st=sqlite.prepare(sql)
  return {first:()=>st.get(...args)||null,run:()=>({meta:st.run(...args)})}
 }}},batch(list){
  sqlite.exec('BEGIN')
  try{const results=list.map(s=>s.run());sqlite.exec('COMMIT');return results}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }}
}
test('Only accept a signed Google identity for this client and this login',async()=>{
 const {privateKey,publicKey}=await generateKeyPair('RS256')
 const claims={iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID,nonce:'example',sub:'id',email:'test@example.invalid',email_verified:true,exp:Math.floor(Date.now()/1000)+600}
 const verify=async overrides=>validateIdentity(await new SignJWT({...claims,...overrides}).setIssuedAt().setProtectedHeader({alg:'RS256'}).sign(privateKey),publicKey,env.GOOGLE_CLIENT_ID,'example')
 assert.equal((await verify({})).subject,'id')
 for(const change of [{exp:1},{iss:'other'},{nonce:'other'},{email_verified:false},{aud:'other'},{azp:'other'},{sub:''}])await assert.rejects(verify(change))
})
test('Google callback, state, PKCE, account isolation, logout and deletion on SQLite',async()=>{
 const DB=database(),config={...env,DB}
 const route=(r,redeem)=>account(r,config,redeem)
 const denied=await route(new Request(base+'google/start'))
 assert.equal(denied.status,403)
 async function login(sub,email='test@example.invalid',prior=''){
  const launch=await route(req('google/start'))
  const params=new URL(launch.headers.get('location')).searchParams
  assert.equal(params.get('redirect_uri'),base+'google/callback')
  assert.equal(params.get('scope'),'openid email')
  assert.ok(!params.has('client_secret'))
  const flow=readCookie(launch,'google'),cb='google/callback?state='+params.get('state')
  const bad=async()=>assert.fail('must not exchange')
  assert.match(await (await route(req(cb+'&code=x'),bad)).text(),/Sign-in failed \(state\)/)
  assert.match(await (await route(req('google/callback?state=wrong&code=x',flow),bad)).text(),/Sign-in failed \(state\)/)
  assert.match(await (await route(req(cb+'&error=access_denied',flow),bad)).text(),/Sign-in cancelled/)
  let called=false
  const result=await route(req(cb+'&code=one',flow+'; '+prior),async(_,code,verifier,nonce)=>{
   assert.equal(code,'one')
   assert.equal(params.get('nonce'),nonce)
   assert.equal(params.get('code_challenge'),base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))))
   called=true
   return {subject:sub,email}
  })
  assert.ok(called)
  assert.equal(result.status,200)
  assert.equal(result.headers.get('location'),null)
  if((await result.text()).includes('Sign-in failed'))return null
  assert.match(result.headers.getSetCookie().join(' '),/Secure; HttpOnly; SameSite=Strict/)
  return readCookie(result,'session')
 }
 const session=async cookie=>(await (await route(req('session',cookie))).json()).user
 const first=await login('one')
 assert.equal((await session(first)).email,'test@example.invalid')
 assert.equal(await login('two'),null)
 const second=await login('two','other@example.invalid')
 const next=await login('one',undefined,first)
 assert.equal(await session(first),null)
 assert.equal((await route(post('logout',next,'https://other.invalid'))).status,403)
 assert.equal((await route(post('delete',second))).status,401)
 assert.equal((await route(post('delete',next))).status,200)
 assert.equal(await session(next),null)
 assert.equal((await session(second)).email,'other@example.invalid')
 assert.equal(DB.sqlite.prepare('SELECT COUNT(*) n FROM identities').get().n,1)
 assert.equal((await route(post('logout',second))).status,200)
 assert.equal(await session(second),null)
 const last=await login('two','other@example.invalid')
 DB.sqlite.exec('UPDATE sessions SET created_at=1,expires_at=2')
 assert.equal(await session(last),null)
 DB.sqlite.close()
})
