// Only an explicit confirmation for this image may enter this function.
export async function scanWithGoogle(source,signal){
 const scale=Math.min(1,2048/Math.max(source.width,source.height))
 const proxy=document.createElement('canvas')
 proxy.width=Math.max(1,Math.round(source.width*scale))
 proxy.height=Math.max(1,Math.round(source.height*scale))
 const ctx=proxy.getContext('2d')
 ctx.fillStyle='white'
 ctx.fillRect(0,0,proxy.width,proxy.height)
 ctx.drawImage(source,0,0,proxy.width,proxy.height)
 const body=await new Promise(resolve=>proxy.toBlob(resolve,'image/jpeg',.92))
 if(!body||body.type!=='image/jpeg'||body.size>4194304)return {status:413}
 signal.throwIfAborted()
 const res=await fetch('/api/vision',{method:'POST',signal,credentials:'same-origin',cache:'no-store',redirect:'error',
  headers:{'X-PTE-Consent':'google-vision-v1','X-PTE-Request':crypto.randomUUID()},body})
 if(!res.ok)return {status:res.status}
 const {words,width,height}=await res.json()
 if(width!==proxy.width||height!==proxy.height)throw Error('Invalid dimensions')
 const sx=source.width/width,sy=source.height/height
 const lines=[]
 for(const word of words){
  const a=lines.at(-1)
  if(a&&isAdjacent(a,word)){
   const x=Math.min(a.x,word.x),y=Math.min(a.y,word.y)
   a.w=Math.max(a.x+a.w,word.x+word.w)-x
   a.h=Math.max(a.y+a.h,word.y+word.h)-y
   a.x=x;a.y=y
   const space=/^[.,%!?;:)\]]/u.test(word.text)||/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]$/u.test(a.text)?'':' '
   a.text+=space+word.text
  }else lines.push({...word})
 }
 return {status:200,boxes:lines.slice(0,96).map(b=>{
  const x=Math.floor(b.x*sx),y=Math.floor(b.y*sy)
  return {...b,x,y,w:Math.min(source.width,Math.ceil((b.x+b.w)*sx))-x,
   h:Math.min(source.height,Math.ceil((b.y+b.h)*sy))-y,conf:null}
 })}
}
function isAdjacent(a,b){
 const h=Math.min(a.h,b.h),gap=b.x-(a.x+a.w)
 return Math.abs(a.angle)<12&&Math.abs(a.angle-b.angle)<8&&Math.max(a.h,b.h)<1.8*h&&
  gap>-.15*h&&gap<.72*h&&Math.abs(a.y+a.h/2-b.y-b.h/2)<.5*h
}
