// Only the default scan may opt into the on-device photo models. Sample a
// sparse grid so a missed heading is detectable even with confident captions.
export function needsPhoto({width,height,data},boxes,saveData=false){
 if(saveData||width*height<40000)return false
 const step=Math.max(2,Math.floor(Math.max(width,height)/150))
 let edges=0,total=0
 for(let y=step;y<height;y+=step)for(let x=step;x<width;x+=step){
  total++
  const i=4*(y*width+x)
  if(data[i+3]<128)continue
  const contrast=j=>Math.max(...[0,1,2].map(k=>Math.abs(data[i+k]-data[j+k])))
  if(contrast(i-4*step)>65||contrast(i-4*step*width)>65)edges++
 }
 if(edges<12)return false
 return !boxes.length||boxes.some(b=>b.conf<72||b.fragments||b.effect==='arch')||
  edges/total>.085&&boxes.length<=12
}

const area=b=>b.w*b.h
// Two overlapping detections can own the same few letters. Require both
// a partial word at a space and matching geometry before removing that overlap.
function continuation(a,b){
 const left=a.text.trim(),right=b.text.trim()
 const last=left.split(/\s+/u).at(-1),first=right.split(/\s+/u)[0]
 const n=Math.min(last.length,first.length)
 if(!n||n>last.length*.8&&n>first.length*.8)return
 const prefix=last.length<first.length
 const shared=prefix?last:first
 if(!/^\p{L}[\p{L}\p{M}]*$/u.test(shared)||!left.endsWith(shared)||!right.startsWith(shared))return
 if(prefix?left===last:right===first)return
 const h=Math.min(a.h,b.h),overlap=a.x+a.w-b.x
 const angle=((a.angle||0)+(b.angle||0))/2
 if(overlap<h*.06||overlap>Math.min(a.w,b.w)*.68||b.x+b.w<=a.x+a.w||
    Math.max(a.h,b.h)>1.85*h||Math.abs(angle)>20||Math.abs((a.angle||0)-(b.angle||0))>10)return
 const dx=b.x+b.w/2-a.x-a.w/2,dy=b.y+b.h/2-a.y-a.h/2
 if(Math.abs(dy-dx*Math.tan(angle*Math.PI/180))>.35*h)return
 const expected=n*(a.w/left.length+b.w/right.length)/2
 if(overlap<expected*.32||overlap>expected*1.8+.12*h)return
 return left+right.slice(n)
}

// Rebase each mask on the wider selection. A run can cross several rows
// of the old box, so split it at each old row boundary before merging.
function mergedRuns(a,b,x,y,w,h){
 const mask=new Uint8Array(w*h)
 for(const part of [a,b])for(let i=0;i<part.runs.length;i+=2){
  let start=part.runs[i],end=part.runs[i+1]
  while(start<end){
   const col=start%part.w,len=Math.min(end-start,part.w-col)
   const offset=(part.y-y+Math.floor(start/part.w))*w+part.x-x+col
   mask.fill(1,offset,offset+len)
   start+=len
  }
 }
 const runs=[]
 let ink=0
 for(let i=0;i<mask.length;i++)if(mask[i]!==ink){ink=mask[i];runs.push(i)}
 if(ink)runs.push(mask.length)
 return runs
}

export function joinFragments(boxes){
 const rows=boxes.filter(b=>b.text?.trim()&&(b.conf==null||b.conf>=75)&&b.w>0&&b.h>0).sort((a,b)=>a.x-b.x)
 const removed=new Set(),merged=new Map()
 for(let i=0;i<rows.length;i++){
  const first=rows[i]
  if(removed.has(first))continue
  let a=first
  for(const b of rows.slice(i+1)){
   if(b.x>=a.x+a.w)break
   if(removed.has(b)||b.x<=a.x||!!b.runs!==!!a.runs||a.effect!==b.effect)continue
   const text=continuation(a,b)
   if(!text)continue
   const x=a.x,y=Math.min(a.y,b.y),w=b.x+b.w-x,h=Math.max(a.y+a.h,b.y+b.h)-y
   if(w*h>1500000||text.length>300)continue
   const runs=a.runs?mergedRuns(a,b,x,y,w,h):undefined
   if(runs?.length>18000)continue
   const angle=Math.round(((a.angle||0)+(b.angle||0))/2)
   const conf=a.conf==null||b.conf==null?null:Math.min(a.conf,b.conf)
   a={...a,x,y,w,h,text,angle,conf,runs,joined:true,readings:[],
    inkWidth:w,inkHeight:Math.max(a.inkHeight||a.h,b.inkHeight||b.h)}
   removed.add(b);merged.set(first,a)
  }
 }
 return removed.size?boxes.filter(b=>!removed.has(b)).map(b=>merged.get(b)||b):boxes
}

function overlaps(a,b){
 const span=(x,w,y,h)=>Math.max(0,Math.min(x+w,y+h)-Math.max(x,y))
 const intersection=span(a.x,a.w,b.x,b.w)*span(a.y,a.h,b.y,b.h)
 return intersection>.48*Math.min(area(a),area(b))
}
export function combineScans(quick,photo){
 const strong=joinFragments(photo).filter(b=>b.text?.trim()&&b.conf>=75)
 if(!strong.length)return quick
 const picked=[]
 for(const line of strong.sort((a,b)=>b.conf-a.conf)){
  if(picked.some(b=>overlaps(line,b)))continue
  // A complete quick line can be preferable to a short photo fragment.
  if(quick.some(b=>b.conf>=80&&overlaps(line,b)&&b.w>line.w*1.8&&b.text.length>line.text.length*1.6))continue
  picked.push({...line,text:line.text.replace(/(\d%)(?=[A-Z]{2})/g,'$1 ').replace(/ \/([A-Z])/g,' / $1')})
 }
 if(!picked.length)return quick
 const extra=quick.filter(b=>!picked.some(p=>overlaps(p,b)))
 return [...picked,...extra].sort((a,b)=>area(b)-area(a))
}
