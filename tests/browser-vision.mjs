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
  let calls=0,limit=false,models=0,poster=false
  const heading='STUDIO 08 × ARCHIVE COLLECTION'
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!==base){errors.push('external');return route.abort()}
   if(u.pathname.startsWith('/models/'))models++
   if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
   if(u.pathname==='/api/account/session')return route.fulfill({json:{user:{id:'mock-user',email:'test@example.invalid'},cloudScan:true}})
   if(u.pathname==='/api/vision'){
    calls++
    assert.equal(req.method(),'POST')
    assert.equal(req.headers()['x-pte-consent'],'google-vision-v1')
    assert.equal(req.headers()['content-type'],'image/jpeg')
    if(limit)return route.fulfill({status:429,json:{error:'limit'}})
    const [w,h]=await page.locator('#image').evaluate(el=>[el.width,el.height])
    if(poster)return route.fulfill({json:{width:w,height:h,words:[
     {text:heading,x:386,y:164,w:830,h:107,angle:-5}
    ]}})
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
   if(calls===0){
    await page.waitForSelector('dialog.scan-choice[open]')
    assert.equal(calls,0)
    await page.click('dialog.scan-choice .primary')
    await page.waitForSelector('dialog.scan-choice',{state:'detached'})
   }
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
  // Reproduce the inclined poster heading without sending a real OCR request.
  poster=true
  assert.ok((await upload('choose','examples/home/sale-before.webp')).includes(heading))
  await page.click('#edit-scan')
  await page.selectOption('#areas','0')
  assert.equal(await page.inputValue('#original'),heading)
  for(const text of [heading,'i'.repeat(33),'hello every body']){
   await page.fill('#replace',text)
   assert.equal(await page.textContent('#fit'),'')
  }
  assert.equal(await page.textContent('#letter-count'),'16 chars')
  await page.click('#add')
  assert.equal(await page.locator('dialog[open]').count(),0)
  assert.equal(await page.innerText('#change-rows span'),'→ hello every body')
  await page.click('#change-rows button:first-child')
  await page.fill('#replace','W'.repeat(400))
  assert.match(await page.textContent('#fit'),/hard to read/)
  await page.click('#add')
  assert.equal(await page.locator('dialog[open]').count(),0)
  await page.click('#change-rows button:first-child')
  await page.fill('#replace','hello every body')
  assert.equal(await page.textContent('#fit'),'')
  await page.locator('#size').evaluate(el=>{
   el.value='140'
   el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  assert.match(await page.textContent('#fit'),/outside the selection/)
  assert.ok(await page.isEnabled('#add'))
  await page.click('#clear')
  poster=false
  assert.equal(calls,4)
  await page.locator('#scan-notice-0 button').click()
  await page.reload()
  await ready()
  assert.match(await page.locator('#scan-notice-0').textContent(),/this device/)
  assert.match(await upload(),/Save draft/)
  assert.equal(calls,4)
  await page.click('#clear')
  await page.locator('#scan-notice-0 button').click()
  await page.click('dialog.scan-choice .primary')
  await page.waitForSelector('dialog.scan-choice',{state:'detached'})
  limit=true
  assert.match(await upload(),/Save draft/)
  assert.equal(calls,5)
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
   assert.equal(calls,5)
  }
  assert.deepEqual(errors,[])
  console.log(width,'automatic picker/drop/paste, first upload consent, no repeated prompts or model downloads on success, local retry and opt-out, quota fallback passed')
  await page.close()
 }
}finally{await browser.close()}
