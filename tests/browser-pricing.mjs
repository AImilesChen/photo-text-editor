// Exercise /pricing without signing in, uploading images or starting checkout.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'
const base='https://phototexteditor.net'
const live=process.argv.includes('--live')
const manifest=JSON.parse(fs.readFileSync('.release/hashes.json'))
const local=f=>fs.readFileSync('.release/web/'+f)
const sha=b=>createHash('sha256').update(b).digest('hex')
const out='evidence/price-launch/'+(live?'production':'local')
fs.mkdirSync(out,{recursive:true})
const csp=local('_headers').toString().match(/Content-Security-Policy: (.+)/)[1]
const b=await launch()
try{
 const page=await b.newPage({serviceWorkers:'block',viewport:{width:1366,height:925}})
 page.setDefaultTimeout(6500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,115))})
 page.on('response',res=>{if(res.status()>=400)errors.push([res.url(),res.status()])})
 await page.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),file=u.pathname==='/pricing'?'pricing.html':u.pathname.slice(1)
  if(u.origin!==base||r.method()!=='GET'){errors.push('unexpected request');return route.abort()}
  if(u.pathname==='/api/account/session')return route.fulfill({json:{user:null}})
  if(!Object.hasOwn(manifest,file)){errors.push(file);return route.abort()}
  if(live)return route.continue()
  return route.fulfill({path:'.release/web/'+file,headers:{'Content-Security-Policy':csp}})
 })
 const res=await page.goto(base+'/pricing',{waitUntil:'load',timeout:45000})
 assert.equal(res.status(),200)
 assert.equal(sha(await res.body()),manifest['pricing.html'])
 assert.doesNotMatch(res.headers()['x-robots-tag']||'',/noindex/)
 assert.equal(await page.getAttribute('link[rel=canonical]','href'),base+'/pricing')
 assert.equal(await page.getAttribute('meta[name=robots]','content'),'index,follow')
 assert.equal(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent()).url,base+'/pricing')
 assert.equal(await page.locator('h1').count(),1)
 assert.equal(await page.locator('main details').count(),10)
 await page.evaluate(()=>document.fonts.ready)
 console.log('Page',res.status(),await page.title(),errors)
 for(const a of await page.locator('a').evaluateAll(as=>as.map(a=>[a.pathname,a.hash.slice(1)]))){
  if(a[0]==='/api/account/google/start')continue
  const file=a[0]==='/'?'index.html':a[0].slice(1)+'.html'
  assert.ok(manifest[file],file)
  if(a[1])assert.ok(local(file).toString().includes('id="'+a[1]+'"'),a.join('#'))
 }
 const click=s=>page.locator(s).click()
 for(const width of [1366,390,320]){
  await page.setViewportSize({width,height:925})
  await page.evaluate(()=>scrollTo(0,0))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&Array.from(document.images).every(i=>i.naturalWidth>0)))
  assert.deepEqual(await page.locator('main > section').evaluateAll(els=>els.slice(0,2).map(el=>el.id)),['subscriptions','packs'])
  assert.equal(await page.locator('#subscriptions [aria-checked=true]').innerText(),'Monthly')
  assert.equal(await page.locator('.choice h3').innerText(),'Standard')
  assert.equal(await page.locator('#subscriptions .choice [data-tier]').getAttribute('data-mode'),'1')
  assert.equal(await page.locator('#packs .tag').count(),0)
  assert.ok(await page.locator('#subscriptions').evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#packs').getBoundingClientRect().top))
  if(width<=390)assert.ok(await page.locator('#subscriptions .choice').evaluate(el=>el.getBoundingClientRect().top===el.parentElement.getBoundingClientRect().top))
  if(width!==320)await page.screenshot({path:out+'/'+width+'.png'})
  if(width===390){await click('.hamb');assert.ok(await page.isVisible('#nav'));await click('.hamb')}
  await click('#subscriptions a[href="#packs"]')
  assert.ok(await page.locator('#packs').evaluate(el=>el.getBoundingClientRect().top<60))
  await click('#trial-login')
  assert.ok(await page.isVisible('#login-box'))
  assert.match(await page.innerText('#login-guest'),/3 free trial credits/)
  await click('#login-close')
  assert.equal(await page.locator('#packs .card').count(),4)
  assert.equal(await page.innerText('#trial-count'),'3 free trial credits')
  assert.deepEqual(await page.locator('#packs [data-tier]').allTextContents().then(a=>a.map(t=>t.trim())),['Buy credits','Buy credits','Buy credits'])
  for(const i of [2,0,1]){
   if(i)await page.locator('.switch button').nth(i-1).click()
   const group=i?'#subscriptions':'#packs'
   const lines=await page.locator(group+' [data-tier]').evaluateAll(btns=>btns.map(b=>b.closest('article').querySelector('.credit').innerText))
   assert.deepEqual(lines.map(s=>parseInt(s)),i?[60,150,400]:[30,70,180])
   for(let j=0;j<3;j++){
    await click(group+' [data-tier="'+j+'"]')
    assert.ok(await page.isVisible('#panel'))
    const expected=[[8.99,13.99,27.99],[9.99,14.99,29.99],[99.99,149.99,299.99]][i][j]
    assert.equal(await page.innerText('#panel .line:last-child span:last-child'),'$'+expected)
    assert.equal(await page.getAttribute('#pay','data-sku'),['pack','monthly','annual'][i]+'_'+['lite','standard','pro'][j])
    assert.equal(await page.innerText('#panel .line:nth-child(2) span:last-child'),i?'$'+expected+' / '+(i===2?'year':'month'):'None')
    assert.equal(await page.innerText('#pay'),'Continue to Stripe')
    await click('#panel [data-close]')
   }
  }
  if(width===390)await page.locator('#subscriptions').screenshot({path:out+'/subscriptions.png'})

 }
 await click('#login-open')
 assert.ok(await page.isVisible('#login-box'))
 await click('#login-close')
 for(const val of [100,0,22]){
  await click('[data-split="'+val+'"]')
  assert.equal(await page.locator('.reveal').evaluate(e=>e.style.getPropertyValue('--pos')),val+'%')
 }
 await click('.faq details:last-child summary')
 assert.equal(await page.locator('.faq details[open]').count(),2)
 await click('[data-view="2"]')
 assert.equal(await page.locator('.switch [aria-checked=true]').innerText().then(t=>t.startsWith('Annual')),true)
 await click('[data-view="0"]')
 assert.ok(await page.locator('#packs').evaluate(el=>el.getBoundingClientRect().top<60))
 await page.route('**/api/billing/status',route=>route.fulfill({json:{trial:1,credits:1,customer:false}}))
 await page.route('**/api/account/session',route=>route.fulfill({json:{user:{email:'test@example.invalid'}}}))
 await page.evaluate(()=>new BroadcastChannel('pte-account').postMessage('success'))
 await page.waitForFunction(()=>document.getElementById('trial-count').textContent==='1 of 3 trial credits left')
 assert.ok(await page.isVisible('#trial-editor'))
 assert.ok(await page.isHidden('#trial-login'))
 assert.deepEqual(errors,[])
 for(const name of ['robots.txt','sitemap.xml','assets/pricing.mjs','assets/pricing.css','assets/google.css','assets/google.mjs','assets/billing-client.mjs']){
  if(live){
   const url=base+'/'+name+(name.startsWith('assets/')?'?v='+manifest[name].slice(0,12):'')
   const r=await fetch(url)
   assert.equal(r.status,200)
   assert.equal(sha(Buffer.from(await r.arrayBuffer())),manifest[name],name)
  }
 }
 assert.ok(local('sitemap.xml').includes('<loc>'+base+'/pricing</loc>'))
 assert.ok(local('robots.txt').includes('Allow: /'))
 console.log('Passed',out)
}finally{await b.close()}
