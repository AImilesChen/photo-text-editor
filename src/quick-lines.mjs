import {analyze,displayArch} from './photo-lines.mjs'

// A display word may be split at the shoulders of an arch. Require close
// spacing, aligned tops and similar letter widths. Never join separate labels
// across a price column or apply a Latin case change to other scripts.
function follows(a,b){
 const h=Math.min(a.h,b.h),gap=b.x-a.x-a.w
 const aw=a.w/a.text.length,bw=b.w/b.text.length
 return h>=24&&h>=Math.max(a.h,b.h)*.6&&Math.abs(a.y-b.y)<=.2*h&&
  gap>=-.08*h&&gap<=Math.min(.14*h,.23*Math.min(aw,bw))&&
  Math.min(aw,bw)>.52*Math.max(aw,bw)
}
function candidateGroup(parts,image,budget){
 const x=parts[0].x,y=Math.min(...parts.map(b=>b.y))
 const w=parts.at(-1).x+parts.at(-1).w-x,h=Math.max(...parts.map(b=>b.y+b.h))-y
 if(w<2*h||w*h>budget.left)return
 const text=parts.map(b=>b.text).join('')
 const capitals=text.replace(/[^A-Z]/g,'').length
 if(capitals<5||capitals<text.length*.8||!parts.some(b=>b.conf>=70))return
 budget.left-=w*h
 const rect={x,y,w,h}
 const mask=analyze(image,{cx:x+w/2,cy:y+h/2,w,h,angle:0})
 const box={...rect,text,conf:Math.min(...parts.map(b=>b.conf)),joined:true}
 if(mask.runs&&Math.abs(mask.x-x)<h*.2&&Math.abs(mask.y-y)<h*.2&&
    Math.abs(mask.w-w)<h*.25&&Math.abs(mask.h-h)<h*.25){
  const title={...mask,text:text.toUpperCase(),conf:box.conf,joined:true}
  displayArch(image,title)
  if(title.effect==='arch')return title
 }
 // On a flat baseline keep the OCR casing and require stronger evidence.
 if(parts.length>=3&&capitals===text.length&&box.conf>=50)return box
}

