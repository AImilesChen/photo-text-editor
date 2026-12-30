import {launch} from '../lab/fixtures.mjs'
import {tools} from '../scripts/tool-catalog.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const base=process.argv[2]||'http://127.0.0.1:8793'
const folder='evidence/public/'+new URL(base).hostname+'/navigation/'
fs.mkdirSync(folder,{recursive:true})
const browser=await launch(),errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:840},reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 let member=false
 await p.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin!==base)return r.abort()
  if(u.pathname==='/api/account/session')return r.fulfill({json:{user:member?{id:'mock',email:'v@example.invalid'}:null}})
  if(u.pathname==='/api/billing/status')return r.fulfill({json:{credits:3}})
  if(u.pathname.startsWith('/api/')||r.request().method()!=='GET')return r.abort()
  return r.continue()
 })
 const shot=name=>p.screenshot({path:folder+name+'.png'})
 const size=async width=>{
  await p.setViewportSize({width,height:840})
  await p.evaluate(()=>document.fonts.ready)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.sn-actions').getBoundingClientRect().right<=innerWidth),'overflow '+width+' '+p.url())
 }
 for(const [idx,path] of ['/','/pricing','/tools','/privacy-policy','/edit-text-in-poster','/how-to-edit-text-in-image'].entries()){
  member=idx%2===0
  await p.goto(base+path)
  if(member)await p.waitForSelector('#login-avatar')
  for(const selector of ['.sn-grid a','.sn-column a']){
   const paths=await p.locator(selector).evaluateAll(nodes=>nodes.map(a=>a.pathname))
   assert.ok(tools.every(t=>paths.includes(t.path)),selector)
  }
  for(const width of [1366,1024,981,768,390,320]){
   await size(width)
   if(width===1366){
    await p.click('[aria-controls="sn-tools"]')
    await p.waitForSelector('#sn-tools:visible')
    if(!idx)await shot('tools')
    await p.keyboard.press('Escape')
    await p.click('[aria-controls="sn-resources"]')
    await p.waitForSelector('#sn-resources:visible')
    if(!idx)await shot('resources')
    await p.keyboard.press('Escape')
    if(member){
     await p.click('#login-avatar')
     await p.waitForSelector('#login-menu:visible')
     await p.keyboard.press('Escape')
    }
    await p.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
    if(!idx)await shot('footer')
    await p.click('#sn-top')
   }else if(width===390){
    await p.click('.hamb')
    await p.waitForSelector('#sn-tools:visible')
    if(!idx)await shot('mobile')
    await p.click('.sn-g2 button')
    await p.waitForSelector('.sn-g2 a:visible')
    await p.click('.hamb')
    await p.click('[aria-controls="sn-foot1"]')
    await p.waitForSelector('#sn-foot1 a:visible')
    await p.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
    if(!idx)await shot('mobile-footer')
    await p.click('#sn-top')
   }
  }
  console.log(path,'OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
