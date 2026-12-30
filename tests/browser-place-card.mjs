import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'

const base='http://localhost:8788'
const browser=await launch()
try{
 for(const [name,cloud,saveData] of [['Emma',true],['Emma',false],['Luna',true],['Luna',false],['Luna',true,true]]){
  const after=name==='Luna'
  const page=await browser.newPage({viewport:{width:1366,height:850}})
  if(saveData)await page.addInitScript(()=>Object.defineProperty(navigator.connection,'saveData',{value:true}))
  const errors=[]
  let calls=0,models=0
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.pathname.startsWith('/models/'))models++
   if(u.origin!==base){errors.push(u.origin);return route.abort()}
   if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
   if(u.pathname==='/api/account/session')return route.fulfill({json:cloud?{user:{id:'mock-user',email:'test@example.invalid'},cloudScan:true}:{}})
   if(cloud&&u.pathname==='/api/vision'){
    calls++
    const words=[{text:'A SEAT FOR',x:441,y:149,w:139,h:31,angle:5}]
    if(after)words.push({text:'TABLEN°04',x:402,y:405,w:171,h:34,angle:5})
    return route.fulfill({json:{width:1000,height:560,words}})
   }
   if(req.method()!=='GET'){errors.push('unexpected request');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await page.goto(base)
  if(cloud)await page.waitForSelector('#scan-notice-0')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles(after?'examples/home/place-card-after.webp':'examples/home/place-card-before.webp')
  if(cloud){
   await page.click('dialog.scan-choice .primary')
   await page.waitForSelector('dialog.scan-choice',{state:'detached'})
  }
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
  const areas=await page.locator('#areas option').allTextContents()
  console.log(cloud?'Mocked cloud':'Local',name,saveData?'Data saver':'',areas)

  assert.equal(areas.filter(t=>/^\d+ · /.test(t)).length,3)
  assert.equal(areas.filter(t=>t.includes(name)).length,saveData?0:1)
  assert.equal(areas.filter(t=>t.includes('N°04')).length,1)
  const area=page.locator('#overlay')
  await page.locator('#sheet').screenshot({path:'.cache/card-'+name+'-'+(saveData?'offline':cloud?'cloud':'local')+'.png'})
  for(const [x,y] of [[.48,.75],[after ? .4 : .33,.48]]){
   await area.click({position:await area.evaluate((e,[x,y])=>({x:e.clientWidth*x,y:e.clientHeight*y}),[x,y])})
   assert.equal(await page.inputValue('#original'),y>.7?'TABLEN°04':saveData?'':name)
  }
  if(saveData){
   await page.fill('#original',name)
   await page.locator('#original').blur()
  }
  assert.equal(await page.inputValue('#font'),'Great Vibes')
  const bounds=await page.evaluate(()=>['x','y','w','h'].map(k=>Number(document.getElementById(k).value)))
  const [x,y,w,h]=bounds
  if(after)assert.ok(x<=340&&x+w>=661&&y<=212&&y+h>=401&&y+h<=405)
  else assert.ok(x<=309&&x+w>=699&&y<=208&&y+h>=365)
  assert.equal(models,0)
  assert.equal(calls,cloud?1:0)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
