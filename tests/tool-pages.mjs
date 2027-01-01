import {launch} from '../lab/fixtures.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const base=process.argv[2]||'http://127.0.0.1:8793'
const browser=await launch()
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:850}})
 p.setDefaultTimeout(13000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',route=>{
  const req=route.request()
  if(req.url()===base+'/api/account/session')return route.fulfill({json:{user:null}})
  if(req.url()===base+'/api/billing/download')return route.fulfill({json:{account:'fixture',unlocked:true}})
  if(req.method()==='GET'&&req.url().startsWith(base+'/'))return route.continue()
  errors.push('non-local asset or unexpected request')
  return route.abort()
 })
 for(const [route,i,box] of [['/remove-text-from-image',9,[176,294,548,82]],['/translate-text-in-image',10,[280,260,340,128]]]){
  await p.goto(base+route)
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.getAttribute('meta[property="og:url"]','content'),'https://phototexteditor.net'+route)
  const out='evidence/public/'+new URL(base).hostname+'/'
  fs.mkdirSync(out,{recursive:true})
  await p.screenshot({path:out+i+'-tool.png'})
  const file='.release/web/assets/input-'+i+'.png'
  await p.setInputFiles('#file',file)
  await p.waitForSelector('#editor.editing')
 if(await p.isVisible('#cancel'))await p.click('#cancel')
 if(await p.isHidden('#detector'))await p.click('#edit-scan')
 await p.selectOption('#detector','manual')

  await p.locator('#overlay').press('Enter')
  await p.click('#settings')
  if(await p.isHidden('#solid'))await p.click('#mask summary')
  for(const [k,v] of ['x','y','w','h'].entries())await p.fill('#'+v,String(box[k]))
  await p.click('#widen')
  assert.ok(+await p.inputValue('#w')>box[2])
  await p.click('#undo')
  assert.equal(+await p.inputValue('#w'),box[2])
  await p.selectOption('#solid','1')
  await p.click('#mask summary')
  if(i===9){
   assert.equal(await p.innerText('#generate'),'Remove Text (1)')
   assert.ok(await p.isHidden('#replace'))
  }else{
   await p.fill('#replace','Café\n東京')
   await p.fill('#color','#ffecc1')
  }
  if(i!==9)await p.click('#add')
  await p.click('#generate')
  if(i!==9){
   await p.waitForSelector('#gallery:visible')
   assert.equal(await p.locator('.result-thumb').count(),4)
   await p.locator('.result-thumb').first().click()
  }
  await p.waitForSelector('#result:visible')
  const slider=p.locator('#sheet .photo-reveal input')
  await slider.focus()
  await slider.press('End')
  assert.equal(await p.inputValue('#compare'),'0')
  await slider.press('Home')
  assert.equal(await p.inputValue('#compare'),'100')
  await slider.evaluate(el=>{el.value=50;el.dispatchEvent(new Event('input'))})
  await p.locator('#sheet').screenshot({path:out+i+'-divider.png'})
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
  const raw=b=>sharp(b).removeAlpha().raw().toBuffer()
  const old=await raw(file),next=await raw(await d.path())
  assert.equal(old.length,next.length)
  assert.ok(!old.equals(next))
  if(i===9){
   const plain=await raw('.release/web/assets/output-9.png')
   assert.ok(next.equals(plain))
  }
  await d.saveAs(out+i+'-export.png')
  console.log('Exported',route)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
