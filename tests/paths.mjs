import {launch} from '../lab/fixtures.mjs'
import sharp from 'sharp'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await launch()
try{
const p=await browser.newPage({viewport:{width:1366,height:768}})
p.setDefaultTimeout(25000)
const url='http://127.0.0.1:'+(process.env.PORT||4173)
const logs=[],external=[],errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url+'/'))external.push('external')})
await p.goto(url)
for(const [kind,format] of [['drop','webp'],['paste','jpeg']]){
 const buf=await sharp('lab/data/product-0-img.png').toFormat(format).toBuffer()
 await p.evaluate(({kind,format,data})=>{
 const files=new DataTransfer()
 files.items.add(new File([new Uint8Array(data)],'public-sample.'+format,{type:'image/'+format}))
 const e=new Event(kind,{bubbles:true,cancelable:true})
 Object.defineProperty(e,kind==='drop'?'dataTransfer':'clipboardData',{value:files})
 document.querySelector('.zone').dispatchEvent(e)
 },{kind,format,data:[...buf]})
 await p.waitForSelector('#editor.editing #viewport:visible');await p.waitForFunction(()=>document.querySelector('#cancel').hidden)
 assert.ok(await p.isHidden('#selection'));await p.click('#edit-scan');await p.selectOption('#areas','0')
 assert.equal(await p.inputValue('#original'),'Lemon');await p.click('#clear');logs.push(kind+' '+format)
}
await p.route('**/ocr/eng.traineddata.gz',async route=>{await new Promise(r=>setTimeout(r,1400));await route.continue().catch(()=>{})},{times:1})
await p.click('#try')
await p.click('#cancel')
assert.match(await p.innerText('#message'),/Stopped/)
await p.click('#retry');await p.waitForFunction(()=>document.querySelector('#cancel').hidden)
assert.ok(await p.isHidden('#replace'));assert.ok(await p.isVisible('#edit-scan'))
logs.push('cancel and rescan')
for(const r of JSON.parse(fs.readFileSync('design-handoff/source/pages.json')).slice(0,9)){
 if(r.path==='/pricing')continue
 await p.goto(url+r.path)
 await p.click('#try')
 await p.waitForSelector('#viewport:visible')
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden)
 const n=await p.locator('#areas option:not([value=""]):not([value=more])').count()
 const detected=n>0
 assert.ok(await p.isHidden('#replace'))
 logs.push({route:r.path,detected,regions:detected?n:0})
 if(await p.isHidden('#detector'))await p.click('#edit-scan')
 assert.ok(await p.isVisible('[data-action="manual"]'))
}
assert.deepEqual(external,[]);assert.deepEqual(errors,[])
fs.writeFileSync('evidence/paths.json',JSON.stringify({logs,errors,external},null,2))
console.log(logs)
}finally{await browser.close()}
