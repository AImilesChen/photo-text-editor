const scripts={
 jpn:/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u,
 chi_sim:/\p{Script=Han}/u,chi_tra:/\p{Script=Han}/u,kor:/\p{Script=Hangul}/u,ara:/\p{Script=Arabic}/u
}
const cjk=lang=>['jpn','chi_tra','chi_sim'].includes(lang)
export function rankReadings(rows,lang){
 const script=scripts[lang]||/\p{Script=Latin}/u
 const byText=new Map()
 for(const row of rows){
  let text=row.text.normalize('NFC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim().replace(/\s+/gu,cjk(lang)?'':' ').slice(0,300)
  const letters=Array.from(text).filter(c=>/\p{L}/u.test(c))
  const matching=letters.filter(c=>script.test(c)).length
  if(!text || (!matching&&!/^[\d\s.,%$-]+$/.test(text)) || matching<letters.length*.55)continue
  const conf=Math.max(0,Math.min(100,Number(row.confidence)||0))
  const prior=byText.get(text)
  const count=(prior?.count||0)+1
  const best=Math.max(conf,prior?.confidence||0)
  const score=best+Math.min(count-1,2)*11-(letters.length-matching)*9-((text.match(/[|~^_<>]/g)||[]).length*12)
  byText.set(text,{text,confidence:best,score,count})
 }
 return [...byText.values()].sort((a,b)=>b.score-a.score).slice(0,3)
}
function paper(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
 return ctx
}
function normalize(c){
 const {width:w,height:h}=c
 const img=c.getContext('2d').getImageData(0,0,w,h),buf=img.data
 const hist=new Uint32Array(256)
 for(let i=0;i<buf.length;i+=4){
  const v=Math.round(.299*buf[i]+.587*buf[i+1]+.114*buf[i+2])
  hist[v]++;buf[i]=v
 }
 function level(q){
  let n=0
  for(let i=0;i<256;i++)if((n+=hist[i])>=w*h*q)return i
  return 255
 }
 const low=level(.04),high=level(.96)
 const ctx=paper(w,h)
 for(let i=0;i<buf.length;i+=4)buf[i]=buf[i+1]=buf[i+2]=(buf[i]-low)*255/Math.max(high-low,24)
 ctx.putImageData(img,0,0)
 return ctx.canvas
}
function unpackVertical(source){
 const w=source.width,h=source.height
 const {data}=source.getContext('2d').getImageData(0,0,w,h)
 const ink=new Uint32Array(h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4]<130)ink[y]++
 const count=Math.min(18,Math.max(2,Math.round(h/w)))
 const size=Math.min(128,Math.floor(1800/count))
 const ctx=paper(size*count+32,size+32)
 let start=0
 for(let j=1;j<=count;j++){
  let cut=h
  if(j!==count){
   const ideal=j*h/count,range=h/count*.32
   let best=Infinity
   for(let y=Math.round(ideal-range);y<=ideal+range;y++){
    const loss=ink[y]+Math.abs(y-ideal)*.09
    if(loss<best){best=loss;cut=y}
   }
  }
  ctx.drawImage(source,0,start,w,cut-start,16+size*(j-1),16,size,size)
  start=cut
 }
 return ctx.canvas
}
export function readingPasses(canvas,b,lang){
 const vertical=b.h>1.55*b.w && cjk(lang)
 const scale=Math.min(5,1800/b.w,1500/b.h,Math.max(1,100/Math.min(b.w,b.h)))
 const W=Math.max(8,Math.round(b.w*scale)),H=Math.max(8,Math.round(b.h*scale))
 const tone=parseInt(b.color.slice(1),16)
 const light=(tone>>16)*.3+((tone>>8)&255)*.59+(tone&255)*.11>128
 const raw=paper(W,H)
 raw.save();raw.translate(W/2,H/2);raw.rotate(-b.angle*Math.PI/180)
 raw.filter=(light?'invert(1) ':'')+'grayscale(1)'
 raw.drawImage(canvas,b.x,b.y,b.w,b.h,-W/2,-H/2,W,H)
 raw.restore()
 const gray=normalize(raw.canvas)
 function border(c,filter){
  const p=paper(W+32,H+32);p.filter=filter;p.drawImage(c,16,16);return p.canvas
 }
 const passes=[
  [border(raw.canvas,'contrast(1.6)'),vertical?'6':'7'],
  [border(gray,'none'),vertical?'6':'7'],
  [border(gray,'contrast(3)'),vertical?'6':'13']
 ]
 if(vertical)passes.unshift([unpackVertical(gray),'7'])
 if(b.script||b.loose)passes.push([border(gray,'blur(0.8px) contrast(2.5)'),'8'])
 return passes
}
