import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'

const base='http://localhost:8788'
const browser=await launch()
try{
 for(const cloud of [false,true]){
  const page=await browser.newPage({viewport:{width:cloud?390:1366,height:850}})
  const errors=[]
  let calls=0
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!==base){errors.push(u.origin);return route.abort()}
   if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
   if(u.pathname==='/api/account/session')return route.fulfill({json:cloud?{user:{id:'mock-user',email:'test@example.invalid'},cloudScan:true}:{}})
   if(cloud&&u.pathname==='/api/vision'){
    calls++
    return route.fulfill({json:{width:1800,height:1013,words:[
     {text:'Fresh p',x:608,y:308,w:370,h:130,angle:-4},
     {text:'pasta',x:922,y:284,w:279,h:147,angle:-9},
     {text:'with basil',x:664,y:476,w:558,h:158,angle:-6}
    ]}})
   }
   if(req.method()!=='GET'){errors.push('unexpected request');return route.abort()}
   return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
  })
  await page.goto(base)
  if(cloud)await page.waitForSelector('#scan-notice-0')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles('examples/home/pasta-before.webp')
  if(cloud){
   await page.click('dialog.scan-choice .primary')
   await page.waitForSelector('dialog.scan-choice',{state:'detached'})
  }
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:90000})
  const areas=await page.locator('#areas option').allTextContents()
  console.log(cloud?'Mocked cloud':'Local',areas)
  assert.equal(areas.filter(s=>s.includes('Fresh pasta')).length,1)
  assert.ok(areas.some(s=>s.endsWith('with basil')))
  const area=page.locator('#overlay')
  if(!cloud)await page.locator('#sheet').screenshot({path:'.cache/complete-note.png'})
  // Click the last letter that used to fall outside the selection.
  await area.click({position:await area.evaluate(e=>({x:e.clientWidth*.65,y:e.clientHeight*.346}))})
  assert.equal(await page.inputValue('#original'),'Fresh pasta')
  const ink=()=>page.locator('#image').evaluate(el=>{
   const d=el.getContext('2d').getImageData(0,0,el.width,el.height).data
   const blue=(x0,y0,x1,y1)=>{
    let count=0
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     const i=(y*el.width+x)*4
     if(d[i]<100&&d[i+2]>d[i]+50)count++
    }
    return count
   }
   return [blue(590,270,980,450),blue(980,270,1210,450),blue(650,466,1240,700)]
  })
  const before=await ink()
  await page.fill('#replace','Hot soup')
  await page.click('#add')
  await page.click('#generate')
  await page.locator('.result-thumb').first().click({timeout:60000})
  await page.click('#clean')
  const after=await ink()
  console.log('Original vs repaired ink pixels (left, right, next line)',before,after)
  assert.ok(before[1]>100)
  assert.ok(after[0]<before[0]*.01&&after[1]<before[1]*.01)
  assert.equal(after[2],before[2])
  await page.click('#after')
  if(!cloud)await page.locator('#image').screenshot({path:'.cache/complete-note-result.png'})
  assert.equal(calls,cloud?1:0)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
