import * as ort from '/models/ort.wasm.min.mjs'
import {maskFor} from './engine.mjs'
import {analyze,regions,displayArch,tubeLine} from './photo-lines.mjs'
import {assemble,binary} from './model-files.mjs'
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('/models/',location.href).href
const sessions=new Map(),letters={}
let registry,runtime
const info=message=>self.postMessage({message})
async function asset(name){
 const r=await fetch('/models/'+name)
 if(!r.ok)throw Error('Missing model file')
 return r
}
async function model(key){
 if(sessions.has(key))return sessions.get(key)
 registry??=await (await asset('index.json')).json()
 const {dictionary}=registry[key]
 const label=key==='lama'?'LaMa':'Photo OCR'
 info('Preparing '+label+'…')
 if(registry.runtime)runtime??=binary(registry.runtime.name,registry.runtime.sha).then(buf=>{ort.env.wasm.wasmBinary=buf})
 const [bytes,alphabet]=await Promise.all([
  assemble(registry[key],(at,size)=>info('Loading '+label+' · '+Math.round(at/1e6)+' / '+Math.ceil(size/1e6)+' MB…')),
  dictionary?asset(dictionary).then(r=>r.json()):null,runtime
 ])
 if(alphabet)letters[key]=alphabet
 if(key==='lama')info('Rebuilding the background on your device…')
 const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],enableCpuMemArena:key!=='lama',enableMemPattern:false})
 sessions.set(key,session)
 return session
}
const tensor=(data,dims)=>new ort.Tensor('float32',data,dims)
const clamp=(v,end)=>Math.min(Math.max(0,v),end-1)
function pixel({width:w,height:h,data},x,y,channel){
 x=clamp(x,w);y=clamp(y,h)
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
 const pos=4*(j*w+i)+channel,right=i<w-1?4:0,below=j<h-1?4*w:0
 return (1-b)*((1-a)*data[pos]+a*data[pos+right])+b*((1-a)*data[pos+below]+a*data[pos+below+right])
}
async function restore(image,changes){
 const {width:W,height:H}=image
 const mask=new Uint8Array(W*H)
 let l=W,r=0,t=H,b=0
 for(const change of changes){
  const {x,y,w,h,m}=maskFor(image,change)
  for(let i=0;i<m.length;i++)if(m[i]){
   const u=x+i%w,v=y+Math.floor(i/w)
   mask[v*W+u]=1;l=Math.min(l,u);r=Math.max(r,u+1);t=Math.min(t,v);b=Math.max(b,v+1)
  }
 }
 if(r<=l||b<=t)throw Error('Empty mask')
 const margin=Math.max(32,Math.floor(Math.max(r-l,b-t)/3))
 l=Math.max(l-margin,0);r=Math.min(r+margin,W);t=Math.max(t-margin,0);b=Math.min(b+margin,H)
 const w=r-l,h=b-t,s=512/Math.max(w,h),rw=Math.max(1,Math.round(w*s)),rh=Math.max(1,Math.round(h*s))
 const x0=(512-rw)>>1,y0=(512-rh)>>1,N=512*512
 const rgb=new Float32Array(3*N),raw=new Uint8Array(N),m=new Float32Array(N)
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(mask[y*W+x]){
  const left=x0+Math.floor((x-l)*rw/w),right=x0+Math.ceil((x-l+1)*rw/w)
  for(let j=y0+Math.floor((y-t)*rh/h);j<y0+Math.ceil((y-t+1)*rh/h);j++)raw.fill(1,j*512+left,j*512+right)
 }
 for(let i=0;i<N;i++){
  const x=clamp(i%512-x0,rw),y=clamp((i>>9)-y0,rh)
  const j=(y+y0)*512+x+x0
  for(let dy=-1;dy<=1;dy++)if(raw[j+512*dy-1]||raw[j+512*dy]||raw[j+512*dy+1])m[i]=1
  if(!m[i])for(let c=0;c<3;c++)rgb[i+c*N]=pixel(image,l+(x+.5)*w/rw-.5,t+(y+.5)*h/rh-.5,c)/255
 }
 const session=await model('lama')
 info('Repairing the masked area on your device…')
 const out=await session.run({image:tensor(rgb,[1,3,512,512]),mask:tensor(m,[1,1,512,512])})
 const result=out[session.outputNames[0]].data
 const patch={data:new Uint8ClampedArray(4*N),width:512,height:512}
 for(let i=0;i<N;i++)for(let c=0;c<3;c++)patch.data[4*i+c]=result[c*N+i]
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(mask[y*W+x]){
  for(let c=0;c<3;c++)image.data[(y*W+x)*4+c]=pixel(patch,x0+clamp((x-l+.5)*rw/w-.5,rw),y0+clamp((y-t+.5)*rh/h-.5,rh),c)
 }
 return image
}
self.onmessage=async({data:{image,changes,auto}})=>{
 try{
  if(changes){
   await restore(image,changes)
   self.postMessage({image},[image.data.buffer])
  }else self.postMessage({boxes:await detect(image,auto)})
 }catch(error){
  console.warn('Browser inference:',String(error.message).slice(0,220))
  self.postMessage({failed:true})
 }
}
// Rotate back to the reading axis and feed the recognizer BGR, as in readers.py.
async function line(image,rect,key){
 const session=await model(key),tall=rect.h>rect.w*1.55
 const angle=rect.angle+(tall?Math.PI/2:0),c=Math.cos(angle),s=Math.sin(angle)
 const w=tall?rect.h:rect.w,h=tall?rect.w:rect.h
 const width=Math.max(12,Math.min(896,Math.round(w/h*48)))
 const padded=Math.max(320,Math.ceil(width/8)*8),N=48*padded
 const data=new Float32Array(N*3)
 for(let j=0;j<48;j++)for(let i=0;i<width;i++){
  const u=((i+.5)/width-.5)*w,v=((j+.5)/48-.5)*h
  for(let k=0;k<3;k++)data[k*N+j*padded+i]=pixel(image,rect.cx+u*c-v*s,rect.cy+u*s+v*c,2-k)/127.5-1
 }
 const result=await session.run({[session.inputNames[0]]:tensor(data,[1,3,48,padded])})
 const {data:values,dims}=result[session.outputNames[0]]
 const classes=dims.at(-1),alphabet=letters[key],tokens=[]
 if(alphabet.length!==classes)throw Error('Incorrect alphabet')
 let prev=0,total=0
 for(let offset=0;offset<values.length;offset+=classes){
  let best=0
  for(let i=1;i<classes;i++)if(values[offset+i]>values[offset+best])best=i
  if(best&&best!==prev){tokens.push(alphabet[best]);total+=values[offset+best]}
  prev=best
 }
 let text=tokens.join('').trim().slice(0,300)
 if(key==='ara')text=(text.match(/[a-zA-Z0-9٠-٩۰-۹]+(?:[.,:/-][a-zA-Z0-9٠-٩۰-۹]+)*|.[\u064b-\u065f\u0670]*/gu)||[]).reverse().join('')
 return {text,confidence:total/Math.max(1,tokens.length),source:key}
}
async function readAuto(image,rect,box){
 const result=await line(image,rect,'multi')
 const conf=Math.round(result.confidence*100)
 return {...box,text:result.text,conf,readings:[{...result,confidence:conf}]}
}
async function read(image,rect,box){
 const [primary,multi]=await Promise.all([line(image,rect,'v4'),line(image,rect,'multi')])
 const readings=[primary,multi],confidence=Math.max(primary.confidence,multi.confidence)
 if(confidence<.85||!primary.text||confidence<.93&&multi.text!==primary.text){
  for(const [key,pattern] of [['kor',/[가-힣]/],['ara',/[ء-ي]/]]){
   const extra=await line(image,rect,key)
   if(pattern.test(extra.text)&&extra.confidence>=.56)readings.push(extra)
  }
 }
 if(multi.text!==primary.text&&confidence<.9&&box.w>box.h&&Math.abs(box.angle)<5)
  readings.push(await line(image,{...box,cx:box.x+box.w/2,cy:box.y+box.h/2,angle:0},'multi'))
 function rank({text,confidence,source}){
  if(!text||confidence<.5)return -1
  let bonus=source==='v4'?0:.045
  if((source==='ara'||source==='kor')&&confidence>=.82&&text.length>=2)bonus+=.055
  if(text.length===1&&Math.max(rect.h,rect.w)>Math.min(rect.h,rect.w)*2.6)bonus-=.28
  if(source==='multi'&&(/[ぁ-ヿ]/.test(text)||primary.text&&text.includes(primary.text)&&text.length>primary.text.length))bonus+=.11
  if(source==='multi'&&text!==primary.text&&text.normalize('NFKD').replace(/[^\x00-\x7f]/g,'')===primary.text)bonus+=.06
  return confidence+bonus
 }
 readings.sort((a,b)=>rank(b)-rank(a))
 const best=readings[0].text===primary.text&&primary.confidence>=.5?primary:readings[0]
 const alternatives=readings.filter((r,i)=>r.text&&r.confidence>=.5&&readings.findIndex(a=>a.text===r.text)===i)
 return {...box,text:best.confidence>=.5?best.text:'',conf:Math.round(best.confidence*100),readings:alternatives.map(r=>({...r,confidence:Math.round(r.confidence*100)}))}
}
async function detect(image,auto){
 const {width:W,height:H}=image,scale=Math.min(1696/Math.max(W,H),Math.max(1,736/Math.min(W,H)))
 const size=v=>Math.max(32,Math.round(v*scale/32)*32)
 const w=size(W),h=size(H),N=w*h,data=new Float32Array(N*3)
 const session=await model('det')
 info('Locating text in your photo…')
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let k=0;k<3;k++)
  data[k*N+j*w+i]=pixel(image,(i+.5)*W/w-.5,(j+.5)*H/h-.5,2-k)/127.5-1
 const result=await session.run({[session.inputNames[0]]:tensor(data,[1,3,h,w])})
 const candidates=regions(result[session.outputNames[0]].data,w,h,W,H)
 const boxes=[]
 let pixelBudget=8000000,runBudget=180000
 for(const rect of candidates.slice(0,48)){
  if(pixelBudget<0||runBudget<0)break
  const box=analyze(image,rect)
  box.detector=rect
  if(box.w<5||box.h<5||box.w*box.h<120)continue
  pixelBudget-=box.w*box.h;runBudget-=box.runs?.length||0
  info('Reading photo text · '+(boxes.length+1)+' / '+Math.min(48,candidates.length)+'…')
  // Auto uses a single multilingual reader. Explicit Photo OCR compares
  // additional readers and can download the full language bundle.
  const item=auto?await readAuto(image,rect,box):await read(image,rect,box)
  if(item.text||item.runs&&box.w*box.h>=350)boxes.push(item)
 }
 const lines=joinWords(boxes)
 for(const b of lines){
  displayArch(image,b)
  includeTail(image,b)
 }
 const tube=tubeLine(image,lines)
 if(tube)lines.unshift(tube)
 return lines
}

