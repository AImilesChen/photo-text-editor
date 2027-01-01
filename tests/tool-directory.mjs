// Run against a local public build. No login, cloud recognition or real billing calls.
import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'
import {searchCopy} from '../scripts/search-copy.mjs'
import {specialty,tools} from '../scripts/tool-catalog.mjs'
import sharp from 'sharp'
const base='http://127.0.0.1:8793'
const browser=await launch()
try{
 const page=await browser.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce'})
 page.setDefaultTimeout(30000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin===base){
   if(url.pathname==='/api/account/session')return route.fulfill({json:{user:null}})
   if(url.pathname==='/api/billing/download')return route.fulfill({json:{account:'fixture',unlocked:true}})
   if(req.method()==='GET')return route.continue()
  }
  errors.push(url.pathname)
  return route.abort()
 })
 await page.goto(base+'/')
 assert.equal(await page.locator('.td-quick a').count(),5)
 await page.click('[aria-controls="sn-tools"]')
 await page.click('#nav a[href="/tools"]')
 await page.waitForURL(base+'/tools')
 const paths=await page.locator('.td-card').evaluateAll(cards=>cards.map(el=>el.pathname))
 assert.equal(new Set(paths).size,14)
 assert.deepEqual(paths,tools.map(t=>t.path))
 const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
 assert.deepEqual(schema.mainEntity.itemListElement.map(el=>new URL(el.url).pathname),paths)
 for(const t of specialty){
  await page.click('.td-card[href="'+t.path+'"]')
  await page.waitForURL(base+t.path)
  assert.equal(await page.title(),searchCopy[t.path].title)
  assert.equal(await page.locator('#faq details').count(),12)
  assert.equal(await page.locator('.article ol li').count(),3)
  await page.click('[data-view="0"]')
  assert.equal(await page.getAttribute('[data-view="0"]','aria-pressed'),'true')
  await page.click('[data-view="1"]')
  const src=await page.getAttribute('#try','data-sample-src')
  const sample=await sharp('.release/web'+src).metadata()
  assert.equal(sample.format,t.mode==='jpeg'?'jpeg':'png')
  await page.click('#try')
  await page.waitForSelector('#editor.editing')
  if(await page.isVisible('#cancel'))await page.click('#cancel')
  await page.waitForSelector('#cancel',{state:'hidden'})
  if(await page.isHidden('#detector'))await page.click('#edit-scan')
  await page.selectOption('#detector','manual')
  await page.locator('#overlay').press('Enter')
  if(t.mode==='font'){
   assert.ok(await page.isVisible('#font'))
   assert.ok(await page.isVisible('#rematch'))
  }
  await page.fill('#replace',({photo:'Luna',price:'$5.50',product:'Sage',font:'Groove',jpeg:'Golden',png:'New visitors'})[t.mode])
  await page.click('#add')
  await page.click('#generate')
  await page.waitForSelector('#gallery:visible')
  assert.ok(await page.locator('.result-thumb').count())
  if(['jpeg','png'].includes(t.mode)){
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('.card-download').first().click()])
   const result=await sharp(await file.path()).metadata()
   assert.deepEqual([result.format,result.width,result.height],[t.mode,sample.width,sample.height])
  }
  await page.locator('.result-thumb').first().click()
  await page.waitForSelector('#result:visible')
  assert.equal(await page.inputValue('#format'),t.mode==='jpeg'?'jpeg':'png')
  console.log(t.path,'sample, manual edit and result preview OK')
  await page.goto(base+'/tools')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
