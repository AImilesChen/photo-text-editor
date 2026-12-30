import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const site=process.argv[2]||'http://127.0.0.1:8793'
const browser=await launch(),dir='.cache/member/'
fs.mkdirSync(dir,{recursive:true})
const ctx=await browser.newContext({viewport:{width:1366,height:920},serviceWorkers:'block'})
let owner='user1',balance=3,debits=0,ocr=0
const unlocked=new Set(),errors=[]
await ctx.route('**/*',async r=>{
 const req=r.request(),u=new URL(req.url()),path=u.pathname
 if(u.origin!==site&&!['blob:','data:'].includes(u.protocol)){errors.push('external');return r.abort()}
 if(path==='/api/vision'){ocr++;return r.abort()}
 if(path==='/api/account/session')return r.fulfill({json:{user:owner?{id:owner,email:owner+'@example.invalid'}:null}})
 if(path==='/api/account/logout'){owner=null;return r.fulfill({json:{user:null}})}
 if(path.startsWith('/api/')){
  const action=path.split('/').pop(),data=req.postDataJSON()
  assert(['status','orders','activity','unlock','download'].includes(action))
  if(data.account)assert.equal(data.account,owner)
  if(action==='unlock'){
   assert.equal(data.source,'free');assert(!unlocked.has(data.batch))
   unlocked.add(data.batch);balance--;debits++
  }
  return r.fulfill({json:{account:owner,trial:balance,credits:balance,unlocked:unlocked.has(data.batch),unlocks:[...unlocked],sources:[{kind:'trial',amount:balance}],rows:action==='orders'?[]:[...unlocked].map(batch=>({batch,kind:'unlock',delta:-1,stamp:Date.now()/1000}))}})
 }
 if(!process.argv[2]&&u.protocol.startsWith('http')){
  const file='.release/web/'+(path==='/'?'index.html':path.slice(1)+(path.includes('.')?'':'.html'))
  if(!fs.existsSync(file))return r.fulfill({status:404})
  return r.fulfill({path:file,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{}),headers:{'content-security-policy':fs.readFileSync('.release/web/_headers','utf8').match(/Content-Security-Policy: (.+)/)[1]}})
 }
 return r.continue()
})
let p
const open=async()=>{
 p=await ctx.newPage()
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
}
const wait=s=>p.locator(s).first().waitFor()
const go=async path=>{await p.goto(site+path);await wait('#login-avatar')}
const shot=async name=>{await p.screenshot({path:dir+name+'.png'})}
const download=async(selector,charge=false)=>{
 const d=p.waitForEvent('download')
 await p.locator(selector).first().click()
 if(charge)await p.click('.pte-download [value=clean]')
 return fs.readFileSync(await (await d).path())
}
try{
 await open();await go('/')
 await p.click('#login-avatar')
 assert.equal(await p.locator('#login-menu :is(a,button):visible').count(),2)
 await shot('home')
 await p.click('#login-avatar')
 await p.setInputFiles('#file','lab/data/screenshot-0-img.png')
 await wait('#editor.editing')
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:65000})
 await p.click('#edit-scan');await p.selectOption('#areas','0')
 await p.fill('#replace','Publish');await p.click('#add');await p.click('#generate')
 await wait('#gallery')
 await p.click('.pte-history-bar button')
 await wait('.pte-history-bar:has-text("Saved on this device")')
 const first=await download('.card-download',true)
 assert.equal(balance,2)
 console.log('Saved and unlocked')
 await p.close();await open();await go('/history')
 await wait('.vcard')
 assert.equal(await p.locator('.vcard').count(),4)
 await shot('history')
 await p.locator('.vimage').first().click()
 await wait('#drag')
 await p.locator('#drag').fill('21')
 await shot('detail')
 const restored=await download('.controls .primary')
 if(!first.equals(restored)){fs.writeFileSync(dir+'before.png',first);fs.writeFileSync(dir+'reopen.png',restored)}
 assert(first.equals(restored),'restored PNG differs')
 await p.click('[data-a="variant:1"]')
 await p.selectOption('#format','JPG')
 assert.equal((await download('.controls .primary'))[0],255)
 assert.equal((await download('.controls .blue'))[0],80)
 assert.equal(debits,1);assert.equal(ocr,0)
 console.log('Identical PNG and no new debit for JPG / ZIP')
 await p.click('.controls a')
 await wait('#editor.editing')
 assert.equal(await p.inputValue('#replace'),'Publish')
 await p.click('#deselect');await p.click('#generate');await wait('#gallery')
 await download('.card-download');assert.equal(debits,1)
 await p.click('#return-edit')
 await p.click('#change-rows button:first-child')
 await p.fill('#replace','Finish');await p.click('#add');await p.click('#generate')
 await wait('.pte-history-bar:has-text("Saved on this device")')
 await download('.card-download',true);assert.equal(debits,2)
 await go('/account');await wait('.recent');await wait('.entry')
 assert.equal(await p.locator('.recent').count(),2)
 await shot('account')
 for(const width of [390,320,820,1200]){
  await p.setViewportSize({width,height:840})
  for(const path of ['/account','/account#credits','/account#billing','/account#settings','/history']){
   await go(path);await wait(path==='/history'?'.vcard':'.pane')
   await p.waitForTimeout(220)
   if(width===390)await shot('mobile-'+path.slice(1))
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+path)
  }
 }
 owner='user2'
 await go('/history');await wait('#member .empty');assert.equal(await p.locator('.vcard').count(),0)
 owner='user1'
 await go('/history');await wait('.vcard')
 await p.locator('.ghead button').first().click()
 await p.click('#popup .red');await p.click('#popup .danger')
 await p.waitForFunction(()=>document.querySelectorAll('.group').length===1)
 await go('/account#credits');await wait('.entry')
 assert.equal(await p.locator('.entry').count(),2)
 // The storage clock is changed only inside this disposable browser context.
 await go('/account#settings');await wait('.preferences')
 await p.click('.toggle.yes');await wait('.toggle:not(.yes)')
 await p.click('.toggle');await wait('.toggle.yes')
 await p.evaluate(()=>{const t=Date.now()+8*86400000;Date.now=()=>t;location.hash='#credits'})
 await wait('.entry')
 assert.equal(await p.locator('.mini').count(),0)
 await go('/history');await wait('#member .empty')
 assert.equal(await p.locator('.vcard').count(),0)
 for(const width of [320,390,1024]){
  await p.setViewportSize({width,height:810})
  for(const path of ['/','/pricing']){
   await go(path);await p.click('#login-avatar')
   assert.equal(await p.locator('#login-menu :is(a,button):visible').count(),width<760?3:2)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+path)
  }
 }
 await go('/account');await wait('.pane')
 await p.click('#login-avatar');await p.click('#login-signout');await wait('[data-a=login]')
 assert.equal(await p.locator('.entry').count(),0)
 assert.equal(ocr,0);assert.deepEqual(errors,[])
 console.log('Edit again, account isolation, ledger retention, responsive pages and logout passed')
} catch(e){
 console.log(p.url(),(await p.locator('body').innerText()).slice(0,640))
 await shot('failed');throw e
}finally{await browser.close()}