// A detached descender or punctuation can fall just below the detected
// baseline. Only add small connected colour matches near the last glyph.
function includeTail(image,b){
 if(!b.joined||b.effect!=='plain'||b.h<32||!b.runs||!/[a-z]$/.test(b.text))return
 const h=Math.min(image.height-b.y,b.h+Math.ceil(b.h*.26))
 const left=Math.max(0,b.w-Math.ceil(b.h*.44)),colour=parseInt(b.color.slice(1),16)
 const mask=new Uint8Array(h*b.w)
 for(let k=0;k<b.runs.length;k+=2)mask.fill(1,b.runs[k],b.runs[k+1])
 const points=[]
 let attached=false
 for(let y=b.h-2;y<h;y++)for(let x=left;x<b.w;x++){
  const i=((b.y+y)*image.width+b.x+x)*4,d=image.data
  if(Math.max(Math.abs(d[i]-(colour>>16)),Math.abs(d[i+1]-(colour>>8&255)),Math.abs(d[i+2]-(colour&255)))>56)continue
  if(y<b.h+3)attached=true
  points.push(y*b.w+x)
 }
 if(!attached||points.length<6||points.length>b.h*b.h*.055)return
 let last=b.h
 for(const p of points){
  const x=p%b.w,y=Math.floor(p/b.w)
  for(let j=y-3;j<=Math.min(h-1,y+3);j++){
   mask.fill(1,j*b.w+Math.max(0,x-3),j*b.w+Math.min(b.w,x+4))
   last=Math.max(last,j+1)
  }
 }
 const runs=[]
 let state=0
 for(let p=0;p<last*b.w;p++)if(mask[p]!==state){runs.push(p);state=1-state}
 if(state)runs.push(last*b.w)
 b.runs=runs;b.h=last
}

