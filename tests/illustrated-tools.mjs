import fs from 'node:fs'
import {launch} from '../lab/fixtures.mjs'
import {tools} from '../scripts/tool-catalog.mjs'
import assert from 'node:assert/strict'
const live=process.argv.includes('--live')
const base='https://phototexteditor.net'
const b=await launch(),errs=[]
try{
 const p=await b.newPage({reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>errs.push([p.url(),e.stack]))
 p.on('response',r=>{if(r.status()>=400)errs.push([r.url().split('?')[0],r.status()])})
 await p.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url())
  if(req.method()!=='GET'||u.origin!==base){errs.push(u.pathname);return route.abort()}
  if(u.pathname.startsWith('/api/'))return route.fulfill({json:{user:null,enabled:true,available:true}})
  if(live)return route.continue()
  const path='.release/web'+u.pathname+(u.pathname.includes('.')?'':'.html')
  if(!fs.existsSync(path)){errs.push(path);return route.abort()}
  return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
 })
 const unique=new Set()
 for(const {path} of tools){
  const custom=path==='/edit-text-in-image'
  await p.goto(base+path,{timeout:50000})
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(x=>x.src).map(x=>{x.loading='eager';return x.decode()}))})
  const src=await p.getAttribute('#examples [data-sample]','data-sample-src')
  assert.equal(unique.has(src),false);unique.add(src)
  assert.equal(await p.locator('h1').count(),1)
  assert.equal(await p.locator('.samples button').count(),4)
  assert.equal(await p.locator('#how-it-works .et-steps > :is(li,article)').count(),3)
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('[id]')].map(el=>el.id).filter((id,i,a)=>a.indexOf(id)!==i)),[])
  assert.equal(await p.locator('#et-guide details:not(#faq details)').count(),0)
  const faq=p.locator('#et-guide #faq details')
  assert.ok(await faq.count()>=8)
  assert.equal(await p.locator('#faq details[open]').count(),0)
  const words=await p.locator('#et-guide').evaluate(e=>e.innerText.trim().split(/\s+/).length)
  assert.ok(words>1350,path+' visible words '+words)
  assert.ok(await p.locator('#techniques article h3').evaluateAll(nodes=>nodes.every(el=>el.innerText.trim().length>10)))
  const blocks=custom?['.cases .note','#fixes .fixline:not(.labels)']:['#features article','.corrections tbody tr']
  for(const width of [1440,1024,820,800,768,390,320]){
   await p.setViewportSize({width,height:860})
   const out=await p.evaluate(()=>document.body.scrollWidth-innerWidth)
   if(out>0)errs.push([path,width,out])
   for(const [selector,n] of [[blocks[0],3],['#techniques article',4],[blocks[1],4]]){
    const items=p.locator(selector)
    assert.equal(await items.count(),n,selector)
    assert.ok(await items.evaluateAll(nodes=>nodes.every(n=>n.innerText.length>140&&n.getBoundingClientRect().width>0&&n.scrollWidth<=n.clientWidth+1)),[selector,width,path].join(' '))
   }
   const boxes=await p.locator('#techniques article').evaluateAll(a=>a.map(e=>e.getBoundingClientRect().top))
   assert.equal(new Set(boxes).size,width>800?2:4)
  }
  if(custom){
   for(const [index,name] of [[1,'card'],[2,'cafe'],[0,'shop']]){
    await p.locator('#et-switch button').nth(index).click()
    assert.equal(await p.getAttribute('#et-try','data-artwork'),name)
   }
   await p.locator('#mount button').last().click()
   assert.match(await p.getAttribute('#mountain','src'),/book-after/)
   await p.click('#toggleBay')
   assert.match(await p.getAttribute('#bay','src'),/trail-after/)
   for(const btn of await p.locator('.cases .reveal').all()){
    await btn.click()
    assert.equal(await btn.getAttribute('aria-pressed'),'true')
   }
  }else{
   await p.click('[data-view="0"]')
   assert.equal(await p.inputValue('#et-compare input'),'100')
   await p.click('[data-view="1"]')
   assert.equal(await p.inputValue('#et-compare input'),'0')
   await p.click('[data-view="2"]')
   await p.locator('#et-compare input').press('ArrowRight')
   assert.equal(await p.inputValue('#et-compare input'),'51')
   await p.click('.lens')
   assert.ok(await p.evaluate(()=>{
    const a=document.querySelector('.lens').getBoundingClientRect(),z=document.querySelector('.lens img').getBoundingClientRect()
    return z.width>a.width&&z.left<=a.left+1&&z.right>=a.right-1&&z.top<=a.top+1&&z.bottom>=a.bottom-1
   }),'Zoom coverage '+path)
  }
  const d=faq.last()
  await d.locator('summary').click()
  assert.equal(await d.evaluate(e=>e.open),true)
  const chooser=p.waitForEvent('filechooser')
  await p.click('#drop .upload')
  assert.equal((await chooser).isMultiple(),false)
  await p.click('#examples [data-sample]')
  await p.waitForSelector('#editor.editing')
  await p.waitForSelector('#cancel',{state:'hidden',timeout:45000})
  assert.ok(await p.isVisible('#et-guide #techniques'))
  assert.equal(await p.locator('#image').evaluate(e=>e.width),custom?1152:1200)
  assert.ok(await p.isVisible('#viewport'))
  console.log(path,words,'visible words OK')
 }
 assert.deepEqual(errs,[])
}finally{console.log('Issues',errs.slice(0,12));await b.close()}
