// This key is scoped to one image. Preserve region order for sequential Quick fills.
export function repairKey(method,changes){
 return JSON.stringify([method,changes.map(({x,y,w,h,solid,grow,brush,runs,bounds,rowClip,display,sourceColor,sourceAngle,effect,texture,surface,inkHeight,inkWidth,caption,tube})=>
  [x,y,w,h,solid,grow,brush,rowClip&&[rowClip,bounds],solid===2?[bounds,runs,sourceColor,sourceAngle,effect,texture,surface,inkHeight,inkWidth,!!caption,!!tube]:null,display&&[display,bounds]])])
}
export const changed=b=>b.erase===true||!!b.value.trim()
export function uncertain(items){
 return items.flatMap((b,index)=>changed(b)&&b.conf!==undefined&&
  (b.conf<80||!b.text.trim())?[index]:[])
}
// Recommendations never switch engines or trigger a download.
export function checkArea(b){
 if(b.tube||b.conf!==undefined&&(!b.text.trim()||b.conf<80))
  return 'Check the full word and its edges. Drag the corners if any letters are missing.'
 if(b.surface==='panel'||b.effect==='arch')
  return 'Check the background around shadows and ornaments. Use the mask brush to protect nearby details.'
 if(b.effect==='neon')
  return 'Check the glow around the old letters. Expand the mask if a halo remains.'
 if(b.runs&&b.texture>74)
  return 'Check the surface pattern in Background view. Try detailed repair if the pattern breaks.'
 return ''
}

export function reviewRepair(items,original,result,method){
 for(const b of items){
  if(!b.runs||b.solid!==2||!b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i]))continue
  let before=0,after=0
  const colour=parseInt((b.sourceColor||b.color).slice(1),16),rgb=[colour>>16,colour>>8&255,colour&255]
  const step=Math.max(1,Math.floor(b.w*b.h/16000))
  for(let j=0;j<b.runs.length;j+=2)for(let k=b.runs[j];k<b.runs[j+1];k+=step){
   const i=((b.y+Math.floor(k/b.w))*original.width+b.x+k%b.w)*4
   const a=original.data,d=result.data
   if(Math.max(Math.abs(a[i]-rgb[0]),Math.abs(a[i+1]-rgb[1]),Math.abs(a[i+2]-rgb[2]))>32)continue
   before++
   if(Math.abs(a[i]-d[i])+Math.abs(a[i+1]-d[i+1])+Math.abs(a[i+2]-d[i+2])<56)after++
  }
  if(before>=18&&after>before*.18)return 'Possible leftover strokes. Check Background and expand the mask if needed.'
 }
 const hints=items.map(checkArea).filter(Boolean)
 return hints.find(s=>method==='fast'||!s.includes('detailed repair'))||''
}
export function overlapping(items){
 const selected=items.flatMap((b,i)=>changed(b)?[i]:[])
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
