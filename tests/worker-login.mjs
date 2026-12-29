import assert from 'node:assert/strict'
import fs from 'node:fs'
import {generateKeyPair,exportJWK,SignJWT} from 'jose'
import {Miniflare,Response,convertV4MiniflareOptions} from 'miniflare'

// Run the actual Worker bundle against local D1 and a synthetic OpenID provider.
const {privateKey,publicKey}=await generateKeyPair('RS256')
const pub={...await exportJWK(publicKey),alg:'RS256',kid:'testing'}
const root='https://phototexteditor.net/api/account/',id='fixture'
let nonce,redirect=false
const config=JSON.parse(fs.readFileSync('wrangler.jsonc'))
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,compatibilityDate:config.compatibility_date,
 script:fs.readFileSync('.cache/checked-worker/edge.js','utf8'),
 d1Databases:['DB'],bindings:{GOOGLE_CLIENT_ID:id,GOOGLE_CLIENT_SECRET:'fixture-only'},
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
 redirect=true
 assert.match(await (await attempt()).text(),/Sign-in failed \(exchange\)/)
 assert.equal((await DB.prepare('SELECT count(*) as n FROM sessions').first()).n,1)
 console.log('Worker sign-in, D1 session and redirect rejection passed using local fixtures.')
}finally{await mf.dispose()}
