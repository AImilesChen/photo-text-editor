import assert from 'node:assert/strict'
import sharp from 'sharp'
import {launch} from '../lab/fixtures.mjs'

const base='http://localhost:8788', poster='examples/home/sale-before.webp'
const heading='STUDIO 08 × ARCHIVE COLLECTION'
const browser=await launch()
// Project the heading onto axes parallel to the poster, ignoring empty corners.
function measure(data){
 const rows=[],cols=[]
 for(let y=143;y<288;y++)for(let x=385;x<1218;x++){
  const v=y-216+.08749*(x-801)
  if(Math.abs(v)>55||data[4*(y*1800+x)]>110)continue
  rows.push(v);cols.push(x)
 }
 assert.ok(rows.length>50)
 const left=Math.min(...cols),width=Math.max(...cols)-left+1
 // "hello" has ascenders but no descenders. Compare that section alone to
 // the original capital letters, then check the entire line across versions.
 const body=rows.filter((_,i)=>cols[i]<left+width*.3)
 return {body:Math.max(...body)-Math.min(...body)+1,height:Math.max(...rows)-Math.min(...rows)+1,width}
}
try{
 const ref=measure(await sharp(poster).ensureAlpha().raw().toBuffer())
 console.log('Source',ref)
 for(const cloud of [true,false]){
  const page=await browser.newPage({viewport:{width:1366,height:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!==base){errors.push(u.origin);return route.abort()}
   if(u.pathname==='/api/account/session')return route.fulfill({json:cloud?{user:{email:'test@example.invalid'},cloudScan:true}:{}})
   if(cloud&&u.pathname==='/api/vision')return route.fulfill({json:{width:1800,height:1013,
    words:[{text:heading,x:386,y:164,w:830,h:107,angle:-5}]}})
   if(req.method()!=='GET'){errors.push('unexpected request');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await page.goto(base)
  if(cloud)await page.waitForSelector('#scan-notice-0')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles(poster)
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:60000})
  const area=page.locator('#overlay')
  await area.click({position:await area.evaluate(e=>({x:e.clientWidth*.43,y:e.clientHeight*.215}))})
  console.log(cloud?'Simulated':'Local',await page.inputValue('#original'),await page.evaluate(()=>['x','y','w','h','angle','size','font','tracking'].map(k=>document.getElementById(k)?.value)))
  await page.fill('#replace','hello every body')
  await page.click('#add')
  await page.click('#generate')
  await page.waitForSelector('#gallery:visible',{timeout:90000})
  assert.equal(await page.locator('.result-thumb').count(),4)
  const measurements=[]
  for(let i=0;i<4;i++){
   await page.locator('.result-thumb').nth(i).click()
   await page.click('#after')
   const preview=await page.locator('#image').evaluate(e=>e.toDataURL())
   const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')])
   const pixels=await sharp(await download.path()).ensureAlpha().raw().toBuffer()
   const visible=await sharp(Buffer.from(preview.split(',')[1],'base64')).ensureAlpha().raw().toBuffer()
   assert.ok(visible.equals(pixels),'PNG matches After view')
   measurements.push(measure(pixels))
   if(!i)await page.locator('#image').screenshot({path:'.cache/heading-'+(cloud?'fixture':'local')+'.png'})
   await page.click('#all-results')
  }
  console.log('A–D',measurements)
  const heights=measurements.map(m=>m.height)
  assert.ok(Math.max(...heights)-Math.min(...heights)<2)
  for(const m of measurements)assert.ok(Math.abs(m.body-ref.height)<3)
  assert.equal(new Set(measurements.map(m=>m.width)).size,4)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
