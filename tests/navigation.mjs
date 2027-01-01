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
  assert.deepEqual(await p.locator('#nav>.sn-toggle,#nav>a:not(.sn-start)').allTextContents(),['Edit Text','Remove Text','More Tools','Pricing'])
  assert.equal(await p.locator('#nav #sn-resources,header a[href="/#faq"],header [data-info="privacy"],header a[href="/privacy-policy"]').count(),0)
  for(const href of ['/#examples','/#how-it-works','/#faq','/#features','/how-to-edit-text-in-image','/privacy-policy']){
   assert.equal(await p.locator('footer a[href="'+href+'"]').count(),1)
  }
  assert.equal(await p.locator('#nav>a[href="/remove-text-from-image"]').count(),1)
  assert.equal(await p.locator('#sn-tools .sn-group a').count(),8)
  assert.equal(await p.locator('#sn-more a').count(),5)
  for(const selector of ['#nav a:not(.sn-start)','.sn-column a']){
   const paths=await p.locator(selector).evaluateAll(nodes=>nodes.map(a=>a.pathname))
   assert.ok(tools.every(t=>paths.filter(path=>path===t.path).length===1),selector)
  }
  for(const width of [1366,1161,1024,981,768,390,320]){
   await size(width)
   if(width>980){
    const [logo,main,actions]=await Promise.all(['#site-head .sn-brand','#nav','.sn-actions'].map(sel=>p.locator(sel).boundingBox()))
    assert.equal((await p.locator('#site-head').boundingBox()).height,68)
    assert.ok(logo.x+logo.width<main.x&&main.x+main.width<actions.x,'menu collision at '+width)
    if(width>=1161)assert.ok(Math.abs(main.x+main.width/2-width/2)<2,'menu off centre '+width)
   }
   if(width===1366){
    if(!idx)await shot('header')
    await p.click('[aria-controls="sn-tools"]')
    await p.waitForSelector('#sn-tools:visible')
    if(!idx)await shot('tools')
    await p.keyboard.press('Escape')
    assert.ok(await p.isHidden('.sn-shade'))
    await p.focus('[aria-controls="sn-tools"]')
    await p.keyboard.press('ArrowDown')
    await p.waitForSelector('#sn-tools a:focus')
    await p.keyboard.press('Escape')
    assert.ok(await p.isHidden('#sn-tools'))
    await p.focus('[aria-controls="sn-more"]')
    await p.keyboard.press('ArrowDown')
    await p.waitForSelector('#sn-more a:focus')
    if(!idx)await shot('more')
    await p.keyboard.press('Escape')
    assert.ok(await p.isHidden('#sn-more'))
    if(member){
     await p.click('#login-avatar')
     await p.waitForSelector('#login-menu:visible')
     await p.keyboard.press('Escape')
    }
    await p.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
    if(!idx)await shot('footer')
    await p.click('#sn-top')
   }else if(width===390||width===320){
    await p.click('.hamb')
    assert.ok(await p.isHidden('#sn-tools'))
    assert.ok(await p.isVisible('#nav a[href="/pricing"]'))
    if(!idx&&width===390)await shot('mobile')
    await p.click('[aria-controls="sn-tools"]')
    await p.waitForSelector('#sn-tools:visible')
    if(!idx&&width===390)await shot('mobile-edit')
    await p.click('[aria-controls="sn-more"]')
    await p.waitForSelector('#sn-more a:visible')
    assert.ok(await p.isHidden('#sn-tools'))
    assert.ok(await p.evaluate(()=>document.querySelector('#nav').scrollWidth<=document.querySelector('#nav').clientWidth))
    await p.click('#nav a[href="/pricing"]')
    await p.waitForURL(base+'/pricing')
    assert.ok(await p.isHidden('#nav'))
    if(!idx){
     const hash=width===390?'#examples':'#how-it-works'
     await p.click('[aria-controls="sn-foot3"]')
     await p.click('footer a[href="/'+hash+'"]')
     await p.waitForURL(base+'/'+hash)
     await p.waitForSelector(hash)
    }
    await p.goto(base+path)
    if(member)await p.waitForSelector('#login-avatar')
    await p.click('[aria-controls="sn-foot1"]')
    await p.waitForSelector('#sn-foot1 a:visible')
    await p.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
    if(!idx&&width===390)await shot('mobile-footer')
    await p.click('#sn-top')
   }
  }
  if(!idx){
   await size(1366)
   await p.hover('[aria-controls="sn-tools"]')
   await p.waitForSelector('#sn-tools:visible')
   await p.hover('#nav>a[href="/remove-text-from-image"]')
   await p.hover('#sn-tools a[href="/edit-text-in-poster"]')
   await p.waitForTimeout(220)
   assert.ok(await p.isVisible('#sn-tools'),'diagonal pointer movement closed the panel')
   await p.hover('[aria-controls="sn-more"]')
   await p.waitForSelector('#sn-more:visible')
   assert.ok(await p.isHidden('#sn-tools'))
   await p.click('#nav>a[href="/remove-text-from-image"]')
   await p.waitForURL(base+'/remove-text-from-image')
   await p.waitForSelector('#nav>a[aria-current="page"][href="/remove-text-from-image"]')
  }
  console.log(path,'OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
