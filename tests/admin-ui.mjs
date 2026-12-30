import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
import {operations} from '../scripts/operations.mjs'
import {billing} from '../scripts/stripe-api.mjs'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {ensure} from '../scripts/stripe-ledger.mjs'

const store=new DatabaseSync(':memory:')
for(const path of ['001_accounts','003_vision'])store.exec(readFileSync('db/migrations/'+path+'.sql','utf8'))
const DB={prepare(sql){
 let args=[]
 return {bind(...v){args=v;return this},all(){return {results:store.prepare(sql).all(...args)}},first(){return this.all().results[0]},run(){return {meta:store.prepare(sql).run(...args)}}}
},batch:items=>items.map(i=>i.all())}
await ensure(DB)
const email='test@example.invalid',id=crypto.randomUUID(),at=Math.floor(Date.now()/1000)
store.prepare('INSERT INTO users(id,email,verified_at,created_at,updated_at) VALUES(?,?,?,?,?)').run(id,email,at,at,at)
store.prepare("INSERT INTO identities VALUES('google','test',?,?)").run(id,at)
const env={DB,PTE_OPERATOR_SHA256:createHash('sha256').update(email).digest('hex'),PTE_STRIPE_CONFIG:JSON.stringify({site:'phototexteditor.net',live:false,secret:'sk_test_fixture',signing:'fixture'})}
const b=await launch(),errors=[]
try{
 const p=await b.newPage()
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>errors.push(e.message))
 let admin=null
 const url='http://127.0.0.1:8793'
 await p.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname
  if(path==='/api/account/session')return route.fulfill({json:{user:{id,email,admin:true}}})
  if(['/api/admin','/api/feedback','/api/billing/status','/api/billing/orders','/api/billing/periods','/api/billing/request'].includes(path)){
   const handle=path.startsWith('/api/billing/')?billing:operations
   const res=await handle(new Request(url+path,{method:'POST',headers:req.headers(),body:req.postData()}),env,()=>admin)
   return route.fulfill({status:res.status,json:await res.json()})
  }
  if(!req.url().startsWith(url+'/')||req.method()!=='GET')throw Error('nonlocal request')
  return route.continue()
 })
 await p.goto(url+'/admin')
 await p.locator('[data-a=login]').waitFor()
 admin=id
 await p.reload()
 await p.waitForSelector('.chart svg')
 for(const width of [1366,390,320]){
  await p.setViewportSize({width,height:820})
  for(const key of ['users','feedback','credits','orders','subs','refunds','logs','settings','stats','ocr','home']){
   await p.goto(url+'/admin#'+key)
   await p.locator('nav [data-a="go:'+key+'"][aria-current]').waitFor({state:'attached'})
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,key+width)
   if(key==='users'){
    await p.locator('tbody tr').first().click()
    await p.click('[data-a=credit]')
    await p.fill('#delta','10')
    await p.fill('#note','test')
    await p.click('[data-a=check]')
    await p.waitForSelector('[data-a=commit]')
    await p.click('dialog .square')
   }
  }
 }
 const order=crypto.randomUUID()
 store.prepare("INSERT INTO pte_orders VALUES(?,?,'pack_lite','price','session',NULL,'paid',?,?,0)").run(order,id,at,at)
 await p.goto(url+'/refund-policy')
 await p.locator('article a[href="/account#billing"]').first().click()
 await p.waitForURL(url+'/account#billing')
 await p.click('[data-a^="request:"]')
 await p.waitForSelector('#request-period')
 assert.deepEqual(errors,[])
 console.log('Admin gate, local data, eleven views and credit confirmation tested at 1366/390/320.')
}finally{await b.close();if(errors.length)console.error(errors)}
