// Server-only adapter for a future, separately authorized cloud scan.
// No network client, credentials or public route are installed here.
export function createVisionOCR({enabled=false,annotate}={}){
 return async function scan({content,width,height,consent=false}={}){
  if(enabled!==true||consent!==true||typeof annotate!=='function')throw Error('Cloud OCR disabled')
  if(typeof content!=='string'||!content.length||!Number.isSafeInteger(width)||width<=0||
     !Number.isSafeInteger(height)||height<=0)throw Error('Invalid image')
  const result=await annotate({requests:[{image:{content},features:[{type:'TEXT_DETECTION'}]}]})
  const page=result?.responses?.[0]
  if(!page||page.error)throw Error('Cloud OCR failed')
  // The first annotation describes the entire page. Word vertices are
  // expressed in source pixels. Google omits coordinates equal to zero.
  const words=[]
  for(const entry of (page.textAnnotations||[]).slice(1)){
   const pts=entry.boundingPoly?.vertices
   if(!Array.isArray(pts)||pts.length!==4||!entry.description?.trim())continue
   const xs=pts.map(p=>p.x??0),ys=pts.map(p=>p.y??0)
   if(![...xs,...ys].every(Number.isInteger))continue
   const x=Math.max(0,Math.min(...xs)),y=Math.max(0,Math.min(...ys))
   const w=Math.min(width,Math.max(...xs))-x,h=Math.min(height,Math.max(...ys))-y
   if(w<=0||h<=0)continue
   const angle=Math.round(Math.atan2(ys[1]-ys[0],xs[1]-xs[0])*180/Math.PI)
   words.push({x,y,w,h,angle,text:entry.description.trim()})
  }
  return words
 }
}
