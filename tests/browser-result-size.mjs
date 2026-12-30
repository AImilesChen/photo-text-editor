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
   if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
   if(u.pathname==='/api/account/session')return route.fulfill({json:cloud?{user:{id:'mock-user',email:'test@example.invalid'},cloudScan:true}:{}})
   if(cloud&&u.pathname==='/api/vision')return route.fulfill({json:{width:1800,height:1013,
    words:[{text:heading,x:386,y:164,w:830,h:107,angle:-5}]}})
   if(req.method()!=='GET'){errors.push('unexpected request');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await page.goto(base)
  if(cloud)await page.waitForSelector('#scan-notice-0')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles(poster)
  if(cloud){
   await page.click('dialog.scan-choice .primary')
   await page.waitForSelector('dialog.scan-choice',{state:'detached'})
  }
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:60000})
  const area=page.locator('#overlay')
  await area.click({position:await area.evaluate(e=>({x:e.clientWidth*.43,y:e.clientHeight*.215}))})
  console.log(cloud?'Simulated':'Local',await page.inputValue('#original'),await page.evaluate(()=>['x','y','w','h','angle','size','font','weight','tracking'].map(k=>document.getElementById(k)?.value)))
  assert.equal(await page.inputValue('#font'),'DM Sans')
  assert.ok(+await page.inputValue('#weight')>=750)
  assert.ok(+await page.inputValue('#tracking')>0)
  assert.ok(await page.locator('#variants button').count()>=2)
  await page.fill('#replace','hello every body')
  await page.click('#add')
  await page.click('#generate')
  await page.waitForSelector('#gallery:visible',{timeout:90000})
  assert.equal(await page.locator('.result-thumb').count(),4)
  assert.deepEqual(await page.locator('.result-thumb span').allTextContents(),['A · Font match','B · Original case','C · Similar font','D · Fine spacing'])
  const titles=await page.locator('.result-thumb').evaluateAll(els=>els.map(el=>el.title))
  console.log(titles)
  assert.match(titles[1],/^HELLO EVERY BODY /)
  for(const i of [0,2,3])assert.match(titles[i],/^hello every body /)
  assert.doesNotMatch(titles[2],/DM Sans/)
  await page.locator('#result-cards').screenshot({path:'.cache/font-cards-'+(cloud?'fixture':'local')+'.png'})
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
   if(cloud)await page.locator('#image').screenshot({path:'.cache/poster-result-'+i+'.png'})
   await page.click('#all-results')
  }
  console.log('A–D',measurements)
  // The uppercase option has no descenders. Compare its cap height to
  // the body of the lowercase options, not the tail of the y.
  const heights=measurements.filter((_,i)=>i!==1).map(m=>m.height)
  assert.ok(Math.max(...heights)-Math.min(...heights)<2)
  for(const m of measurements)assert.ok(Math.abs(m.body-ref.height)<3)
  assert.ok(measurements[3].width>measurements[0].width)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