export function quickLines(boxes,image){
 const letters=boxes.filter(b=>b.conf>=35&&b.h>=24&&/^[a-zA-Z]{1,40}$/.test(b.text))
  .slice(0,160).sort((a,b)=>a.x-b.x)
 const groups=[],used=new Set(),budget={left:1500000}
 for(const first of letters){
  if(used.has(first))continue
  const parts=[first]
  for(const b of letters){
   if(!used.has(b)&&b.x>parts.at(-1).x&&follows(parts.at(-1),b))parts.push(b)
  }
  if(parts.length<2)continue
  const title=candidateGroup(parts,image,budget)
  if(title){
   groups.push(title)
   for(const b of parts)used.add(b)
  }
 }
 // A large heading may be split across a gap even when the middle contains
 // lettering. Keep price columns and ordinary separate labels independent.
 const headings=boxes.filter(b=>!used.has(b)&&b.conf>=35&&b.h>=Math.max(24,image.height*.075)&&
  b.w>=image.width*.18&&/^[A-Z]{3,}[.,!?]?$/.test(b.text)).slice(0,160).sort((a,b)=>a.x-b.x)
 for(const a of headings){
  if(used.has(a))continue
  const b=headings.find(b=>{
   const gap=b.x-a.x-a.w,h=Math.min(a.h,b.h)
   return !used.has(b)&&gap>0&&gap<1.8*h&&Math.abs(a.y-b.y)<h*.2&&
    h>Math.max(a.h,b.h)*.7&&b.x+b.w-a.x>image.width*.68&&
    !boxes.some(t=>t.x>a.x+a.w&&t.x+t.w<b.x&&Math.abs(t.y-a.y)<h*.3)
  })
  if(!b)continue
  const y=Math.min(a.y,b.y)
  groups.push({x:a.x,y,w:b.x+b.w-a.x,h:Math.max(a.y+a.h,b.y+b.h)-y,
   text:a.text+' '+b.text,conf:Math.min(a.conf,b.conf,75),joined:true,fragments:[a.text,b.text].map(s=>s.replace(/[^A-Z]/g,''))})
  used.add(a);used.add(b)
 }
 // Curved subtitles can be read as a centre word and two short, raised
 // fragments. Require paired shoulders below a prominent arched heading.
 const arch=groups.find(g=>g.effect==='arch'&&g.w>image.width*.6)
 if(arch){
  for(const b of boxes){
   if(used.has(b)||b.y<arch.y+arch.h||b.conf<50||b.h>arch.h*.4||
      Math.abs(b.x+b.w/2-arch.x-arch.w/2)>b.h||!/[A-Z]{3}/.test(b.text))continue
   const sides=boxes.filter(t=>!used.has(t)&&/[A-Za-z]/.test(t.text)&&
    t.w>=b.h&&t.w<=2.4*b.h&&t.h>b.h*.7&&t.h<b.h*1.6&&
    t.y>b.y-b.h&&t.y<b.y-.25*b.h)
   const l=sides.find(t=>t.x+t.w<=b.x&&b.x-t.x-t.w<=b.h)
   const r=sides.find(t=>t.x>=b.x+b.w&&t.x-b.x-b.w<=b.h)
   if(!l||!r||Math.abs(l.y-r.y)>b.h*.25||Math.abs(l.x+r.x+r.w-2*b.x-b.w)>b.h)continue
   const y=Math.min(l.y,r.y)
   groups.push({...b,x:l.x,y,w:r.x+r.w-l.x,h:b.y+b.h-y,conf:Math.min(b.conf,65),joined:true})
   for(const part of [l,b,r])used.add(part)
  }
 }
 const primary=[],uncertain=[]
 for(const b of boxes){
  if(used.has(b))continue
  const count=b.text.match(/[\p{L}\p{N}]/gu)?.length||0
  const useful=count>0&&(count>=3||b.conf>=80||/^\p{N}+$/u.test(b.text)||/[^\x00-\x7F]/.test(b.text)&&/\p{L}/u.test(b.text))&&
   b.conf>=45&&count>=b.text.replace(/\s/g,'').length*.55
  // Short Latin guesses on ornaments frequently get high OCR scores.
  // Keep them available in scan results when a much wider title is present.
  const noisy=count<=3&&/^[\x20-\x7e]+$/.test(b.text)&&/[A-Za-z]/.test(b.text)&&
   b.w<2*b.h&&b.w<image.width*.18&&
   (groups.length||boxes.some(t=>t.w>=image.width*.55&&t.h>=image.height*.07&&t.conf>=40))
  if(useful&&!noisy){
   // Ignore an isolated quote touching a low-confidence display title.
   const title=b.conf<65&&b.w>image.width*.6&&/^"[A-Z]{3,}( [A-Z]+)*$/.test(b.text)
   primary.push(title?{...b,text:b.text.slice(1)}:b)
  }
  else uncertain.push(b)
 }
 return {visible:[...groups,...primary],uncertain}
}

