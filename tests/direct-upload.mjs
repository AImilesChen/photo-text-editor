import assert from 'node:assert/strict'
import fs from 'node:fs'
import {launch} from '../lab/fixtures.mjs'

const base=process.argv[2]||'http://127.0.0.1:8798'
const browser=await launch()
const errors=[]
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async r=>{
  const req=r.request()
  if(req.method()!=='GET'||!req.url().startsWith(base+'/')){
   errors.push('Unexpected request')
   return r.abort()
  }
  // Hold the English scan long enough to exercise switching to manual mode.
  if(req.url().endsWith('/ocr/tesseract.min.js'))await new Promise(done=>setTimeout(done,1200))
  return r.continue().catch(()=>{})
 })
 const file='examples/home/step-1.png'
 for(const [kind,width,path] of [['choose',1366,'/'],['drop',390,'/edit-text-in-image'],['paste',320,'/replace-text-in-image']]){
  await p.setViewportSize({width,height:860})
  await p.goto(base+path)
  assert.equal(await p.locator('#detector').isVisible(),false)
  assert.equal(await p.locator('#begin').count(),0)
  assert.ok(await p.isHidden('#selection'))
  if(kind==='choose')await p.setInputFiles('#file',file)
  else await p.evaluate(({kind,bytes})=>{
   const files=new DataTransfer()
   files.items.add(new File([new Uint8Array(bytes)],'demo.png',{type:'image/png'}))
   const e=new Event(kind,{bubbles:true,cancelable:true})
   Object.defineProperty(e,kind==='drop'?'dataTransfer':'clipboardData',{value:files})
   document.querySelector('.zone').dispatchEvent(e)
  },{kind,bytes:[...fs.readFileSync(file)]})
  await p.waitForSelector('#editor.editing #viewport:visible')
  assert.equal(await p.locator('dialog[open]').count(),0)
  assert.equal(await p.inputValue('#detector'),'eng')
  assert.ok(await p.locator('#image').evaluate(img=>img.width>1))
  assert.ok(await p.locator('#detector').isEnabled())
  assert.ok(await p.isHidden('#selection'))
  if(await p.isVisible('#cancel'))await p.click('#cancel')
  if(await p.isHidden('#detector'))await p.click('#edit-scan')
  if(kind==='choose')await p.click('[data-action="manual"]')
  else await p.selectOption('#detector','manual')
  await p.locator('#overlay').press('Enter')
  await p.fill('#replace','Example')
  assert.equal(await p.locator('#change-rows > div').count(),0)
  assert.ok(await p.locator('#advanced').isHidden())
  assert.ok(await p.evaluate(()=>{
   const bounds=sel=>document.querySelector(sel).getBoundingClientRect()
   const bar=document.querySelector('.rail')
   return bounds('#viewport').width>.9*bounds('.workspace').width&&
    bounds('#viewport').bottom<=bounds('#original').top&&bounds('#original').bottom<=bounds('#replace').top&&
    bar.scrollWidth<=bar.clientWidth
  }))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(await p.locator('dialog[open]').count(),0)
  await p.click('#add')
  assert.equal(await p.locator('#change-rows > div').count(),1)
  assert.ok(await p.evaluate(()=>document.querySelector('.workspace').scrollHeight<=document.querySelector('.workspace').clientHeight+1))
  await p.click('#clear')
  await p.waitForSelector('#editor.empty')
  console.log(kind,width,'direct edit OK')
 }
 await p.setInputFiles('#file',{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad')})
 await p.waitForSelector('dialog[open]')
 assert.match(await p.innerText('#dialogtitle'),/Unable/)
 assert.deepEqual(errors,[])
 console.log('Invalid image rejected, no external requests or POSTs')
}finally{await browser.close()}
