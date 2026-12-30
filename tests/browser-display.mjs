import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'

const base='http://localhost:8788'
const browser=await launch()
try{
 for(const cloud of [false,true]){
  const page=await browser.newPage({viewport:{width:1366,height:850}})
  const errors=[]
  let calls=0
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!==base){errors.push(u.origin);return route.abort()}
   if(u.pathname==='/api/account/session')return route.fulfill({json:cloud?{user:{email:'test@example.invalid'},cloudScan:true}:{}})
   if(cloud&&u.pathname==='/api/vision'){
    calls++
    return route.fulfill({json:{width:1000,height:720,words:[
     {text:'SOUND·SERIES',x:378,y:148,w:245,h:25,angle:0},
     {text:'Disco',x:243,y:262,w:501,h:199,angle:-9},
     {text:'VOL. 09 / 33 RPM',x:402,y:551,w:193,h:25,angle:0}
    ]}})
   }
   if(req.method()!=='GET'){errors.push('unexpected request');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await page.goto(base)
  if(cloud)await page.waitForSelector('#scan-notice-0')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles('examples/home/vinyl-before.webp')
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
  const areas=await page.locator('#areas option').allTextContents()
  console.log(cloud?'Mocked cloud':'Local',areas)

  for(const [y,replacement] of [[.5,'Dance'],[.225,'happy everyday']]){
   const area=page.locator('#overlay')
   await area.click({position:await area.evaluate((e,y)=>({x:e.clientWidth*.5,y:e.clientHeight*y}),y)})
   assert.equal(await page.inputValue('#font'),y===.5?'Lobster':'DM Sans')
   assert.equal(await page.inputValue('#weight'),y===.5?'400':'700')
   if(y===.5)assert.equal(await page.inputValue('#angle'),'-9')
   await page.fill('#replace',replacement)
   await page.click('#add')
  }
  await page.click('#generate')
  await page.locator('.result-thumb').first().click({timeout:60000})
  let residue
  for(const view of ['clean','after']){
   await page.click('#'+view)
   if(view==='clean')residue=await page.locator('#image').evaluate(e=>{
    const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data
    let dark=0
    for(let y=242;y<469;y++)for(let x=366;x<632;x++){
     if(Math.hypot(x-498,y-354)<135&&d[4*(y*e.width+x)]<175)dark++
    }
    return dark
   })
   await page.locator('#image').screenshot({path:'.cache/record-'+(cloud?'fixture':'local')+'-'+view+'.png'})
  }
  await page.click('#all-results')
  await page.locator('#result-cards').screenshot({path:'.cache/record-'+(cloud?'fixture':'local')+'.png'})
  console.log('Dark pixels left in the centre',residue)
  assert.ok(residue<50)
  assert.equal(await page.locator('.result-thumb').count(),4)
  assert.equal(calls,cloud?1:0)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
