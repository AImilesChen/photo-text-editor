// Optional private benchmark: node tests/browser-photos.mjs after build:public.
// The labelled image set stays outside git. The test-only getter is added
// to the browser response in memory, never to the production bundle.
import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'
import fs from 'node:fs'
const origin='http://localhost:8788',dir='evidence/blind-01/'
const {cases}=JSON.parse(fs.readFileSync(dir+'plan.json'))
assert.ok(cases.length,'empty fixture manifest')
const browser=await launch(),rows=[],errors=[]
try{
const p=await browser.newPage({viewport:{width:1366,height:900}})
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(u.origin!==origin||route.request().method()!=='GET'){errors.push(u.pathname);return route.abort()}
 if(u.pathname==='/api/account/session')return route.fulfill({json:{}})
 const path='.release/web'+(u.pathname==='/'?'/index.html':u.pathname)
 if(u.pathname==='/assets/app.mjs')return route.fulfill({body:fs.readFileSync(path,'utf8').replace('const snapshot=()', 'window.testLines=()=>items.map(({x,y,w,h,text,supplement,unread})=>({x,y,w,h,text,supplement,unread}));const snapshot=()'),contentType:'application/javascript'})
 return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
})
await p.goto(origin)
for(const {i,from,box} of cases){
 assert.ok(Number.isInteger(i))
 const start=Date.now()
 await p.setInputFiles('#file',dir+'full/'+i+'-input.png')
 await p.waitForSelector('#editor.editing #viewport')
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
 const lines=await p.evaluate(()=>window.testLines())
 const [x,y,w,h]=box
 for(const b of lines){
 const pixels=Math.max(0,Math.min(x+w,b.x+b.w)-Math.max(x,b.x))*Math.max(0,Math.min(y+h,b.y+b.h)-Math.max(y,b.y))
 b.iou=pixels/(w*h+b.w*b.h-pixels)
 }
 const top=lines.sort((a,b)=>b.iou-a.iou)[0]
 const norm=t=>t.normalize('NFC').replace(/\s/g,'').toLowerCase()
 const hit=top?.iou>=.5,read=hit&&norm(top.text)===norm(from)
 rows.push({i,from,hit,read,lines,ms:Date.now()-start})
 console.log(i,hit,read,lines.length,lines.filter(b=>b.unread).length)

 await p.click('#clear')
}
const coverage=rows.filter(r=>r.hit).length,correct=rows.filter(r=>r.read).length
console.log({coverage,correct,total:rows.length})
assert.deepEqual(errors,[])
assert.ok(coverage/rows.length>=.75,'target box coverage dropped below 75%')
assert.ok(correct/rows.length>=.44,'location + normalised spelling fell below 44%')
}finally{await browser.close()}
