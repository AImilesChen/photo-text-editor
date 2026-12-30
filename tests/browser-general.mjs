import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
const origin='http://localhost:8788'
const browser=await launch()
try{
 const page=await browser.newPage()
 const failures=[]
 let calls=0,words=[]
 page.on('pageerror',e=>failures.push(e.message))
 await page.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.origin!==origin){failures.push('external');return route.abort()}
  if(u.pathname==='/api/billing/status')return route.fulfill({json:{credits:3}})
  if(u.pathname==='/api/account/session')return route.fulfill({json:{user:{id:'mock-user',email:'test@example.invalid'},cloudScan:true}})
  if(u.pathname==='/api/vision'){
   calls++
   return route.fulfill({json:{width:1000,height:600,words}})
  }
  if(route.request().method()!=='GET'){failures.push(u.pathname);return route.abort()}
  return route.fulfill({path:'.release/web'+(u.pathname==='/'?'/index.html':u.pathname),...(u.pathname.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
 })
 await page.goto(origin)
 await page.waitForSelector('#scan-notice-0')
 const seed=Number(process.env.LAYOUT_SEED||17)
 const scores=await page.evaluate(async seed=>{
  const {prepareFonts}=await import('/assets/font-match.mjs')
  const {suggest,layout}=await import('/assets/typography.mjs')
  await prepareFonts()
  const canvas=document.createElement('canvas')
  canvas.width=1000;canvas.height=600
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const rows=[]
  for(const [i,font] of ['DM Sans','Georgia','Lora','Oswald','Lobster','Caveat','Pacifico','Arial','Special Elite','Great Vibes'].entries()){
   const text=['Green Valley','West End','Paris Market','Spring Hours','Lake View'][i%5]
   const size=46+(seed*7+i*13)%34,angle=(seed+i*5)%21-10
   const light=(seed+i)%2,weight=i===0||i===7?'700':'400'
   ctx.fillStyle=light?'#302140':'#f7efdd';ctx.fillRect(0,0,1000,600)
   ctx.save();ctx.translate(500,300);ctx.rotate(angle*Math.PI/180)
   ctx.fillStyle=light?'#f5ecd6':'#323956';ctx.font=weight+' '+size+'px "'+font+'"'
   ctx.textAlign='center';ctx.fillText(text,0,0);ctx.restore()
   const image=ctx.getImageData(0,0,1000,600)
   let l=1000,t=600,r=0,b=0
   for(let j=0;j<600000;j++)if(Math.abs(image.data[j*4]-image.data[0])>85){
    const x=j%1000,y=Math.floor(j/1000)
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   }
   const pad=4+((seed+i)%12)
   const bounds=[l-pad,t-3,r-l+pad+6,b-t+pad+4]
   const [x,y,w,h]=bounds
   const line={x,y,w,h,bounds,text,angle,conf:null,size:100,value:text,effect:'plain',color:light?'#f5ecd6':'#323956',font:'DM Sans',weight:'700',tracking:0}
   suggest(line,image)
   const rendered=layout(ctx,line)
   rows.push({font,chosen:line.font,weight:line.weight,delta:Math.round(100*Math.abs(rendered.size-size)/size)})
  }
  return rows
 },seed)
 console.table(scores)
 const matches=scores.filter(a=>a.font===a.chosen).length
 const sizes=scores.filter(a=>a.delta<=10).length
 const found=[]
 for(const [i,target] of ['OPEN DAILY','CITY PARK','NORTH GATE','FRESH BREAD'].entries()){
  const sample=await page.evaluate(({i,target,seed})=>{
   const c=document.createElement('canvas')
   c.width=1000;c.height=600
   const g=c.getContext('2d'),light=i%2===1
   g.fillStyle=light?'#1d2144':'#fff5de';g.fillRect(0,0,1000,600)
   const boxes=[]
   for(let j=0;j<4;j++){
    g.fillStyle=light?'#ffd59e':'#802f5e';g.font='700 24px Arial'
    const x=40+j*240,y=70
    g.fillText('Section '+(j+1),x,y)
    boxes.push({x,y:y-21,w:120,h:26,angle:0,text:'Section '+(j+1)})
   }
   const x=i<2?245:720,y=230+(seed+i*19)%180,angle=[-6,0,7,-3][i]
   g.save();g.translate(x,y);g.rotate(angle*Math.PI/180)
   g.fillStyle=light?'#eef8ff':'#183457';g.font='700 '+(40+(seed+i*11)%12)+'px Arial'
   g.textAlign='center';g.fillText(target,0,0);g.restore()
   g.fillStyle='#d48650';g.beginPath();g.arc(500,500,39,0,7);g.fill()
   return {boxes,image:c.toDataURL(),x,y}
  },{i,target,seed})
  words=sample.boxes
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.zone').click()])
  await picker.setFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(sample.image.split(',')[1],'base64')})
  if(i===0){
   await page.click('dialog.scan-choice .primary')
   await page.waitForSelector('dialog.scan-choice',{state:'detached'})
  }
  await page.waitForSelector('#editor.editing #viewport')
  await page.waitForFunction(()=>document.querySelector('#cancel').hidden,null,{timeout:60000})
  const areas=await page.locator('#areas option').allTextContents()
  const extras=areas.filter(a=>/^\d+ · /.test(a)).slice(words.length)
  console.log(target,extras)
  assert.equal(calls,i+1)
  assert.equal(extras.length,1)
  const overlay=page.locator('#overlay')
  await overlay.click({position:await overlay.evaluate((e,s)=>({x:e.clientWidth*s.x/1000,y:e.clientHeight*(s.y-15)/600}),{x:sample.x,y:sample.y})})
  assert.equal(await page.inputValue('#original'),target)
  if(extras.some(a=>a.endsWith(target)))found.push(target)
  await page.click('#clear')
 }
 console.log({seed,matches,sizes,recovered:found.length})
 assert.deepEqual(failures,[])
 assert.ok(matches>=8&&sizes>=8&&found.length===4)
}finally{await browser.close()}
