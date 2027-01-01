// Run after build:public. Uses only a local, private benchmark directory
// with plan.json and files/<index>-input.png. Source photos stay out of Git.
// node tests/browser-field.mjs 02   or   node tests/browser-field.mjs 03
// Cropped WebP previews only by default. Add --full to retain the full exports.
import fs from 'node:fs'
import {launch} from '../lab/fixtures.mjs'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const batch=process.argv[2]||'02'
const full=process.argv.includes('--full')
assert.match(batch,/^\d{2}$/)
const origin='http://localhost:8788',dir='evidence/'+(full?'field-':'compact-')+batch+'-'+Date.now()+'/',output=dir+'files/'
const sha=b=>createHash('sha256').update(b).digest('hex')
const old='evidence/blind-'+batch+'/';fs.mkdirSync(output,{recursive:true});const plan=fs.readFileSync(old+'plan.json')
const manifest=JSON.parse(plan)
const cases=batch==='01'?manifest.cases.filter(c=>[0,1,4,8,11,17].includes(c.i)):manifest.cases
assert.ok(cases.length,'Empty fixture manifest')
fs.writeFileSync(dir+'plan.json',plan)
console.log(dir,'plan',sha(plan))
const browser=await launch()
async function check(c){
const {i,from,box,to}=c
const p=await browser.newPage({viewport:{width:1366,height:920},serviceWorkers:'block',acceptDownloads:true})
const r={i,build:sha(fs.readFileSync('.release/hashes.json')),blocked:[],errors:[],plan:sha(plan)}
p.setDefaultTimeout(10000)
p.on('pageerror',e=>r.errors.push(e.message))
await p.context().route('**/*',route=>{
 const req=route.request(),u=new URL(req.url())
 if(u.origin!==origin||req.method()!=='GET'||u.pathname.startsWith('/api/')&&u.pathname!=='/api/account/session'){r.blocked.push(u.origin+u.pathname);return route.abort()}
 if(u.pathname==='/api/account/session')return route.fulfill({json:{}})
 const path='.release/web'+(u.pathname==='/'?'/index.html':u.pathname)
 if(u.pathname==='/assets/app.mjs')return route.fulfill({body:fs.readFileSync(path,'utf8').replace('const snapshot=()', 'window.testLines=()=>items.map(({x,y,w,h,text,supplement,unread})=>({x,y,w,h,text,supplement,unread}));const snapshot=()'),contentType:'application/javascript'})
 return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
})
try{
 const input=old+(batch==='01'?'full/':'files/')+i+'-input.png'
 assert.equal(sha(fs.readFileSync(input)),c.sha||c.sha256)
 await p.goto(origin)
 const start=Date.now()
 await p.setInputFiles('#file',input)
 await p.waitForSelector('#editor.editing #viewport')
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
 r.ms=Date.now()-start
 const lines=await p.evaluate(()=>window.testLines())
 const [x,y,w,h]=box
 for(const [idx,b] of lines.entries()){
 const pixels=Math.max(0,Math.min(x+w,b.x+b.w)-Math.max(x,b.x))*Math.max(0,Math.min(y+h,b.y+b.h)-Math.max(y,b.y))
 b.iou=pixels/(w*h+b.w*b.h-pixels);b.idx=idx
 }
 const top=[...lines].sort((a,b)=>b.iou-a.iou)[0]
 const norm=t=>t.normalize('NFC').replace(/\s/g,'').toLowerCase()
 r.lines=lines;r.best=top;r.hit=(top?.iou||0)>=.5;r.read=r.hit&&norm(top.text)===norm(from)
 if(full)await p.locator('#sheet').screenshot({path:output+i+'-scan.png'})
 if(r.hit)await p.locator('#areas').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('change'))},top.idx)
 else{
  const overlay=p.locator('#overlay')
  await overlay.scrollIntoViewIfNeeded()
  const a=await overlay.boundingBox()
  const move=(u,v)=>p.mouse.move(a.x+u*a.width/c.width,a.y+v*a.height/c.height,{steps:6})
  await move(x,y);await p.mouse.down();await move(x+w,y+h);await p.mouse.up()
 }
 r.region=await p.evaluate(()=>Object.fromEntries(['x','y','w','h','font','weight','angle','solid','original'].map(k=>[k,document.getElementById(k).value])))
 if(!r.read){await p.fill('#original',from);await p.locator('#original').blur()}
 await p.fill('#replace',to)
 await p.click('#add')
 const now=Date.now()
 await p.click('#generate')
 if(await p.isVisible('#review-confirm'))await p.click('#review-confirm')
 await p.locator('.result-thumb').first().waitFor({timeout:45000})
 r.msEdit=Date.now()-now
 r.versions=await p.locator('.result-thumb').evaluateAll(v=>v.map(el=>el.title))
 const hashes=[]
 for(let n=0;n<r.versions.length;n++){
 await p.locator('.result-thumb').nth(n).click()
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
 const f=output+i+'-'+'ABCD'[n]+'.png'
 const local=await file.path()
 const {width,height}=await sharp(local).metadata()
 hashes.push(sha(fs.readFileSync(local)))
 if(full)await file.saveAs(f)
 else if(n===0){
  const pad=Math.max(12,Math.round(h*.22))
  const left=Math.max(0,x-pad),top=Math.max(0,y-pad)
  const rect={left,top,width:Math.min(width,x+w+pad)-left,height:Math.min(height,y+h+pad)-top}
  r.crop=rect
  await sharp(local).extract(rect).resize({width:900,height:580,fit:'inside',withoutEnlargement:true})
   .webp({quality:91}).toFile(output+i+'-A.webp')
 }
 await file.delete()
 assert.equal(width,c.width);assert.equal(height,c.height)
 }
 assert.ok(r.versions.length>0&&r.versions.length<=4)
 assert.equal(new Set(hashes).size,hashes.length,'Identical exports')
 assert.deepEqual(r.blocked,[])
 assert.deepEqual(r.errors,[])
 r.ok=true
}catch(e){process.exitCode=1;r.error=e.message.slice(0,380);if(full)await p.screenshot({path:dir+'fail'+i+'.png'}).catch(()=>{})}
finally{
 console.log(i,from,r.hit,r.read,r.best?.text?.slice(0,28),r.ok,r.error?.slice(0,60),r.blocked.length)
 fs.writeFileSync(dir+'result'+i+'.json',JSON.stringify(r,null,2))
 await p.close()
}
}
try{
 const queue=[...cases]
 async function work(){while(queue.length)await check(queue.shift())}
 await Promise.all([work(),work()])
}finally{await browser.close()}
const results=cases.map(c=>JSON.parse(fs.readFileSync(dir+'result'+c.i+'.json')))
const count=key=>results.filter(r=>r[key]).length
console.log({total:cases.length,localized:count('hit'),recognized:count('read'),exported:count('ok')})
for(const r of results){
 const baseline=old+'result'+r.i+'.json'
 if(!fs.existsSync(baseline))continue
 const before=JSON.parse(fs.readFileSync(baseline))
 if((before.hit&&!r.hit)||(before.read&&!r.read)){
  console.error('Scan regression on image',r.i)
  process.exitCode=1
 }
}
