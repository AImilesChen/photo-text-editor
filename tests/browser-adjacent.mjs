import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

// Run the real on-device scan for the homepage example, then replay
// loose word boxes through the upload path without sending the file out.
const root='http://localhost:8788'
const browser=await launch()
try{
 for(const upload of [false,true]){
  const p=await browser.newPage({viewport:{width:upload?390:1366,height:850}})
  const errors=[]
  let calls=0
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url())
   if(u.origin!==root)return route.abort()
   if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
   if(u.pathname==='/api/account/session')return route.fulfill({json:upload?
    {user:{id:'mock-user',email:'sample@example.invalid'},cloudScan:true}:{user:null}})
   if(upload&&u.pathname==='/api/vision'){
    calls++
    return route.fulfill({json:{width:381,height:473,words:[
     {text:'Night',x:90,y:10,w:207,h:64,angle:0},
     {text:'MARKET',x:42,y:55,w:301,h:113,angle:0},
     {text:'Saturday',x:111,y:383,w:161,h:39,angle:0},
     {text:'4–8 PM',x:134,y:426,w:109,h:22,angle:0}
    ]}})
   }
   if(r.method()!=='GET'){errors.push(r.method());return route.abort()}
   const path='.release/web'+(u.pathname==='/'?'/index.html':u.pathname)
   if(!fs.existsSync(path))return route.fulfill({status:404,body:''})
   return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await p.goto(root)
  if(upload){
   await p.waitForSelector('#scan-notice-0')
   const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator('.zone').click()])
   await picker.setFiles('.release/web/assets/input-0.png')
   await p.waitForSelector('dialog.scan-choice[open]')
   assert.equal(calls,0)
   await p.click('dialog.scan-choice .primary')
   await p.waitForSelector('dialog.scan-choice',{state:'detached'})
  }else await p.click('#try')
  await p.waitForSelector('#editor.editing #viewport')
  await p.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
  assert.equal(calls,upload?1:0)
  await p.click('#edit-scan')
  const value=await p.locator('#areas option').filter({hasText:'MARKET'}).getAttribute('value')
  await p.selectOption('#areas',value)
  await p.fill('#replace','HELLO')
  await p.click('#add')
  await p.click('#generate')
  await p.waitForSelector('#gallery:visible')
  const results=await p.locator('.result-thumb canvas').evaluateAll(async cards=>{
   const img=new Image()
   img.src='/assets/input-0.png'
   await img.decode()
   const c=document.createElement('canvas')
   c.width=img.width;c.height=img.height
   const ctx=c.getContext('2d')
   ctx.drawImage(img,0,0)
   const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data
   const before=pixels(c)
   return cards.map(card=>{
    let outside=0,changed=0,top=Infinity,bottom=0
    const after=pixels(card),columns=new Uint8Array(c.width)
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
     const i=4*(y*c.width+x)
     const diff=[0,1,2,3].some(t=>before[i+t]!==after[i+t])
     if(y<91||y>=170){
      if(diff)outside++
     }else{
      if(diff)changed++
      if(after[i]<55&&after[i+1]<80&&after[i+2]<120){
       top=Math.min(y,top);bottom=Math.max(y,bottom);columns[x]=1
      }
     }
    }
    const letters=columns.reduce((count,v,i)=>count+Number(v&&!columns[i-1]),0)
    return {outside,changed,top,bottom,letters}
   })
  })
  console.log(upload?'Mock upload':'Sample',results)
  assert.equal(results.length,4)
  for(const result of results){
   assert.equal(result.outside,0)
   assert.equal(result.letters,5)
   assert.ok(result.changed>4000)
   assert.ok(result.top>91&&result.bottom-result.top>=66&&result.bottom<=168)
  }
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close()}
