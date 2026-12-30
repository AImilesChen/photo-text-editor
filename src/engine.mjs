import {detected} from './typography.mjs'
export {layout,typeset} from './typography.mjs'
// All shapes and brush points use original image pixels.
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const validSize=(w,h)=>w>0&&h>0&&w<=8192&&h<=8192&&w*h<=12000000
// Recover bright lettering enclosed by a dark button, poster or sign.
// Ignore bright connected areas touching the image perimeter or spanning a panel.
export function lightInk({data,width:w,height:h}){
 const seen=new Uint8Array(w*h),queue=new Uint32Array(w*h)
 for(let k=0;k<seen.length;k++)seen[k]=(data[4*k]*.3+data[4*k+1]*.59+data[4*k+2]*.11)>168?1:0
 const dst=new Uint8ClampedArray(data.length).fill(255)
 for(let k=0;k<seen.length;k++){
 if(!seen[k])continue
 let n=1,left=w,right=0,top=h,bottom=0
 queue[0]=k;seen[k]=0
 const push=i=>{if(seen[i]){seen[i]=0;queue[n++]=i}}
 for(let a=0;a<n;a++){
 const i=queue[a],x=i%w,y=Math.floor(i/w)
 left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
 if(x)push(i-1);if(x+1<w)push(i+1);if(y)push(i-w);if(y+1<h)push(i+w)
 }
 if(left&&top&&right<w-1&&bottom<h-1&&right-left<w*.4&&bottom-top<h*.5&&n>=3)
 for(let j=0;j<n;j++)dst.fill(0,4*queue[j],4*queue[j]+3)
 }
 return dst
}
export function rectangle(a,b,W,H){
 const [x,y]=[clamp(Math.floor(Math.min(a.x,b.x)),0,W),clamp(Math.floor(Math.min(a.y,b.y)),0,H)]
 const w=clamp(Math.ceil(Math.max(a.x,b.x)),0,W)-x,h=clamp(Math.ceil(Math.max(a.y,b.y)),0,H)-y
 return w>=5&&h>=5?{x,y,w,h}:null
}
export function lines(data,scale=1){
 return (data.blocks??[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).map(l=>{
 const {x0,y0,x1,y1}=l.bbox
 return {x:Math.floor(x0/scale),y:Math.floor(y0/scale),w:Math.ceil((x1-x0)/scale),h:Math.ceil((y1-y0)/scale),text:l.text.trim(),conf:Math.round(l.confidence)}
 }).filter(l=>l.text&&l.w>=5&&l.h>=5)
}
export function sample(image,b){
 const {width:W,height:H,data:d}=image,ring=[[],[],[]]
 const left=Math.max(0,b.x-3),right=Math.min(W-1,b.x+b.w+2),top=Math.max(0,b.y-3),bottom=Math.min(H-1,b.y+b.h+2)
 const take=(x,y)=>{for(let i=0;i<3;i++)ring[i].push(d[4*(y*W+x)+i])}
 for(let x=left;x<=right;x++){take(x,top);take(x,bottom)}
 for(let y=top;y<=bottom;y++){take(left,y);take(right,y)}
 const bg=ring.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]||0)
 let max=0,fg=[0,0,0]
 const dist=i=>Math.max(Math.abs(d[i]-bg[0]),Math.abs(d[i+1]-bg[1]),Math.abs(d[i+2]-bg[2]))
 for(let y=b.y;y<Math.min(H,b.y+b.h);y++)for(let x=b.x;x<Math.min(W,b.x+b.w);x++){
 const i=(y*W+x)*4,v=dist(i)
 if(v>max){max=v;fg=[...d.slice(i,i+3)]}
 }
 return {color:'#'+fg.map(v=>v.toString(16).padStart(2,'0')).join(''),threshold:clamp(max*.23,10,54),dist}
}
// OCR masks often include only the face. Expand from the original fill
// across the measured outlines and in the direction of the drop shadow.
function includeLayers(image,b,{x,y,w,h,m},style){
 const rgb=parseInt(style.fill.slice(1),16),stride=w+1
 const sums=new Uint32Array(stride*(h+1))
 for(let j=0;j<h;j++){
  let n=0
  for(let i=0;i<w;i++){
   const p=4*((y+j)*image.width+x+i),d=image.data
   if(x+i>=b.x&&x+i<b.x+b.w&&y+j>=b.y&&y+j<b.y+b.h&&
    Math.max(Math.abs(d[p]-(rgb>>16)),Math.abs(d[p+1]-(rgb>>8&255)),Math.abs(d[p+2]-(rgb&255)))<60)n++
   sums[(j+1)*stride+i+1]=sums[j*stride+i+1]+n
  }
 }
 const pad=style.outer+style.inner+2
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const l=Math.max(0,i-pad-Math.max(0,style.sx)),r=Math.min(w,i+pad+1-Math.min(0,style.sx))
  const t=stride*Math.max(0,j-pad-Math.max(0,style.sy)),u=stride*Math.min(h,j+pad+1-Math.min(0,style.sy))
  if(sums[u+r]-sums[u+l]-sums[t+r]+sums[t+l]>0)m[j*w+i]=1
 }
}
// A multicolour chalk line may have only one ink colour in its OCR mask.
 // On a uniformly dark board, include contrasting strokes inside the
 // detected strip. Leave gradients, lights and user-drawn masks alone.