// A sparse OCR pass can miss a word in a large light-on-dark sign. Locate
// continuous bands of ink independently, then verify their text in the browser.
const isLightInk=(r,g,b)=>g>=100&&b>=95&&r>=g-60&&b>=r-5&&Math.abs(g-b)<32
function signBands(image){
 const {width:w,height:h,data}=image
 if(w*h>4000000||w<150||h<100)return []
 let dark=0,total=0
 for(let i=1;i<data.length;i+=4*43){total++;if(data[i]<95)dark++}
 if(dark<total*.66)return []
 const ink=new Uint8Array(w*h),rows=[]
 for(let y=0;y<h;y++){
  let n=0
  for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4,r=data[i],g=data[i+1],b=data[i+2]
   if(isLightInk(r,g,b)&&data[i+3]>180){ink[k]=1;n++}
  }
  if(n<w*.014)continue
  if(!rows.length||y-rows.at(-1).end>Math.ceil(h*.002))rows.push({y,end:y})
  rows.at(-1).end=y
 }
 const bands=[]
 for(const row of rows){
  const height=row.end-row.y+1
  if(height<6||height>h*.34)continue
  let last=-w,start,n=0,clusters=[]
  for(let x=0;x<w;x++){
   let count=0
   for(let y=row.y;y<=row.end;y++)count+=ink[y*w+x]
   if(count<height*.05)continue
   if(x-last>height*(height<h*.035?1.6:.83)){
    start=x;n=0;clusters.push({})
   }
   n+=count;last=x
   Object.assign(clusters.at(-1),{x:start,y:row.y,w:last-start+1,h:height,n})
  }
  for(const c of clusters){
   if(c.w<Math.max(3.3*c.h,w*.11)||c.n<c.w*c.h*.09||c.n>c.w*c.h*.68)continue
   const px=Math.ceil(c.h*.09),py=Math.ceil(c.h*(c.h<h*.035?.36:.09))
   const x=Math.max(0,c.x-px),y=Math.max(0,c.y-py)
   bands.push({x,y,w:Math.min(w,c.x+c.w+px)-x,h:Math.min(h,c.y+c.h+py)-y})
  }
 }
 return bands.sort((a,b)=>b.w*b.h-a.w*a.h)
}

export function signCandidates(image,scan){
 const bands=signBands(image),big=bands[0]
 if(!big||big.w<image.width*.6||big.h<image.height*.065)return []
 const overlap=(b,t)=>Math.max(0,Math.min(b.x+b.w,t.x+t.w)-Math.max(b.x,t.x))*
  Math.max(0,Math.min(b.y+b.h,t.y+t.h)-Math.max(b.y,t.y))/Math.min(b.w*b.h,t.w*t.h)
 const near=t=>overlap(big,t)>.55&&t.w>=big.w*.18&&/[a-z]{3}/i.test(t.text)
 if(![...scan.visible,...scan.uncertain].some(near))return []
 const result=[]
 for(const b of bands){
  const title=b===big
  if(!title&&(b.w<3*b.h||b.h>big.h*.68||Math.abs(b.x+b.w/2-big.x-big.w/2)>big.w*.16||
   Math.abs(b.y-big.y)>big.h*2.8))continue
  const matches=scan.visible.filter(t=>(title||t.h<=2*b.h)&&overlap(b,t)>.54)
  if(title&&matches.some(t=>t.effect==='arch'))continue
  if(title&&matches.some(t=>!t.fragments&&t.w>=b.w*.94&&t.h<1.4*b.h&&t.conf>=80))continue
  if(!title&&matches.some(t=>t.conf>=80))continue
  result.push({box:b,title,matches})
  if(result.length===3)break
 }
 return result
}

// Flatten the baseline of a curved caption for recognition only. The original
// pixels and the editable rectangle always remain in image coordinates.
export function signStrip(image,box,curved){
 const {x,y,w,h}=box
 const data=new Uint8ClampedArray(w*h*4).fill(255)
 const centre=new Float32Array(w),valid=new Uint8Array(w)
 for(let i=0;i<w;i++){
  let top=h,bottom=-1
  for(let j=0;j<h;j++){
   const k=4*((y+j)*image.width+x+i),r=image.data[k],g=image.data[k+1],b=image.data[k+2]
   if(isLightInk(r,g,b)){
    top=Math.min(top,j);bottom=j
   }
  }
  if(bottom>=top){centre[i]=(top+bottom)/2;valid[i]=1}
 }
 for(let i=0;i<w;i++){
  let count=0,sum=0
  if(curved){
   const radius=Math.ceil(h*.32)
   for(let t=Math.max(0,i-radius);t<Math.min(w,i+radius+1);t++)if(valid[t]){sum+=centre[t];count++}
  }
  const delta=count?Math.round(sum/count-h/2):0
  for(let j=0;j<h;j++){
   if(j+delta<0||j+delta>=h)continue
   const k=4*((y+j+delta)*image.width+x+i),r=image.data[k],g=image.data[k+1],b=image.data[k+2]
   if(isLightInk(r,g,b))data.fill(0,4*(j*w+i),4*(j*w+i)+3)
  }
 }
 return data
}
