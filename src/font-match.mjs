const extra=['Great Vibes','Pacifico','Lobster','Caveat','Bebas Neue','Oswald','Lora','Special Elite','Amiri']
let ready
export function prepareFonts(){
 return ready??=Promise.allSettled([...extra,'DM Sans','Barlow'].map(n=>document.fonts.load((n==='Barlow'?'800':'400')+' 40px "'+n+'"',n==='Amiri'?'سلام':'AaÉİ')))
}
const W=384,H=40
function profile(values){
 const rows=new Float32Array(H),cols=new Float32Array(W)
 let mass=0
 for(let i=0;i<values.length;i++)if(values[i]){
  mass+=values[i];rows[Math.floor(i/W)]+=values[i];cols[i%W]+=values[i]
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
// Compare glyphs in the coordinate system of their ink. OCR boxes
// include varying amounts of paper and empty corners after rotation.
// On slanted signs the border and lettering often share a colour.
 // Keep components large enough to be glyphs, rejecting long rules
 // and small detached ornaments only if enough of the line survives.
function signFace(us,vs,xs,ys,b,step){
 const w=Math.ceil(b.w/step),h=Math.ceil(b.h/step)
 const map=new Int32Array(w*h),queue=new Int32Array(us.length)
 const kept=[]
 for(let i=0;i<xs.length;i++)map[ys[i]*w+xs[i]]=i+1
 for(let start=0;start<map.length;start++){
  if(!map[start])continue
  queue[0]=map[start]-1;map[start]=0
  let n=1,l=Infinity,r=-Infinity,t=Infinity,d=-Infinity
  for(let j=0;j<n;j++){
   const p=queue[j],x=xs[p],y=ys[p]
   l=Math.min(l,us[p]);r=Math.max(r,us[p]);t=Math.min(t,vs[p]);d=Math.max(d,vs[p])
   for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)
    for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
     const k=v*w+u
     if(map[k]){queue[n++]=map[k]-1;map[k]=0}
    }
  }
  if(d-t<b.inkHeight*.21||r-l>b.w*.73||n<8)continue
  for(let j=0;j<n;j++)kept.push(queue[j])
 }
 if(kept.length<us.length*.42)return
 kept.sort((a,b)=>a-b)
 for(let i=0;i<kept.length;i++){
  us[i]=us[kept[i]];vs[i]=vs[kept[i]]
 }
 us.length=vs.length=kept.length
}
export function inkFrame(b,image){
 if(b.effect!=='plain'||b.caption||b.display||b.w<b.h||Math.abs(b.angle)>35||
    !b.text||b.text.length>60||!/[\p{L}\p{N}]/u.test(b.text))return
 const value=parseInt(b.color.slice(1),16),r=value>>16,g=value>>8&255,blue=value&255
 const rad=b.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),d=image.data
 const step=Math.max(1,Math.ceil(Math.sqrt(b.w*b.h/160000)))
 const us=[],vs=[],xs=[],ys=[]
 const sign=b.inkHeight&&b.inkHeight<b.h*.86&&/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(b.text)
 for(let y=0;y<b.h;y+=step)for(let x=0;x<b.w;x+=step){
  const i=4*((b.y+y)*image.width+b.x+x)
  if(d[i+3]<128||Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-blue))>62)continue
  const dx=x+.5-b.w/2,dy=y+.5-b.h/2
  // A painted frame may share the lettering colour. Exclude it using
  // the independent baseline height from the detected strokes.
  if(sign){xs.push(x/step);ys.push(y/step)}
  else if(b.inkHeight&&b.inkHeight<b.h*.86&&Math.abs(dy*c-dx*s)>b.inkHeight*.52)continue
  us.push(dx*c+dy*s);vs.push(dy*c-dx*s)
 }
 if(sign)signFace(us,vs,xs,ys,b,step)
 if(us.length<40||us.length*step*step>b.w*b.h*.72)return
 const span=values=>{
  values.sort((a,b)=>a-b)
  const trim=Math.floor(values.length*.0015)
  const l=values[trim],r=values[values.length-1-trim]
  return [(l+r)/2,r-l+step]
 }
 const [u,w]=span(us),[v,h]=span(vs)
 const fill=us.length*step*step/(w*h)
 if(h<10||w<b.w*.5||h<b.h*.2||fill<.055||fill>.77)return
 return {w,h,dx:u*c-v*s,dy:v*c+u*s,fill}
}

