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
function overlaps(a,b){
 const span=(x,w,y,h)=>Math.max(0,Math.min(x+w,y+h)-Math.max(x,y))
 const intersection=span(a.x,a.w,b.x,b.w)*span(a.y,a.h,b.y,b.h)
 return intersection>.48*Math.min(area(a),area(b))
}
export function combineScans(quick,photo){
 const strong=photo.filter(b=>b.text?.trim()&&b.conf>=75)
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
