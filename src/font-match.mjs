const extra=['Great Vibes','Pacifico','Lobster','Caveat','Bebas Neue','Oswald','Lora','Special Elite','Amiri']
let ready
export function prepareFonts(){
 return ready??=Promise.allSettled(extra.map(n=>document.fonts.load('400 40px "'+n+'"',n==='Amiri'?'سلام':'AaÉİ')))
}
const W=192,H=56
function profile(values){
 const rows=new Float32Array(H),cols=new Float32Array(W)
 let mass=0
 for(let i=0;i<values.length;i++)if(values[i]){
  mass++;rows[Math.floor(i/W)]++;cols[i%W]++
 }
 return {values,rows,cols,mass}
}
function cosine(a,b){
 let aa=0,bb=0,ab=0
 for(let i=0;i<a.length;i++){
  const x=a[i]+(a[i-1]||0)+(a[i+1]||0)
  const y=b[i]+(b[i-1]||0)+(b[i+1]||0)
  ab+=x*y;aa+=x*x;bb+=y*y
 }
 return ab/Math.sqrt(aa*bb||1)
}
function reference(b,image){
 const pixels=new Float32Array(W*H),samples=new Float32Array(W*H)
 const radians=b.angle*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians)
 const rgb=parseInt(b.color.slice(1),16),red=rgb>>16,green=(rgb>>8)&255,blue=rgb&255
 const dx=b.inkWidth||b.w,dy=b.inkHeight||b.h
 // Flat artwork can lack a stroke mask. Sample the entire ink box at the
 // target resolution so narrow letters do not leave empty rows in the profile.
 if(!b.runs&&!b.angle){
  const map=new Uint8Array(W*H)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=4*((b.y+Math.floor((y+.5)*dy/H))*image.width+b.x+Math.floor((x+.5)*dx/W))
   const d=Math.max(Math.abs(image.data[i]-red),Math.abs(image.data[i+1]-green),Math.abs(image.data[i+2]-blue))
   map[y*W+x]=+(d<70)
  }
  return profile(map)
 }
 const step=Math.max(1,Math.floor(b.w*b.h/260000))
 const put=k=>{
  const col=k%b.w,row=Math.floor(k/b.w)
  const x=col-b.w/2,y=row-b.h/2
  const u=Math.floor(W*(.5+(c*x+s*y)/dx)),v=Math.floor(H*(.5+(c*y-s*x)/dy))
  if(u<0||u>=W||v<0||v>=H)return
  const j=v*W+u,i=((row+b.y)*image.width+b.x+col)*4
  const d=Math.max(Math.abs(image.data[i]-red),Math.abs(image.data[i+1]-green),Math.abs(image.data[i+2]-blue))
  pixels[j]+=d<46?1:0
  samples[j]++
 }
 if(b.runs&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])){
  for(let q=0;q<b.runs.length;q+=2)for(let k=b.runs[q];k<b.runs[q+1];k+=step)put(k)
 }else for(let k=0;k<b.w*b.h;k+=step)put(k)
 const map=new Uint8Array(W*H)
 for(let j=0;j<map.length;j++)if(pixels[j]>.34*samples[j])map[j]=1
 // Project each source pixel onto its full footprint for small lettering.
 if(dx<W||dy<H){
  const original=map.slice(),rx=Math.min(6,Math.floor(W/dx*.5)),ry=Math.min(6,Math.floor(H/dy*.5))
  for(let i=0;i<map.length;i++)if(original[i]){
   for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++)map[i+x+y*W]=1
  }
 }
 return profile(map)
}
function rank(ctx,b,target,font,weight,tracking){
 ctx.resetTransform();ctx.clearRect(0,0,W,H)
 ctx.font=weight+' 80px "'+font+'"'
 ctx.letterSpacing=tracking*.8+'px'
 const m=ctx.measureText(b.text)
 const w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
 if(!(w>0&&h>0))return {font,weight,tracking,score:-100}
 ctx.scale(W/w,H/h);ctx.fillText(b.text,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
 const data=ctx.getImageData(0,0,W,H).data,map=new Uint8Array(W*H)
 for(let j=0;j<map.length;j++)map[j]=+(data[j*4+3]>85)
 const a=profile(map)
 const density=b.density??target.mass/map.length
 const shape=(b.inkWidth||b.w)/(b.inkHeight||b.h)
 const score=cosine(target.values,a.values)*.52+cosine(target.cols,a.cols)*.24+cosine(target.rows,a.rows)*.24-
    Math.abs(Math.log(w/h/shape))*.21-Math.abs(a.mass/map.length-density)*.53-Math.abs(tracking)*.001
 return {font,weight,tracking,score}
}
export function matchFont(b,image){
 const text=b.text.trim()
 const pick=(fonts,weight='400')=>fonts.map(font=>({font,weight,tracking:0}))
 if(b.tube)return pick(['Segoe Script','Great Vibes','Caveat'])
 if(!text||text.length>60)return []
 if(b.effect==='arch')return pick(['Georgia','Lora','Times New Roman'],'700')
 if(/\p{Script=Arabic}/u.test(text))return pick(['Amiri','Arial'])
 if(/\p{Script=Hangul}/u.test(text))return pick(['Malgun Gothic','Yu Gothic'],b.density>.26?'700':'400')
 if(/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))return pick(['Yu Gothic','KaiTi'],'600')
 if(/\p{Script=Han}/u.test(text))return pick(['KaiTi','Yu Gothic'],'600')
 if(b.script)return pick(['Great Vibes','Segoe Script','Caveat'])
 if(b.loose&&/[a-z]/.test(text))return pick(['Segoe Print','Caveat','Ink Free'],'600')
 if(b.effect==='neon')return /[a-z]/.test(text)?pick(['Caveat','Segoe Script','Great Vibes']):pick(['Arial','Oswald','Bebas Neue'])
 if(!/^[\p{Script=Latin}\p{N}\p{P}\p{M}\s]+$/u.test(text)||b.w<b.h)return []
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const target=reference(b,image)
 if(target.mass<100)return []
 const caps=/[A-Z]/.test(text)&&text===text.toUpperCase()
 const trials=[]
 for(const family of ['DM Sans','Arial','Verdana','Georgia','Times New Roman','Segoe Print','Ink Free','Segoe Script',...extra]){
  if(caps&&Math.abs(b.angle)<20&&b.runs&&['Segoe Print','Ink Free','Segoe Script','Great Vibes','Pacifico','Caveat','Lobster'].includes(family))continue
  if(!caps&&family==='Bebas Neue'||family==='Amiri')continue
  for(const weight of extra.includes(family)?['400']:['400','700']){
   trials.push(rank(ctx,b,target,family,weight,0))
  }
 }
 const best=()=>trials.sort((a,b)=>b.score-a.score).filter((r,i,all)=>all.findIndex(q=>q.font===r.font)===i).slice(0,3)
 for(const t of best())for(const step of (caps?[-3,5,12,20]:[-2,4])){
  trials.push(rank(ctx,b,target,t.font,t.weight,step))
 }
 return best()
}