function reference(b,image){
 // Sample across the actual baseline, even if the OCR rectangle contains
 // large empty corners. Supersampling preserves narrow strokes and holes.
 const angle=b.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 const rgb=parseInt(b.color.slice(1),16),r=rgb>>16,g=(rgb>>8)&255,blue=rgb&255
 // sourceHeight excludes the partially covered outer edge on each side.
 const dx=b.frame?.w||b.inkWidth||b.w,dy=b.frame?.h||(b.sourceHeight?Math.min(b.h,b.sourceHeight+1):b.inkHeight||b.h)
 const cx=b.x+b.w/2+(b.frame?.dx||0),cy=b.y+b.h/2+(b.frame?.dy||0)
 const values=new Float32Array(W*H),d=image.data
 // Estimate the local contrast rather than counting every antialiased
 // edge pixel as either solid ink or empty background.
 const distances=[]
 const distance=i=>Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-blue))
 for(let i=0;i<32;i++){
  const x=b.x+Math.floor((i+.5)*b.w/32)
  for(const y of [b.y,b.y+b.h-1])distances.push(distance(4*(y*image.width+x)))
 }
 const contrast=Math.max(70,distances.sort((a,b)=>a-b)[39])
 for(let y=0;y<H*2;y++)for(let x=0;x<W*2;x++){
  const u=((x+.5)/(2*W)-.5)*dx,v=((y+.5)/(2*H)-.5)*dy
  const col=Math.floor(cx+u*c-v*s),row=Math.floor(cy+u*s+v*c)
  if(col<0||row<0||col>=image.width||row>=image.height)continue
  const i=4*(row*image.width+col)
  if(d[i+3]>=128)values[(y>>1)*W+(x>>1)]+=.25*Math.min(1,Math.max(0,(.95-distance(i)/contrast)/.9))
 }
 return {...profile(values),aspect:dx/dy}
}
// Compare local stroke thickness separately from the amount of whitespace.
 // Count horizontal and vertical runs after binarizing the normalized ink.
function strokes(values){
 let runs=0,mass=0
 for(let i=0;i<values.length;i++){
  if(values[i]<.5)continue
  mass++
  if(i%W===0||values[i-1]<.5)runs++
  if(i<W||values[i-W]<.5)runs++
 }
 return mass/Math.max(1,runs)
}

