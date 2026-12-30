import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await launch()
try{
 for(const width of [1366,390]){
  const page=await browser.newPage({viewport:{width,height:820}})
  const base='http://localhost:8788',file='lab/data/screenshot-0-img.png'
  const errors=[]
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  let calls=0,limit=false,models=0
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!==base){errors.push('external');return route.abort()}
   if(u.pathname.startsWith('/models/'))models++
   if(u.pathname==='/api/account/session')return route.fulfill({json:{user:{email:'test@example.invalid'},cloudScan:true}})
   if(u.pathname==='/api/vision'){
    calls++
    assert.equal(req.method(),'POST')
    assert.equal(req.headers()['x-pte-consent'],'google-vision-v1')
    assert.equal(req.headers()['content-type'],'image/jpeg')
    if(limit)return route.fulfill({status:429,json:{error:'limit'}})
    const [w,h]=await page.locator('#image').evaluate(el=>[el.width,el.height])
    return route.fulfill({json:{width:w,height:h,words:[{text:'TEXT',x:10,y:30,w:100,h:30,angle:0},{text:'BOX',x:120,y:30,w:80,h:30,angle:0}]}})
   }
   if(req.method()!=='GET'){errors.push('unexpected');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  const ready=async()=>{
   await page.waitForSelector('#scan-notice-0')
   assert.equal(await page.locator('#cloud-scan').count(),0)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  const upload=async(kind='choose',path=file)=>{
   if(kind==='choose'){
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
    await picker.setFiles(path)
   }else await page.evaluate(({kind,bytes})=>{
    const files=new DataTransfer()
    files.items.add(new File([new Uint8Array(bytes)],'fixture.png',{type:'image/png'}))
    const event=new Event(kind,{bubbles:true,cancelable:true})
    Object.defineProperty(event,kind==='drop'?'dataTransfer':'clipboardData',{value:files})
    document.querySelector('.zone').dispatchEvent(event)
   },{kind,bytes:[...fs.readFileSync(path)]})
   await page.waitForSelector('#editor.editing #viewport')
   await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:60000})
   assert.equal(await page.locator('dialog[open]').count(),0)
   return page.locator('#areas').textContent()
  }
  await page.goto(base)
  await ready()
  await page.screenshot({path:'.cache/auto-upload-'+width+'.png'})
  for(const kind of ['choose','drop','paste']){
   const prior=calls
   assert.match(await upload(kind),/TEXT BOX/)
   assert.equal(calls,prior+1)
   assert.equal(models,0)
   if(kind==='choose'){
    await page.screenshot({path:'.cache/auto-edit-'+width+'.png'})
    await page.click('#edit-scan')
    await page.click('#retry')
    await page.waitForFunction(()=>document.querySelector('#cancel').hidden)
    assert.equal(calls,prior+1)
   }
   await page.click('#clear')
  }
  await page.locator('#scan-notice-0 button').click()
  await page.reload()
  await ready()
  assert.match(await page.locator('#scan-notice-0').textContent(),/this device/)
  assert.match(await upload(),/Save draft/)
  assert.equal(calls,3)
  await page.click('#clear')
  await page.locator('#scan-notice-0 button').click()
  limit=true
  assert.match(await upload(),/Save draft/)
  assert.equal(calls,4)
  assert.ok(await page.isHidden('#scan-notice-0'))
  if(width===1366){
   await page.click('#clear')
   const detected=await upload('choose','examples/home/sale-before.webp')
   assert.match(detected,/50% OFF/)
   assert.match(detected,/SALE/)
   assert.match(detected,/IN STORE ONLY/)
   for(const [u,v,expected] of [[.47,.50,'50% OFF'],[.82,.21,'SALE']]){
    const area=page.locator('#overlay')
    const position=await area.evaluate((e,[u,v])=>({x:e.clientWidth*u,y:e.clientHeight*v}),[u,v])
    await area.click({position})
    assert.equal(await page.inputValue('#original'),expected)
   }
   assert.equal(calls,4)
  }
  assert.deepEqual(errors,[])
  console.log(width,'automatic picker/drop/paste, no dialog or model downloads on success, local retry and opt-out, quota fallback passed')
  await page.close()
 }
}finally{await browser.close()}
