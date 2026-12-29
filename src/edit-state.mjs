// This key is scoped to one image. Preserve region order for sequential Quick fills.
export function repairKey(method,changes){
 return JSON.stringify([method,changes.map(({x,y,w,h,solid,grow,brush,runs,bounds})=>
  [x,y,w,h,solid,grow,brush,solid===2?[bounds,runs]:null])])
}
export function uncertain(items){
 return items.flatMap((b,index)=>b.value.trim()&&b.conf!==undefined&&
  (b.conf<80||!b.text.trim())?[index]:[])
}
export function overlapping(items){
 const selected=items.flatMap((b,i)=>b.value.trim()?[i]:[])
 return selected.filter(i=>selected.some(j=>{
  const a=items[i],b=items[j]
  return i!==j&&a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
 }))
}
export function resizeBox(b,corner,dx,dy,width,height){
 const x=corner.includes('w')?Math.max(0,Math.min(b.x+b.w-5,b.x+dx)):b.x
 const y=corner.includes('n')?Math.max(0,Math.min(b.y+b.h-5,b.y+dy)):b.y
 const right=corner.includes('e')?Math.min(width,Math.max(x+5,b.x+b.w+dx)):b.x+b.w
 const bottom=corner.includes('s')?Math.min(height,Math.max(y+5,b.y+b.h+dy)):b.y+b.h
 return {x,y,w:right-x,h:bottom-y}
}