function rank(ctx,text,target,font,weight,tracking){
 ctx.resetTransform();ctx.clearRect(0,0,W,H)
 ctx.font=weight+' 100px "'+font+'", sans-serif'
 ctx.letterSpacing='0px'
 if(tracking===undefined){
  const m=ctx.measureText(text),n=Array.from(text).length
  const gap=(target.aspect*(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)-m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/Math.max(1,n-1)
  tracking=n>2?Math.max(-6,Math.min(24,Math.round(gap))):0
 }
 ctx.letterSpacing=tracking+'px'
 const m=ctx.measureText(text)
 const w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
 if(!(w>0&&h>0))return {font,weight,tracking,score:-100}
 ctx.scale(W/w,H/h);ctx.fillText(text,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
 const data=ctx.getImageData(0,0,W,H).data,map=new Float32Array(W*H)
 for(let j=0;j<map.length;j++)map[j]=data[j*4+3]/255
 const a=profile(map)
 const thickness=Math.abs(Math.log((strokes(map)+.5)/(target.thickness+.5)))
 const score=cosine(target.values,a.values)*.56+cosine(target.cols,a.cols)*.22+cosine(target.rows,a.rows)*.22-
    Math.abs(Math.log(w/h/target.aspect))*.18-Math.abs(a.mass-target.mass)/map.length*.72-Math.abs(tracking)*.0006-Math.min(1,thickness)*.13
 return {font,weight,tracking,score}
}
// Some platforms substitute the same face for several system names.
 // Check against two different fallbacks before scoring an optional font.
function installed(ctx,family,text){
 const width=(name,base)=>{
  ctx.font='100px '+(name?'"'+name+'", ':'')+base
  return ctx.measureText(text+'3Wi').width
 }
 return ['serif','monospace'].some(base=>Math.abs(width(family,base)-width('',base))>.1)
}
function scriptFaces(text){
 if(/\p{Script=Thai}/u.test(text))return ['Leelawadee UI','Tahoma']
 if(/\p{Script=Cyrillic}/u.test(text))return ['Arial','Verdana','Impact','Georgia','Arial Black','Times New Roman']
 if(/\p{Script=Arabic}/u.test(text))return ['Amiri','Arial','Tahoma']
 if(/\p{Script=Hangul}/u.test(text))return ['Malgun Gothic','Gulim']
 if(/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))return ['Yu Gothic','Meiryo']
 if(/\p{Script=Han}/u.test(text))return ['KaiTi','Microsoft YaHei','SimHei','SimSun','Yu Gothic']
}
export function matchFont(b,image){
 const text=b.text.trim()
 const pick=(fonts,weight='400')=>fonts.map(font=>({font,weight,tracking:0}))
 if(b.tube)return pick(['Segoe Script','Great Vibes','Caveat'])
 if(!text||text.length>60)return []
 if(b.effect==='arch')return pick(['Georgia','Lora','Times New Roman'],'700')
 const local=scriptFaces(text)
 if(local&&(b.w<b.h||!b.frame||typeof document==='undefined')){
  return pick(local,b.density>.26?'700':'400')
 }
 if(!local&&b.script&&(!b.frame||b.refined))return pick(['Great Vibes','Segoe Script','Caveat'])
 if(!local&&b.loose&&/[a-z]/.test(text))return pick(['Segoe Print','Caveat','Ink Free'],'600')
 if(!local&&b.effect==='neon')return /[a-z]/.test(text)?pick(['Caveat','Segoe Script','Great Vibes']):pick(['Arial','Oswald','Bebas Neue'])
 if(!local&&!/^[\p{Script=Latin}\p{N}\p{P}\p{M}\p{S}\s]+$/u.test(text)||b.w<b.h)return []
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const target=reference(b,image)
 if(target.mass<100)return local?pick(local):[]
 target.thickness=strokes(target.values)
 ctx.textAlign='left'
 ctx.direction=/\p{Script=Arabic}/u.test(text)?'rtl':'ltr'
 const caps=/[A-Z]/.test(text)&&text===text.toUpperCase()
 const trials=[]
 // All-caps signage is usually upright. Permit script only when
 // the reference word is a much closer visual match than any print face.
 const scriptFonts=new Set(['Segoe Print','Ink Free','Segoe Script','Great Vibes','Pacifico','Caveat','Lobster'])
 const sample=text.replace(/\s+/gu,' ')
 const joined=/[\p{Script=Thai}\p{Script=Arabic}\p{M}]/u.test(text)
 const candidates=local||['DM Sans','Barlow','Arial','Verdana','Georgia','Times New Roman','Segoe Print','Ink Free','Segoe Script',...extra,'Impact','Arial Black','Tahoma']
 for(const family of candidates){
  if((local&&family!==local[0]||['Impact','Arial Black','Tahoma'].includes(family))&&!installed(ctx,family,sample))continue
  if(!caps&&family==='Bebas Neue'||!local&&family==='Amiri')continue
  const weights=family==='DM Sans'?['400','500','600','700','750','800','850','900','950']:
   family==='Barlow'?['800']:extra.includes(family)?['400']:['400','700']
  for(const weight of weights){
   const candidate=rank(ctx,sample,target,family,weight,joined?0:undefined)
   trials.push(candidate)
   if(Math.abs(candidate.tracking)>2)trials.push(rank(ctx,sample,target,family,weight,0))
  }
 }
 const best=()=>trials.sort((a,b)=>b.score-a.score).filter((r,i,all)=>all.findIndex(q=>q.font===r.font)===i).slice(0,3)
 if(!joined)for(const t of best())for(const step of [-3,-1,1,3]){
  const spacing=t.tracking+step
  if(spacing>=-8)trials.push(rank(ctx,sample,target,t.font,t.weight,spacing))
 }
 if(caps&&!b.script){
  const leading=best()[0]
  const print=trials.filter(t=>!scriptFonts.has(t.font))
  if(!scriptFonts.has(leading?.font)||leading.score<.8||leading.score<print[0]?.score+.075)
   return print.filter((r,i,all)=>all.findIndex(q=>q.font===r.font)===i).slice(0,3)
 }
 return best()
}
