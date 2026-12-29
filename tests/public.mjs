import {launch} from '../lab/fixtures.mjs'
import edge from '../scripts/edge.mjs'
import fs from 'node:fs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const url=process.argv[2]||'http://127.0.0.1:8793'
const live=url.startsWith('https:')
const canonical='https://phototexteditor.net'
const routes=JSON.parse(fs.readFileSync('design-handoff/source/pages.json')).slice(0,11)
const legal=['/privacy-policy','/terms-of-service']
routes.push(...legal.map(path=>({path})))
const folder='evidence/public/'+new URL(url).hostname+'/'
fs.mkdirSync(folder,{recursive:true})
const ret=await edge.fetch(new Request('https://www.phototexteditor.net/edit-text-in-image?from=home'))
assert.equal(ret.status,301)
assert.equal(ret.headers.get('location'),canonical+'/edit-text-in-image?from=home')
const browser=await launch(),issues=[],links=[],ids={},checks=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:870}})
 p.setDefaultTimeout(45000)
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,120))})
 p.on('response',r=>{if(r.status()>=400)issues.push([r.url(),r.status()])})
 p.on('request',r=>{if(r.method()!=='GET'||(r.url().startsWith('http')&&!r.url().startsWith(url+'/')))issues.push([r.method(),r.url()])})
 for(const {path} of routes){
  const res=await p.goto(url+path,{waitUntil:'load'})
  assert.equal(res.status(),200,path)
  if(url===canonical)assert.doesNotMatch(res.headers()['x-robots-tag']||'',/noindex/)
  assert.equal(await p.getAttribute('link[rel=canonical]','href'),canonical+path)
  assert.equal(await p.getAttribute('meta[name=robots]','content'),'index,follow')
  assert.equal(await p.locator('h1').count(),1)
  await p.evaluate(()=>JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent))
  ids[path]=await p.evaluate(()=>[...document.querySelectorAll('[id]')].map(e=>e.id))
  for(const target of legal)assert.equal(await p.locator('footer a[href="'+target+'"]').count(),1)
  if(legal.includes(path)){
   assert.ok(await p.locator('article').isVisible())
   assert.ok(await p.locator('article a[href="mailto:support@phototexteditor.net"]').count())
   assert.match(await p.innerText('article'),/mielschen/)
   assert.equal(await p.evaluate(()=>JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent).url),canonical+path)
  }
  const outbound=await p.evaluate(()=>Array.from(document.links).filter(a=>a.origin!==location.origin).map(a=>a.href))
  for(const link of outbound)assert.ok(['https://myaccount.google.com/connections','https://policies.google.com/privacy','https://www.cloudflare.com/privacypolicy/','mailto:support@phototexteditor.net'].includes(link),link)
  links.push(...await p.evaluate(()=>Array.from(document.links).filter(a=>a.origin===location.origin).map(a=>[a.pathname,a.hash])))
  await p.evaluate(()=>document.fonts.ready)
  if(path==='/')await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('img[loading=lazy]'),img=>{img.loading='eager';return img.decode()})))
  for(const width of [1366,390,320]){
   await p.setViewportSize({width,height:850})
   const bad=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||Array.from(document.images).some(i=>!i.naturalWidth))
   if(bad)issues.push([path,width])
   checks.push([path,width])
   if(legal.includes(path)&&width!==320)await p.screenshot({path:folder+path.slice(1)+width+'.png'})
   if((path==='/'||path==='/pricing')&&width!==320)await p.screenshot({path:folder+(path==='/'?'home':'pricing')+width+'.png'})
  }
 }
 await p.click('.legal details summary')
 await p.click('.legal details a[href="#acceptable-use"]')
 assert.equal(new URL(p.url()).hash,'#acceptable-use')
 await p.click('footer a[href="/privacy-policy"]')
 await p.waitForURL(url+'/privacy-policy')
 assert.equal(await p.innerText('h1'),'Privacy Policy')
 for(const [path,hash] of links)if(path!=='/api/account/google/start'&&(!ids[path]||(hash&&!ids[path].includes(hash.slice(1)))))issues.push([path,hash])
 console.log(checks.length,'layout checks',issues.slice(0,4))
 for(const path of ['/robots.txt','/sitemap.xml','/og-image.png','/favicon.ico']){
  const r=await p.request.get(url+path)
  assert.equal(r.status(),200,path)
  if(path==='/sitemap.xml')assert.equal(((await r.text()).match(/<loc>/g)||[]).length,routes.length)
 }
 const session=await p.request.get(url+'/api/account/session')
 assert.equal(session.status(),200);assert.deepEqual(await session.json(),{user:null})
 assert.match(session.headers()['cache-control'],/no-store/)
 for(const path of ['/api/local','/.cache/accounts.sqlite3','/assets/account.mjs','/db/migrations/001_accounts.sql','/scripts/server.py'])assert.equal((await p.request.get(url+path)).status(),404,path)
 await p.setViewportSize({width:1366,height:870});await p.goto(url)
 for(const width of [1366,390,320]){
  await p.setViewportSize({width,height:820});await p.click('#login-open');await p.waitForSelector('#login-box:visible')
  assert.equal(await p.getAttribute('#google-link','href'),'/api/account/google/start')
  assert.ok(await p.locator('#login-box').evaluate(e=>e.scrollWidth===e.clientWidth))
  if(width!==320)await p.screenshot({path:folder+'signin'+width+'.png'})
  await p.click('#login-close')
 }
 await p.setViewportSize({width:1366,height:870})
 await p.click('header [data-info=privacy]')
 await p.waitForSelector('#dialogbody .notice-links')
 await p.click('dialog .close')
 await p.setInputFiles('#file','lab/data/screenshot-0-img.png')
 await p.waitForSelector('#editor.editing #detector:visible')
 assert.equal(await p.locator('dialog[open],#begin').count(),0)
 assert.equal(await p.inputValue('#detector'),'eng')
 assert.equal(await p.locator('#detector option:not([value="photo"])').count(),11)
 assert.equal(await p.locator('#detector option[value="photo"]').count(),await p.locator('#repair option[value="lama"]').count())
 assert.equal(await p.locator('#editor .strip a,.upload-terms').count(),0)
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden)
 console.log('Scan',await p.innerText('#message'),await p.inputValue('#original'),issues.slice(0,5))
 assert.equal(await p.inputValue('#original'),'Save draft')
 await p.fill('#replace','Publish')
 await p.click('#generate')
 await p.waitForSelector('#result:visible')
 assert.equal(await p.inputValue('#compare'),'50')
 assert.equal(await p.isVisible('[data-action=manual]'),false)
 await p.screenshot({path:folder+'result.png'})
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
 const m=await sharp(await d.path()).metadata()
 assert.ok(m.width===880&&m.height===500&&m.format==='png')
 await p.click('#recent');await p.click('.review-area')
 assert.equal(await p.inputValue('#replace'),'Publish')
 await p.click('#clear')
 await p.setViewportSize({width:390,height:844})
 await p.setInputFiles('#file','lab/data/product-0-img.png')
 await p.waitForSelector('#editor.editing #detector:visible');await p.selectOption('#detector','manual');
 await p.focus('#overlay');await p.keyboard.press('Enter');await p.fill('#replace','Pear')
 await p.click('#generate');await p.waitForSelector('#result:visible')
 await p.selectOption('#format','jpeg')
 const [j]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
 assert.equal((await sharp(await j.path()).metadata()).format,'jpeg')
 assert.deepEqual(issues,[])
 fs.writeFileSync(folder+'checks.json',JSON.stringify({url,live,checks,issues,ocr:true,png:true,jpeg:true,date:new Date()},null,2))
 console.log('Verified',routes.length,'routes, links, OCR, PNG & JPG, isolated private paths, no POSTs or external requests.')
}finally{await browser.close()}