function includeBrightInk(image,b,x,y,w,m){
 if(b.effect!=='plain'&&b.effect!=='chalk'||b.surface||b.w<150||b.h<65||
    b.w<b.h*1.25||b.w*b.h>600000||Math.abs(b.sourceAngle||0)>25)return
 const {width:W,data}=image
 const angle=(b.sourceAngle||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 const read=(i,j)=>{
  const p=4*((b.y+j)*W+b.x+i)
  return (data[p]*77+data[p+1]*150+data[p+2]*29)>>8
 }
 const bins=new Uint32Array(256)
 let count=0
 for(let j=0;j<b.h;j+=3)for(let i=0;i<b.w;i+=3){
  bins[read(i,j)]++;count++
 }
 const quantile=q=>{
  let sum=0
  for(let k=0;k<256;k++)if((sum+=bins[k])>=count*q)return k
 }
 const mid=quantile(.5),high=quantile(.95)
 if(mid>82||quantile(.58)-quantile(.12)>31||high-mid<58||high>215)return
 const threshold=mid+Math.max(32,(high-mid)*.42)
 const extra=[]
 let covered=0
 for(let j=0;j<b.h;j++)for(let i=0;i<b.w;i++){
  if(Math.abs((j-b.h/2)*c-(i-b.w/2)*s)>(b.inkHeight||b.h)*.55||read(i,j)<threshold)continue
  const q=(b.y-y+j)*w+b.x-x+i
  if(m[q])covered++
  else extra.push(q)
 }
 if(extra.length<.009*b.w*b.h||extra.length>covered*.95)return
 for(const q of extra)m[q]=1
}

// Repair disconnected portions of a letter only if they match the
 // sampled face and form a substantial stroke in the same baseline band.
function completeStrokes(image,b,x,y,w,h,m){
 if(!b.sourceColor||b.surface||b.tube||b.effect==='arch'||b.h<40||
    b.w<b.h*1.3||w*h>750000||b.texture<25||b.caption)return
 const {data,width}=image,ink=parseInt(b.sourceColor.slice(1),16)
 const r=ink>>16,g=ink>>8&255,blue=ink&255
 const rad=(b.sourceAngle||0)*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
 const height=Math.min(b.h,b.inkHeight||b.h)
 const mask=new Uint8Array(w*h),queue=new Int32Array(w*h)
 const range=Math.min(54,32+Math.max(r,g,blue)*.08)
 let extra=0
 const centreX=b.x+b.w/2-x,centreY=b.y+b.h/2-y
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const dx=i-centreX,dy=j-centreY
  if(Math.abs(dy*c-dx*s)>height*.57||Math.abs(dx*c+dy*s)>(b.inkWidth||b.w)*.52)continue
  const k=j*w+i,p=4*((y+j)*width+x+i)
  if(data[p+3]<200)continue
  if(Math.max(Math.abs(data[p]-r),Math.abs(data[p+1]-g),Math.abs(data[p+2]-blue))>range)continue
  mask[k]=1
  if(!m[k])extra++
 }
 if(extra<.003*b.w*b.h||extra>.4*b.w*b.h)return
 for(let a=0;a<mask.length;a++){
  if(!mask[a])continue
  let n=1,known=0,lo=Infinity,hi=-Infinity
  mask[a]=0;queue[0]=a
  for(let t=0;t<n;t++){
   const k=queue[t],i=k%w,j=Math.floor(k/w)
   const v=(j-centreY)*c-(i-centreX)*s
   lo=Math.min(lo,v);hi=Math.max(hi,v)
   known+=m[k]
   for(let v=Math.max(0,j-1);v<=Math.min(h-1,j+1);v++)
    for(let u=Math.max(0,i-1);u<=Math.min(w-1,i+1);u++){
     const q=v*w+u
     if(mask[q]){mask[q]=0;queue[n++]=q}
    }
  }
  if(n<14||n>height*b.w*.42||hi-lo<height*.12)continue
  if(!known&&(hi-lo<height*.48||lo>0||hi<0))continue
  for(let t=0;t<n;t++)m[queue[t]]=1
 }
}