// Join closely spaced words on the same baseline. Keep the original per-word
// masks so joining a line never erases the background between its words.
function joinWords(boxes){
 const words=boxes.filter(b=>b.runs&&b.conf>=82&&b.w>b.h&&Math.abs(b.angle)<12&&/^[\p{Script=Latin}][\p{Script=Latin}\p{M}'.,-]+$/u.test(b.text)).sort((a,b)=>a.x-b.x)
 const paired=new Set(),lines=[]
 for(const left of words){
  if(paired.has(left))continue
  const right=words.find(b=>{
   if(paired.has(b)||b===left||b.x<=left.x||Math.abs(b.angle-left.angle)>8)return false
   const gap=b.x-left.x-left.w,minor=Math.min(left.h,b.h)
   return minor>.65*Math.max(left.h,b.h)&&gap>-(left.effect==='neon'?.27:.14)*minor&&gap<.6*minor&&
    Math.abs(b.y+b.h/2-left.y-left.h/2)<.32*minor&&left.effect===b.effect
  })
  if(!right)continue
  const x=left.x,y=Math.min(left.y,right.y),w=right.x+right.w-x,h=Math.max(left.y+left.h,right.y+right.h)-y
  if(w*h>1500000)continue
  const pixels=new Uint8Array(w*h)
  for(const word of [left,right])for(let i=0;i<word.runs.length;i+=2)
   for(let n=word.runs[i];n<word.runs[i+1];n++)pixels[(word.y-y+Math.floor(n/word.w))*w+word.x-x+n%word.w]=1
  const runs=[]
  let on=0
  for(let i=0;i<pixels.length;i++)if(pixels[i]!==on){on=1-on;runs.push(i)}
  if(on)runs.push(pixels.length)
  if(runs.length>18000)continue
  paired.add(left);paired.add(right)
  const text=left.text+' '+right.text
  const readings=[...left.readings.map(a=>({...a,text:a.text+' '+right.text})),...right.readings.map(b=>({...b,text:left.text+' '+b.text}))]
  lines.push({...left,x,y,w,h,runs,joined:true,inkWidth:w,inkHeight:Math.max(left.inkHeight,right.inkHeight),text,readings,
   angle:Math.round((left.angle+right.angle)/2),conf:Math.min(left.conf,right.conf)})
 }
 return [...lines,...boxes.filter(b=>!paired.has(b))]
}
