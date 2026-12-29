import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {launch} from '../lab/fixtures.mjs'
const url='http://127.0.0.1:'+(process.env.PORT||4173)
const browser=await launch()
const dir='evidence/account/'
fs.mkdirSync(dir,{recursive:true})
const errors=[],calls=[]
const routes=JSON.parse(fs.readFileSync('design-handoff/source/pages.json')).slice(0,9)
const context=await browser.newContext({viewport:{width:1366,height:900}})
const p=await context.newPage()
const email='test-'+randomUUID().slice(0,8)+'@example.invalid'
const secret=randomUUID(),changed=randomUUID(),final=randomUUID()
p.setDefaultTimeout(8000)
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(u.origin!==url){errors.push('external traffic');return route.abort()}
 if(route.request().method()==='POST')calls.push(u.pathname)
 return route.continue()
})
const wait=s=>p.waitForSelector('#identity '+s)
const input=(k,v)=>p.fill('#identity input[name="'+k+'"]',v)
const go=k=>p.click('#identity [data-go="'+k+'"]')
const submit=()=>p.click('#identity [type=submit]')
const close=()=>p.click('#account-close')
const shot=k=>p.screenshot({path:dir+k+'.png'})
const open=()=>p.click('#sign-in')
const size=width=>p.setViewportSize({width,height:width<500?810:900})
const fits=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.querySelector('#identity').scrollWidth>document.querySelector('#identity').clientWidth),false)
const login=async(password)=>{
 await input('email',email);await input('password',password);await submit()
}
const api='/api/account/'
try{
 for(const r of routes){
  await p.goto(url+r.path)
  await open();await wait('input[name=email]')
  assert.ok(await p.isDisabled('#identity .soon'))
  await fits();await close()
 }
 await p.goto(url+'/#register')
 await wait('input[name=email]')
 await shot('register')
 for(const width of [320,390,768,1024,1366]){
  await size(width);await fits()
  if(width===390)await shot('register-mobile')
 }
 await go('login');await shot('signin');await close()
 await p.setInputFiles('#file','lab/data/product-0-img.png')
 await p.waitForSelector('#editor.editing')
 if(await p.isVisible('#cancel'))await p.click('#cancel')
 if(await p.isHidden('#detector'))await p.click('#edit-scan')
 await p.selectOption('#detector','manual');
 await p.focus('#overlay');await p.keyboard.press('Enter');await p.fill('#replace','Saved in canvas')
 await p.click('#sign-up');await wait('input[name=email]')
 await login(secret)
 await wait('code')
 const code=await p.innerText('#identity code')
 assert.equal(code.length,32)
 await go('profile')
 await input('name','Jordan Lee');await submit();await wait('#account-status:not(.error)')
 await p.waitForFunction(()=>document.querySelector('#account-status').textContent==='Changes saved.')
 await shot('profile')
 await size(320);await fits();await size(390);await shot('profile-mobile')
 for(const tab of ['edits','credits','billing']){
  await go(tab);await fits();await wait('.empty-state')
  if(tab==='credits')await shot('credits-mobile')
 }
 await go('edits');await go('editor')
 assert.equal(await p.inputValue('#replace'),'Saved in canvas')
 await p.click('#add');await p.click('#generate');await p.locator('.result-thumb').first().click({timeout:90000});await p.waitForSelector('#result:visible')
 await size(1366);await p.reload();await p.waitForFunction(()=>document.querySelector('#sign-in').textContent==='Account')
 await open();await wait('input[name=name]')
 assert.equal(await p.inputValue('#identity input[name=name]'),'Jordan Lee')
 const cookies=await context.cookies()
 assert.ok(cookies.some(c=>c.httpOnly&&c.sameSite==='Strict'&&c.path==='/api/account'))
 const other=await browser.newContext()
 const post=(action,data)=>other.request.post(url+api+action,{headers:{Origin:url},data})
 assert.equal((await post('rename',{name:'Wrong owner'})).status(),401)
 assert.equal((await post('register',{email:email.toUpperCase(),password:secret})).status(),409)
 assert.equal((await post('login',{email,password:secret})).status(),200)
 assert.equal((await post('rename',{name:'Wrong owner',userId:'incorrect'})).status(),403)
 await go('password');await input('current',secret);await input('password',changed);await submit();await wait('code')
 const second=await p.innerText('#identity code')
 assert.ok(second!==code)
 assert.equal((await (await other.request.get(url+api+'session')).json()).user,null)
 await go('profile');await go('logout');await wait('input[name=email]')
 await login(secret);await wait('.error')
 await login(changed);await wait('input[name=name]')
 await go('logout');await go('recover');await shot('recover')
 await input('email',email);await input('code',code);await input('password',final);await submit();await wait('.error')
 await input('code',second);await submit();await wait('code')
 assert.equal((await post('recover',{email,code:second,password:changed})).status(),401)
 await go('profile');await go('delete')
 await input('current',final);await input('confirm','DELETE');await submit()
 await wait('input[name=email]')
 assert.equal((await post('login',{email,password:final})).status(),401)
 await other.close()
 for(const path of ['/db/migrations/001_accounts.sql','/.cache/accounts.sqlite3','/scripts/accounts.py'])
  assert.equal((await fetch(url+path)).status,404)
 assert.equal((await fetch(url+api+'register',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})).status,403)
 assert.deepEqual(errors,[])
 assert.ok(calls.every(c=>c.startsWith(api)))
 fs.writeFileSync(dir+'checks.json',JSON.stringify({routes:routes.map(r=>r.path),widths:[320,390,768,1024,1366],calls,errors},null,2))
 console.log('Account lifecycle passed: 9 pages, mobile, draft, sessions, recovery, deletion and isolation.')
}finally{await browser.close()}
