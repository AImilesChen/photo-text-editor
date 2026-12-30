// Repeatable, in-memory calibration with known fonts and clean paper.
// Run after build:public. Optional --baseline serves the previous source
// from git in memory, while using the same browser and bundled fonts.
import {execFileSync} from 'node:child_process'
import {launch} from '../lab/fixtures.mjs'
import assert from 'node:assert/strict'
const base='http://localhost:8788'
const baseline=process.argv.includes('--baseline')
const browser=await launch()
try{
 const p=await browser.newPage({serviceWorkers:'block'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url()),file=url.pathname
  if(url.origin!==base||req.method()!=='GET'||file.startsWith('/api/')&&file!=='/api/account/session'){
   errors.push(file);return route.abort()
  }
  if(file==='/api/account/session')return route.fulfill({json:{}})
  if(baseline&&/^\/assets\/(engine|typography|font-match|results|display-type)\.mjs$/.test(file))
   return route.fulfill({body:execFileSync('git',['show','6c5981c:src/'+file.split('/').pop()]),contentType:'application/javascript'})
  return route.fulfill({path:'.release/web'+(file==='/'?'/index.html':file),...(file.endsWith('.mjs')?{contentType:'application/javascript'}:{})})
 })
 await p.goto(base)
 const rows=await p.evaluate(async()=>{
  const {prepareFonts}=await import('/assets/font-match.mjs')
  const {layout,suggest,typeset}=await import('/assets/typography.mjs')
  const {layouts}=await import('/assets/results.mjs')
  const {maskFor,restore}=await import('/assets/engine.mjs')
  await prepareFonts()
  const c=document.createElement('canvas'),W=c.width=820,H=c.height=320
  const g=c.getContext('2d',{willReadFrequently:true})
  const rows=[]
  for(const font of ['DM Sans','Georgia','Lora','Oswald','Lobster','Caveat','Pacifico','Arial','Special Elite','Great Vibes']){
   for(let i=0;i<7;i++){
    const [text,value]=[['MORNING','EVENING'],['Summer','Garden'],['Studio','Market'],['Park View','West End'],['Baker','Bakers'],['Sunset','Sunrise'],['Spring','Autumn']][i]
    const angle=[0,-5,9,-14,3,0,12][i],rad=angle*Math.PI/180
    const size=39+6*i,weight=['DM Sans','Arial'].includes(font)?'700':'400'
    const color=i%2?'#ffffff':'#151322'
    const image=g.createImageData(W,H)
    for(let p=0;p<W*H;p++){
     const x=p%W,y=Math.floor(p/W)
     const v=(i%2?49:212)+Math.round(13*Math.sin((x+y*.67)/28)+5*Math.sin(y*.14)+3*Math.cos(x*.52))
     image.data.set([v,v+4,v+9,255],4*p)
    }
    g.putImageData(image,0,0)
    g.save();g.translate(W/2,H/2);g.rotate(rad);g.textAlign='center'
    g.font=weight+' '+size+'px "'+font+'"';g.fillStyle=color;g.fillText(text,0,0);g.restore()
    const input=g.getImageData(0,0,W,H)
    let x=W,y=H,right=0,bottom=0
    for(let p=0;p<W*H;p++)if(Math.abs(input.data[p*4]-image.data[p*4])>40){
     const u=p%W,v=Math.floor(p/W)
     x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v)
    }
    const pad=4+(i%3)*3,bounds=[x-pad,y-pad,right-x+1+pad*2,bottom-y+1+pad*2]
    const b={x:bounds[0],y:bounds[1],w:bounds[2],h:bounds[3],bounds,text,value,angle,sourceAngle:angle,
      conf:95,dx:0,dy:0,size:100,color,font:'DM Sans',weight:'700',tracking:0,effect:'plain',solid:0,grow:1}
    suggest(b,input)
    const patch=maskFor(input,b)
    restore(input,patch)
    const variants=layouts([b],r=>layout(g,r))
    const sizes=variants.map(a=>a[0].renderSize)
    // Measure visible ink in baseline coordinates, including real descenders.
    g.clearRect(0,0,W,H)
    typeset(g,variants[0][0])
    const output=g.getImageData(0,0,W,H)
    let low=Infinity,high=-Infinity
    for(let j=0;j<W*H;j++)if(output.data[j*4+3]>100){
     const v=Math.floor(j/W)*Math.cos(rad)-j%W*Math.sin(rad)
     low=Math.min(low,v);high=Math.max(high,v)
    }
    g.font=weight+' '+size+'px "'+font+'"'
    const ref=g.measureText(value),height=ref.actualBoundingBoxAscent+ref.actualBoundingBoxDescent
    rows.push({font,found:b.font,fit:Math.abs(sizes[0]/size-1),visible:Math.abs((high-low+1)/height-1),
     overflow:sizes.some(v=>!Number.isFinite(v)||v<=0)||high<low})
   }
  }
  return rows
 })
 const hits=rows.filter(r=>r.found===r.font).length
 const heights=rows.filter(r=>r.visible<=.1).length
 console.log({baseline,total:rows.length,matching:hits,sizeWithin10:rows.filter(r=>r.fit<=.1).length,visibleWithin10:heights,
  medianVisibleError:rows.map(r=>r.visible).sort((a,b)=>a-b)[35].toFixed(3)})
 console.log(rows.filter(r=>r.visible>.18).map(r=>[r.font,r.found,r.visible.toFixed(2)]))
 assert.deepEqual(errors,[])
 assert.equal(rows.length,70)
 assert.ok(!rows.some(r=>r.overflow))
 if(!baseline){
  assert.ok(hits>=62,'Font matches fell below the calibration baseline')
  assert.ok(heights>=62,'Too many replacements changed the visible height')
 }
}finally{await browser.close()}
