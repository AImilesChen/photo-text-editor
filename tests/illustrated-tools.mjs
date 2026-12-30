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
 p.on('pageerror',e=>errs.push(e.message))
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
 for(const {path} of tools.slice(1)){
  await p.goto(base+path,{timeout:50000})
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(x=>x.src).map(x=>{x.loading='eager';return x.decode()}))})
  const src=await p.getAttribute('#examples [data-sample]','data-sample-src')
  assert.equal(unique.has(src),false);unique.add(src)
  assert.equal(await p.locator('h1').count(),1)
  assert.equal(await p.locator('.samples button').count(),4)
  assert.equal(await p.locator('.article ol li').count(),3)
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('[id]')].map(el=>el.id).filter((id,i,a)=>a.indexOf(id)!==i)),[])
  for(const width of [1440,1024,820,768,390,320]){
   await p.setViewportSize({width,height:860})
   const out=await p.evaluate(()=>document.body.scrollWidth-innerWidth)
   if(out>0)errs.push([path,width,out])
  }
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
  for(const section of ['#features','#techniques','.corrections','#faq']){
   const d=p.locator(section+' details').last()
   await d.locator('summary').click()
   assert.equal(await d.evaluate(e=>e.open),true)
  }
  const chooser=p.waitForEvent('filechooser')
  await p.click('#drop .upload')
  assert.equal((await chooser).isMultiple(),false)
  await p.click('#examples [data-sample]')
  await p.waitForSelector('#editor.editing')
  if(await p.isVisible('#cancel'))await p.click('#cancel')
  assert.equal(await p.locator('#image').evaluate(e=>e.width),1200)
  assert.ok(await p.isVisible('#viewport'))
  console.log(path,'OK')
 }
 assert.deepEqual(errs,[])
}finally{console.log('Issues',errs.slice(0,12));await b.close()}
