// One isolated page. Serve local release assets and intercept every service request.
import {launch} from '../lab/fixtures.mjs'
import {tools} from '../scripts/tool-catalog.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
const live=process.argv.includes('--live')
const base=live?'https://phototexteditor.net':'http://localhost:8788',out='evidence/public/tool-modes/'
fs.mkdirSync(out,{recursive:true})
const browser=await launch(),errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 let word,calls=0,downloads=0
 await p.route('**/*',route=>{
  const r=route.request(),u=new URL(r.url()),path=u.pathname
  if(u.origin!==base){errors.push('external');return route.abort()}
  if(path==='/api/account/session')return route.fulfill({json:{user:{id:'fixture',email:'fixture@example.invalid'},cloudScan:true}})
  if(path==='/api/billing/status')return route.fulfill({json:{credits:3}})
  if(path==='/api/billing/download'){downloads++;return route.fulfill({json:{account:'fixture',unlocked:true}})}
  if(path==='/api/vision'){
   calls++
   return route.fulfill({json:{width:540,height:320,words:[64,194].map(y=>({text:word,x:121,y,w:180,h:45,angle:0}))}})
  }
  if(r.method()!=='GET'||path.startsWith('/api/')){errors.push(path);return route.abort()}
  if(live)return route.continue()
  return route.fulfill({path:'.release/web'+path+(path.includes('.')?'':'.html'),...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
 })
 const seen=new Set()
 for(const {path} of tools){
  console.log(path)
  await p.goto(base+path)
  await p.waitForSelector('#scan-notice-0')
  const tool=await p.getAttribute('#editor','data-tool')
  assert.ok(tool&&!seen.has(tool));seen.add(tool)
  word=tool==='price'?'$4.20':'SALE'
  const original=sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="540" height="320"><rect width="540" height="320" fill="#fff6da"/><g fill="#1c2352" font-family="Arial" font-weight="bold" font-size="48"><text x="125" y="104">'+word+'</text><text x="125" y="234">'+word+'</text></g></svg>'))
  const jpg=tool==='jpeg',buffer=await (jpg?original.jpeg():original.png()).toBuffer()
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.click('#drop .upload')])
  await picker.setFiles({name:jpg?'card.jpg':'card.png',mimeType:jpg?'image/jpeg':'image/png',buffer})
  await p.click('dialog.scan-choice .primary')
  await p.waitForFunction(()=>document.querySelector('#cancel').hidden&&document.querySelector('#areas').options.length>1)
  const pick=async y=>{
   const {width,height}=await p.locator('#overlay').boundingBox()
   await p.locator('#overlay').click({position:{x:width*0.33,y:height*y/320}})
  }
  if(tool==='remove'){
   assert.ok(await p.isVisible('#generate')&&await p.isDisabled('#generate'))
   await pick(86);await pick(216)
   assert.equal(await p.innerText('#generate'),'Remove Text (2)')
   await pick(216)
   assert.equal(await p.innerText('#generate'),'Remove Text (1)')
   await p.click('#undo')
   assert.equal(await p.innerText('#generate'),'Remove Text (2)')
   await p.click('#redo')
   assert.equal(await p.innerText('#generate'),'Remove Text (1)')
   for(const el of ['#replace','#original','#erase-text','#add','#type'])assert.ok(await p.isHidden(el),el)
   await p.click('#settings')
   assert.ok(await p.isVisible('#solid'))
   await p.click('#settings')
  }else{
   await pick(86)
   assert.ok(await p.isVisible('#replace'))
   assert.equal(await p.inputValue('#original'),word)
   const primary={font:'font',edit:'size',photo:'angle',product:'tracking',price:'align',replace:'align',poster:'effect',meme:'outline',screen:'weight',fix:'font',translate:'flow',jpeg:'color',png:'size'}
   assert.ok(await p.isVisible('#'+primary[tool]),tool)
   if(tool==='price')assert.equal(await p.inputValue('#align'),'right')
   if(tool==='translate')await p.selectOption('#flow','rtl')
   if(tool==='replace')await p.check('.tool-repeat input')
   if(tool==='meme')await p.fill('#outline','2')
   if(tool==='font'){
    const alternative=p.locator('#variants button').nth(1)
    assert.equal(await alternative.locator('span').textContent(),word)
    const family=await alternative.getAttribute('data-font')
    await alternative.click()
    assert.equal(await p.inputValue('#font'),family)
   }
   await p.fill('#replace',tool==='price'?'$5.25':tool==='translate'?'سلام':'NEW')
   if(tool==='font')assert.equal(await p.locator('#variants [aria-pressed=true] span').first().textContent(),'NEW')
  }
  for(const width of [1280,390,320]){
   await p.setViewportSize({width,height:840})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#controls').scrollWidth<=document.querySelector('#controls').clientWidth+1),'overflow '+width)
   if(width!==320)await p.locator('#controls').screenshot({path:out+tool+width+'.png'})
  }
  await p.setViewportSize({width:1280,height:900})
  if(tool!=='remove'){
   await p.click('#add')
   assert.equal(await p.locator('#change-rows div').count(),tool==='replace'?2:1)
  }
  await p.click('#generate')
  if(tool!=='remove'){
   await p.waitForSelector('#gallery:visible')
   await p.locator('.result-thumb').first().click()
  }
  await p.waitForSelector('#result:visible')
  assert.equal(await p.inputValue('#format'),jpg?'jpeg':'png')
  if(tool==='remove'){
   assert.ok(await p.isHidden('#gallery'))
   assert.equal(await p.inputValue('#compare'),'50')
  }
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
  const file=await download.path(),meta=await sharp(file).metadata()
  assert.deepEqual([meta.width,meta.height,meta.format],[540,320,jpg?'jpeg':'png'])
  const pixels=async (image,y)=>sharp(image).extract({left:122,top:y,width:160,height:46}).removeAlpha().raw().toBuffer()
  const before=await pixels(buffer,64),after=await pixels(file,64)
  assert.ok(!after.equals(before),'export unchanged')
  if(tool==='remove'){
   assert.ok(after.filter(x=>x<110).length<before.filter(x=>x<110).length*.1,'residual ink')
   assert.ok((await pixels(file,194)).equals(await pixels(buffer,194)),'other line changed')
   await p.click('#again')
   await p.click('#clear-changes')
   assert.ok(await p.isDisabled('#generate'))
   await p.click('[data-action=manual]')
   await p.locator('#overlay').press('Enter')
   assert.equal(await p.innerText('#generate'),'Remove Text (1)')
  }
 }
 assert.equal(seen.size,14);assert.equal(calls,14);assert.ok(downloads>=14)
 assert.deepEqual(errors,[])
 console.log('14 editor flows and exports passed with isolated service mocks')
}finally{await browser.close()}
