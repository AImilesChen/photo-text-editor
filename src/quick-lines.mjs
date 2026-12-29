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
 const primary=[],uncertain=[]
 for(const b of boxes){
  if(used.has(b))continue
  const count=b.text.match(/[\p{L}\p{N}]/gu)?.length||0
  const useful=count>0&&(count>=3||b.conf>=80||/^\p{N}+$/u.test(b.text)||/[^\x00-\x7F]/.test(b.text)&&/\p{L}/u.test(b.text))&&
   b.conf>=45&&count>=b.text.replace(/\s/g,'').length*.55
  if(useful)primary.push(b)
  else uncertain.push(b)
 }
 return {visible:[...groups,...primary],uncertain}
}