export function maskFor(image,b){
 const style=b.display&&b.solid!==1&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.display:null
 const W=image.width,H=image.height,margin=style?style.outer+style.inner+Math.max(Math.abs(style.sx),Math.abs(style.sy))+12:12
 const x=Math.max(0,b.x-margin),y=Math.max(0,b.y-margin),w=Math.min(W,b.x+b.w+margin)-x,h=Math.min(H,b.y+b.h+margin)-y
 const m=new Uint8Array(w*h)
 if(style)includeLayers(image,b,{x,y,w,h,m},style)
 else if(b.solid===2&&detected(b)){
  for(let q=0;q<b.runs.length;q+=2){
   for(let k=b.runs[q];k<b.runs[q+1];k++)m[(b.y-y+Math.floor(k/b.w))*w+b.x-x+k%b.w]=1
  }
  includeBrightInk(image,b,x,y,w,m)
  completeStrokes(image,b,x,y,w,h,m)
 }else{
 const {dist,threshold}=sample(image,b)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 const a=x+i,c=y+j
 if(a>=b.x&&a<b.x+b.w&&c>=b.y&&c<b.y+b.h&&(b.solid===1||dist((c*W+a)*4)>=threshold))m[j*w+i]=1
 }
 }
 // The photo reader can capture the face while missing a thin outline.
 // Extend only this OCR mask; user masks and brush erasures remain authoritative.
 const r=b.grow??1
 for(let k=0;k<Math.abs(r);k++){
 const old=m.slice()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 const n=j*w+i,l=i?old[n-1]:0,t=j?old[n-w]:0,u=i+1<w?old[n+1]:0,v=j+1<h?old[n+w]:0
 m[n]=r>0?(old[n]|l|t|u|v):(old[n]&l&t&u&v)
 }}
 // Keep stroke completion and mask dilation on their own line. A
 // manually resized selection or painted brush still takes precedence.
 const rowClip=b.rowClip&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.rowClip:null
 if(rowClip){
  if(rowClip.top!=null)m.fill(0,0,(rowClip.top-y)*w)
  if(rowClip.bottom!=null)m.fill(0,(rowClip.bottom-y)*w)
 }
 for(const {px,py,radius,erase} of b.brush||[]){
 const cx=px-x,cy=py-y
 for(let j=Math.max(0,cy-radius);j<=Math.min(h-1,cy+radius);j++)
 for(let i=Math.max(0,cx-radius);i<=Math.min(w-1,cx+radius);i++)
 if((i-cx)**2+(j-cy)**2<=radius**2)m[j*w+i]=erase?0:1
 }
 return {x,y,w,h,m,rowClip,photo:b.solid===2&&detected(b),surface:b.surface,texture:b.texture}
}
// Interpolate the nearest unmasked boundary along each axis. No changes outside the mask.
export function restore(image,patch){
 const {x,y,w,h,m}=patch,{width:W,data}=image
 const off=(i,j)=>4*((y+j)*W+x+i)
 const edge=new Int32Array(w*h*4)
 for(let j=0;j<h;j++){
 let left=-1,right=w
 for(let i=0;i<w;i++){
 if(!m[j*w+i])left=i
 if(!m[j*w+w-i-1])right=w-i-1
 edge[4*(j*w+i)]=left;edge[4*(j*w+w-i-1)+1]=right
 }}
 for(let i=0;i<w;i++){
 let top=-1,bottom=h
 for(let j=0;j<h;j++){
 if(!m[j*w+i])top=j
 if(!m[(h-j-1)*w+i])bottom=h-j-1
 edge[4*(j*w+i)+2]=top;edge[4*((h-j-1)*w+i)+3]=bottom
 }}
 // Estimate grain orientation from adjacent known pixels. Preserve aligned
 // ridges by interpolating along them, without smoothing across the grain.
 let grain=0
 if(patch.photo&&w*h<1800000){
  let dx=0,dy=0,count=0
  for(let j=1;j<h;j++)for(let i=1;i<w;i++){
   const k=j*w+i
   if(m[k]||m[k-1]||m[k-w])continue
   const p=off(i,j)
   dx+=Math.min(65,Math.abs(data[p+1]-data[p-3]))
   dy+=Math.min(65,Math.abs(data[p+1]-data[p-W*4+1]))
   count++
  }
  if(count>80&&Math.max(dx,dy)>count*2)grain=Math.max(-1,Math.min(1,Math.log((dy+1)/(dx+1))*1.9))
 }
 // On irregular surfaces retain nearby high-frequency detail. Sample
 // unmasked horizontal or vertical neighbours, never the erased text.
 const grainMap=patch.photo&&patch.texture>=30&&w*h<=1200000&&!patch.surface?new Int8Array(w*h):null
 if(grainMap){
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   const q=j*w+i
   if(m[q]||m[q-1]||m[q+1]||m[q-w]||m[q+w])continue
   const p=off(i,j)+1
   const residual=data[p]-(data[p-4]+data[p+4]+data[p-4*W]+data[p+4*W])/4
   grainMap[q]=clamp(Math.round(residual),-19,19)
  }
 }
 const panel=patch.photo&&patch.surface==='panel'
 if(panel)grain=0
 let tone
 if(panel){
  const samples=[[],[],[]]
  for(let j=Math.floor(h*.24);j<h*.76;j++)for(let i=0;i<w;i++){
   const p=off(i,j)
   if(data[p]>data[p+1]+48&&data[p]>data[p+2]+38&&data[p]<224){
    for(let t=0;t<3;t++)samples[t].push(data[p+t])
   }
  }
  if(samples[0].length>180)tone=samples.map(a=>a.sort((v,u)=>v-u)[a.length>>1])
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 if(!m[j*w+i])continue
 const k=4*(j*w+i),a=edge[k],b=edge[k+1],c=edge[k+2],d=edge[k+3]
 const weights=[a<0?0:1/(i-a),b>=w?0:1/(b-i),c<0?0:1/(j-c),d>=h?0:1/(d-j)]
 const offsets=[off(a,j),off(b,j),off(i,c),off(i,d)]
 if(patch.photo){
  for(const axis of [0,2]){
   const p=offsets[axis],q=offsets[axis+1]
   const delta=weights[axis]&&weights[axis+1]?Math.abs(data[p+1]-data[q+1]):35
   const factor=Math.exp((axis?-1:1)*grain*2.1)/(1+delta/38)
   weights[axis]*=factor;weights[axis+1]*=factor
  }
 }
 const sum=weights.reduce((s,t)=>s+t,0)
 if(!sum)continue
 for(let t=0;t<4;t++){
  let value=0
  for(let l=0;l<4;l++)if(weights[l])value+=weights[l]*data[offsets[l]+t]
  value/=sum
  if(tone&&t<3)value=tone[t]*(.99-.18*j/h)+value*.10
  data[off(i,j)+t]=Math.round(value)
 }
 }
 // Suppress long horizontal/vertical streaks by relaxing the
 // interpolated interior against its surrounding known pixels. Keep
 // aligned grain, reconstructed panels and the alpha channel intact.
 if(patch.photo&&!panel&&Math.abs(grain)<.52&&w*h<850000&&Math.min(w,h)>38){
  for(const step of [4,2,1]){
   for(let pass=0;pass<2;pass++){
    for(let j=step;j<h-step;j++)for(let i=step;i<w-step;i++){
     const u=pass?w-1-i:i,v=pass?h-1-j:j
     if(!m[v*w+u])continue
     const p=off(u,v),a=4*step,b=a*W
     for(let k=p;k<p+3;k++)
      data[k]=(data[k]*2+data[k-a]+data[k+a]+data[k-b]+data[k+b])/6
    }
   }
  }
 }
 // Smooth interpolation seams inside the mask only. Avoid bleeding across its boundary.
 const radius=Math.min(patch.photo?6:12,Math.floor(Math.min(w,h)/14))
 if(radius<2||w*h>1500000)return
 const temp=new Float32Array(Math.max(w,h)*4)
 for(const horizontal of [true,false]){
  if(horizontal?grain<-.39:grain>.39)continue
  const n=horizontal?w:h
  for(let row=0;row<(horizontal?h:w);row++){
   const loc=i=>horizontal?row*w+i:i*w+row
   const pos=i=>horizontal?off(i,row):off(row,i)
   const sums=[0,0,0,0]
   const accumulate=(i,sign)=>{
    if(i<0||i>=n||!m[loc(i)])return
    const p=pos(i)
    for(let k=0;k<3;k++)sums[k]+=sign*data[p+k]
    sums[3]+=sign
   }
   for(let i=-radius;i<n;i++){
    accumulate(i+radius,1);accumulate(i-radius-1,-1)
    if(i>=0&&m[loc(i)])for(let k=0;k<3;k++)temp[i*4+k]=sums[k]/sums[3]
   }
   for(let i=0;i<n;i++)if(m[loc(i)]){
    const p=pos(i)
    for(let k=0;k<3;k++)data[p+k]=temp[i*4+k]
   }
  }
 }
 // At a shared boundary, the nearest vertical donor may be the other
 // line's ink. Prefer matching samples on both sides of the same row.
 if(patch.rowClip){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   if(!m[j*w+i])continue
   const k=4*(j*w+i),a=edge[k],b=edge[k+1]
   if(a<0||b>=w)continue
   const p=off(i,j),l=off(a,j),r=off(b,j)
   let delta=0,error=0
   for(let t=0;t<3;t++){
    delta=Math.max(delta,Math.abs(data[l+t]-data[r+t]))
    error=Math.max(error,Math.abs((data[l+t]+data[r+t])/2-data[p+t]))
   }
   if(delta>36||error<22)continue
   for(let t=0;t<3;t++)data[p+t]=(data[l+t]*(b-i)+data[r+t]*(i-a))/(b-a)
  }
 }
 if(grainMap){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const q=j*w+i
   if(!m[q])continue
   const p=off(i,j)
   let seed=(Math.imul(q+17,2654435761)>>>0)
   for(let n=0;n<8;n++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const u=i+((seed>>>24)-128),v=j+((seed>>>16&255)-128)
    if(u<0||v<0||u>=w||v>=h||m[v*w+u])continue
    if(Math.abs(data[off(u,v)+1]-data[p+1])>45)continue
    const residual=grainMap[v*w+u]*.84
    for(let k=0;k<3;k++)data[p+k]+=residual
    break
   }
  }
 }
}
