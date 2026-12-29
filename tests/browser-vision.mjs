import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
try{
for(const width of [1366,390]){
 const page=await browser.newPage({viewport:{width,height:820}})
 const base='http://localhost:8788'
 const errors=[]
 page.setDefaultTimeout(15000)
 page.on('pageerror',e=>errors.push(e.message))
 let calls=0
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url())
  if(u.origin!==base){errors.push('external');return route.abort()}
  if(u.pathname==='/api/account/session')return route.fulfill({json:{user:{email:'test@example.invalid'},cloudScan:true}})
  if(u.pathname==='/api/vision'){
   calls++
   assert.equal(req.method(),'POST')
   assert.equal(req.headers()['x-pte-consent'],'google-vision-v1')
   assert.equal(req.headers()['content-type'],'image/jpeg')
   const [w,h]=await page.locator('#image').evaluate(el=>[el.width,el.height])
   if(calls===2)return route.fulfill({status:429,json:{error:'limit'}})
   return route.fulfill({json:{width:w,height:h,words:[{text:'TEXT',x:10,y:30,w:100,h:30,angle:0},{text:'BOX',x:120,y:30,w:80,h:30,angle:0}]}})
  }
  if(req.method()!=='GET'){errors.push('unexpected');return route.abort()}
  return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
 })
 await page.goto(base)
 await page.waitForSelector('#recent',{state:'attached'})
 await page.setInputFiles('#file','lab/data/screenshot-0-img.png')
 await page.waitForSelector('#cloud-scan')
 await page.click('#cloud-scan')
 assert.equal(calls,0)
 await page.screenshot({path:'.cache/vision-'+width+'.png'})
 await page.getByText('Keep editing locally',{exact:true}).click()
 assert.equal(calls,0)
 for(let i=0;i<2;i++){
  await page.click('#cloud-scan')
  await page.getByText('Send and scan',{exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden)
  assert.equal(calls,i+1)
  assert.match(await page.locator('#areas').textContent(),/TEXT BOX/)
 }
 assert.equal(await page.isVisible('#cloud-scan'),false)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log(width,'local consent, reject, simulated scan, grouped text, limit fallback passed')
 await page.close()
}
}finally{await browser.close()}
