// Run after npm run test:worker. All outbound traffic is handled locally.
import {Miniflare,Response,convertV4MiniflareOptions} from 'miniflare'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import {vision} from '../scripts/vision.mjs'
const origin='https://phototexteditor.net'
const now=Date.parse('2027-04-15T01:00:00Z')
let calls=0,fail=false
const body=await sharp({create:{width:200,height:60,channels:3,background:'white'}}).jpeg().toBuffer()
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,compatibilityDate:'2026-05-01',d1Databases:['DB'],
 script:'Date.now=()=>'+now+';\n'+fs.readFileSync('.cache/checked-worker/edge.js','utf8'),
 bindings:{VISION_ENABLED:'true',GOOGLE_VISION_API_KEY:'mock-only'},
 outboundService:async req=>{
  calls++
  assert.equal(req.url,'https://vision.googleapis.com/v1/images:annotate')
  assert.equal(req.headers.get('x-goog-api-key'),'mock-only')
  assert.deepEqual(await req.json(),{requests:[{image:{content:body.toString('base64')},features:[{type:'TEXT_DETECTION'}]}]})
  if(fail)return Response.json({error:'private diagnostic'},{status:503})
  const word={description:'SHOP',boundingPoly:{vertices:[{},{x:50},{x:50,y:35},{y:35}]}}
  return Response.json({responses:[{textAnnotations:[word,word]}]})
 }
}))
try{
 const DB=await mf.getD1Database('DB')
 const run=(sql,...params)=>DB.prepare(sql).bind(...params).run()
 const count=()=>DB.prepare('SELECT count(*) n FROM vision_requests').first('n')
 for(const file of ['001_accounts','003_vision'])
  for(const sql of fs.readFileSync('db/migrations/'+file+'.sql','utf8').replace(/--.*$/gm,'').split(';').filter(s=>s.trim()))await DB.prepare(sql).run()
 const cookie=i=>'__Host-pte_session='+String(i).padStart(43,'x')
 for(let i=1;i<=6;i++){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cookie(i).split('=')[1]))
  await run('INSERT INTO users(id,email,created_at,updated_at) VALUES(?,?,1,1)',String(i),i+'@example.invalid')
  await run('INSERT INTO sessions VALUES(?,?,1,?)',digest,String(i),now/1000+300)
 }
 const call=(i,headers={},file=body)=>mf.dispatchFetch(origin+'/api/vision',{method:'POST',headers:{
  cookie:cookie(i),origin,'sec-fetch-site':'same-origin','content-type':'image/jpeg',
  'X-PTE-Request':crypto.randomUUID(),'X-PTE-Consent':'google-vision-v1',...headers},body:file})
 const session=async()=> (await mf.dispatchFetch(origin+'/api/account/session',{headers:{cookie:cookie(1)}})).json()
 assert.equal((await vision(new Request(origin,{method:'POST'}),{DB})).status,503)
 assert.equal((await call(0)).status,401)
 assert.equal((await call(1,{origin:'https://example.invalid'})).status,403)
 assert.equal((await call(1,{'X-PTE-Consent':'no'})).status,403)
 assert.equal((await call(1,{},Buffer.from('PDF'))).status,400)
 assert.equal((await call(1)).status,429)
 assert.equal((await session()).cloudScan,undefined)
 await assert.rejects(run('INSERT INTO vision_grants VALUES(?,?)','2027-04',1001))
 await run('INSERT INTO vision_grants VALUES(?,?)','2027-04',1000)
 assert.equal((await session()).cloudScan,true)
 assert.equal(calls,0)
 const replay={'X-PTE-Request':crypto.randomUUID()}
 const first=await call(1,replay)
 assert.equal(first.status,200)
 assert.equal((await first.json()).words[0].text,'SHOP')
 assert.equal((await call(1)).status,429)
 assert.equal((await call(2,replay)).status,429)
 fail=true
 const error=await call(2)
 assert.equal(error.status,503)
 assert.deepEqual(await error.json(),{error:'unavailable'})
 assert.equal(calls,2)
 fail=false
 await run("DELETE FROM users WHERE id='2'")
 assert.equal(await count(),2)
 await run("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<997) INSERT INTO vision_requests SELECT 'test'||x,'2027-04',1,NULL FROM n")
 assert.equal(await count(),999)
 const final=await Promise.all([3,4,5,6].map(i=>call(i)))
 assert.deepEqual(final.map(r=>r.status).sort(),[200,429,429,429])
 assert.equal((await session()).cloudScan,undefined)
 assert.equal(await count(),1000)
 assert.equal(calls,3)
 await run('DROP TABLE vision_requests')
 assert.equal((await call(5)).status,503)
 assert.equal(calls,3)
 console.log('Local Worker and D1 passed. Disabled, consent, authorization, rate, replay, failures, account deletion, four concurrent requests for slot 1000, missing table. No real network.')
}finally{await mf.dispose()}
