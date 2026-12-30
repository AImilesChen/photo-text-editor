import assert from 'node:assert/strict'
import fs from 'node:fs'
import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {Miniflare,Response,convertV4MiniflareOptions} from 'miniflare'
import {createHash} from 'node:crypto'
import {checkAdmin} from './operations.mjs'

// Run the actual Worker bundle against local D1 and a synthetic OpenID provider.
const {privateKey,publicKey}=await generateKeyPair('RS256')
const pub={...await exportJWK(publicKey),alg:'RS256',kid:'testing'}
const root='https://phototexteditor.net/api/account/',id='fixture'
let nonce,redirect=false
const config=JSON.parse(fs.readFileSync('wrangler.jsonc'))
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,compatibilityDate:config.compatibility_date,
 script:fs.readFileSync('.cache/checked-worker/edge.js','utf8'),
 d1Databases:['DB'],bindings:{PTE_OPERATOR_SHA256:createHash('sha256').update('example@example.invalid').digest('hex'),PTE_STRIPE_CONFIG:JSON.stringify({site:'phototexteditor.net',live:false,secret:'sk_test_'+'0'.repeat(24),signing:'fixture-only'}),GOOGLE_CLIENT_ID:id,GOOGLE_CLIENT_SECRET:'fixture-only'},
 outboundService:async req=>{
  const u=new URL(req.url)
  if(u.hostname==='www.googleapis.com')return Response.json({keys:[pub]})
  assert.equal(u.href,'https://oauth2.googleapis.com/token')
  assert.equal(req.method,'POST')
  assert.equal(req.headers.get('content-type'),'application/x-www-form-urlencoded')
  const body=new URLSearchParams(await req.text())
  assert.equal(body.get('redirect_uri'),root+'google/callback')
  assert.equal(body.get('code'),'test')
  if(redirect)return new Response(null,{status:302,headers:{location:'https://example.invalid/'}})
  const token=await new SignJWT({nonce,email_verified:true,email:'example@example.invalid'}).setSubject('example').setProtectedHeader({alg:'RS256',kid:'testing'}).setIssuer('https://accounts.google.com').setAudience(id).setIssuedAt().setExpirationTime('10m').sign(privateKey)
  return Response.json({id_token:token})
 }
}))
try{
 const DB=await mf.getD1Database('DB')
 for(const sql of fs.readFileSync('db/migrations/003_vision.sql','utf8').replace(/--.*$/gm,'').split(';').filter(s=>s.trim()))await DB.prepare(sql).run()
 for(const sql of fs.readFileSync('db/migrations/001_accounts.sql','utf8').replace(/--.*$/gm,'').split(';').filter(s=>s.trim()))await DB.prepare(sql).run()
 const request=(url,headers)=>mf.dispatchFetch(root+url,{headers,redirect:'manual'})
 const attempt=async()=>{
  const first=await request('google/start',{'sec-fetch-site':'same-origin'})
  const params=new URL(first.headers.get('location')).searchParams
  nonce=params.get('nonce')
  return request('google/callback?code=test&state='+params.get('state'),{cookie:first.headers.get('set-cookie').split(';')[0]})
 }
 const result=await attempt()
 assert.equal(result.status,200)
 assert.equal(result.headers.get('location'),null)
 const html=await result.text()
 assert.match(html,/statusCode='success'/)
 assert.doesNotMatch(html,/script[^>]+src=|google\/result|example@example.invalid|fixture-only/)
 assert.ok(result.headers.get('content-security-policy').includes("'nonce-"+html.match(/<script nonce="([^"]+)"/)[1]+"'"))
 assert.match(result.headers.get('cache-control'),/no-store/)
 const cookie=result.headers.getSetCookie().find(s=>s.startsWith('__Host-pte_session=')).split(';')[0]
 const session=await request('session',{cookie})
 assert.equal((await session.json()).user.email,'example@example.invalid')
 const bill=(action,data,auth=cookie)=>mf.dispatchFetch('http://localhost/api/billing/'+action,{method:'POST',headers:{cookie:auth,origin:'http://localhost','X-PTE-Action':action},body:JSON.stringify(data)})
 const batch=crypto.randomUUID()
 for(const action of ['download','unlock','status','checkout','portal'])assert.equal((await bill(action,{batch},'')).status,401)
 const info=await (await bill('download',{batch})).json()
 assert.equal(info.trial,3)
 const unlock=id=>bill('unlock',{batch:id,account:info.account,source:'free'})
 for(const response of await Promise.all([unlock(batch),unlock(batch)]))assert.equal((await response.json()).credits,2)
 const codes=await Promise.all([1,2,3].map(async()=> (await unlock(crypto.randomUUID())).status))
 assert.deepEqual(codes.sort(),[200,200,402])
 assert.equal((await (await bill('download',{batch})).json()).unlocked,true)
 console.log('Worker D1 guest block, per-account free unlocks and concurrency passed.')
 await checkAdmin(mf,DB,cookie,info.account)
 redirect=true
 assert.match(await (await attempt()).text(),/Sign-in failed \(exchange\)/)
 assert.equal((await DB.prepare('SELECT count(*) as n FROM sessions').first()).n,1)
 console.log('Worker sign-in, D1 session and redirect rejection passed using local fixtures.')
}finally{await mf.dispose()}
