import {maskFor,restore} from './engine.mjs'
// A flat cross-fade makes streaks when the lettering spans multiple rings.
// Only reconstruct concentric artwork if opposite arcs agree at many radii
// and the centre is distinguishable from off-centre alternatives.
function rings({width:W,height:H,data:d},b,items){
 const x0=b.x+b.w/2,y0=b.y+b.h/2,R=b.w*.59
 if(R<80||R>1100||b.h>b.w*.52||Math.min(x0,y0,W-x0,H-y0)<R)return
 const angles=Array.from({length:9},(_,i)=>(i-4)*.16)
 const arcs=angles.map(a=>[Math.sin(a),Math.cos(a)])
 const at=(x,y)=>4*(Math.round(y)*W+Math.round(x))
 const step=Math.max(1,Math.round(b.w/155))
 let best,typical=[]
 function evaluate(x,y){
  let err=0,lo=255,hi=0,transitions=0,prev
  for(let r=b.w*.27;r<R;r+=1.5){
   const reds=[],greens=[]
   for(const [s,c] of arcs){
    const a=at(x+s*r,y-c*r),b=at(x-s*r,y+c*r)
    reds.push(d[a],d[b])
    greens.push(d[a+1],d[b+1])
   }
   reds.sort((a,b)=>a-b)
   const red=reds[9]
   err+=reds[15]-reds[2]
   lo=Math.min(lo,red);hi=Math.max(hi,red)
   const green=greens.sort((a,b)=>a-b)[9]
   if(Math.abs(green-prev)>42)transitions++
   prev=green
  }
  const score=err/(R-b.w*.27)*1.5
  typical.push(score)
  if(!best||score<best.score)best={x,y,score,contrast:hi-lo,transitions}
 }
 const span=Math.ceil(b.w*.04/step)
 for(let j=-span;j<=span;j++)for(let i=-span;i<=span;i++)evaluate(x0+step*i,y0+step*j)
 const {x,y}=best
 for(let j=-step;j<=step;j+=.5)for(let i=-step;i<=step;i+=.5)evaluate(x+i,y+j)
 const {x:cx,y:cy,score,contrast,transitions}=best
 if(contrast<100||transitions<2||score>34||score>typical.sort((a,b)=>a-b)[typical.length>>1]*.7)return
 const colors=[]
 const visible=(x,y)=>!items.some(a=>{
  const margin=a===b?Math.round(a.h*.06):3
  return x>=a.x-margin&&x<a.x+a.w+margin&&y>=a.y-margin&&y<a.y+a.h+margin
 })
 for(let k=Math.ceil(2*R);k>=0;k--){
  const rgb=[[],[],[]]
  for(let n=0;n<96;n++){
   const a=n*Math.PI/48,col=Math.round(cx+k/2*Math.cos(a)),row=Math.round(cy+k/2*Math.sin(a))
   if(!visible(col,row))continue
   const p=at(col,row)
   for(let m=0;m<3;m++)rgb[m].push(d[p+m])
  }
  colors[k]=rgb[0].length>=9?rgb.map(arr=>arr.sort((a,b)=>a-b)[arr.length>>1]):colors[k+1]
 }
 if(!colors[0])return
 return patch=>{
  const {x,y,w,h,m}=patch
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   if(!m[j*w+i])continue
   const color=colors[Math.round(2*Math.hypot(x+i-cx,y+j-cy))]
   if(!color)continue
   d.set(color,at(x+i,y+j))
   m[j*w+i]=0
  }
 }
}
self.onmessage=({data:{image,items}})=>{
 try{
 const title=items.find(b=>b.display&&b.solid!==1&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i]))
 const reconstruct=title&&rings(image,title,items)
 for(const item of items){
  const patch=maskFor(image,item)
  if(reconstruct)reconstruct(patch)
  if(patch.m.includes(1))restore(image,patch)
 }
 self.postMessage({image},[image.data.buffer])
 }catch{self.postMessage({failed:true})}
}
