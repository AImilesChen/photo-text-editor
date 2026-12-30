// Fit short display words against the visible fill, independent of the
// backing, keyline and shadow which can dominate an OCR rectangle.
const hex=rgb=>'#'+rgb.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')
const distance=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
const middle=a=>[0,1,2].map(k=>median(a.map(v=>v[k])))
const W=160,H=64
function sampleFaces(b,image){
 const bins=new Map(),{data,width}=image
 const rgb=(x,y)=>{
  const i=4*(y*width+x)
  return [data[i],data[i+1],data[i+2]]
 }
 const step=Math.max(1,Math.floor(b.h/80))
 for(let y=b.y;y<b.y+b.h;y+=step)for(let x=b.x;x<b.x+b.w;x+=step){
  const color=rgb(x,y),key=color.reduce((n,c)=>n*8+(c>>5),0)
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(color)
 }
 const colors=[]
 for(const bin of [...bins.values()].sort((a,b)=>b.length-a.length).slice(0,10)){
  if(bin.length*step*step<b.w*b.h*.025)break
  const color=middle(bin)
  if(!colors.some(c=>distance(c,color)<45))colors.push(color)
 }
 return {rgb,colors}
}

function templates(text){
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 return ['Lobster','Pacifico','Great Vibes','Caveat','Oswald','Barlow','DM Sans','Georgia','Arial'].map(font=>{
  const weight=['DM Sans','Arial','Georgia'].includes(font)?'700':font==='Barlow'?'800':'400'
  ctx.resetTransform();ctx.clearRect(0,0,W,H)
  ctx.font=weight+' 160px "'+font+'", sans-serif'
  const m=ctx.measureText(text),w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
  ctx.scale(W/w,H/h)
  ctx.fillText(text,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
  const data=ctx.getImageData(0,0,W,H).data
  const pixels=[]
  for(let k=0;k<W*H;k++)if(data[4*k+3]>128)pixels.push(k)
  return {font,weight,pixels,ratio:w/h,height:h/160}
 })
}

function findFace(b,image){
 const {rgb,colors}=sampleFaces(b,image)
 if(colors.length<3)return
 const letters=templates(b.text)
 let best
 for(const color of colors.slice(0,5)){
  const points=[]
  const step=Math.max(1,Math.floor(b.h/100))
  for(let y=0;y<b.h;y+=step)for(let x=0;x<b.w;x+=step)
   if(distance(rgb(x+b.x,y+b.y),color)<39)points.push(x-b.w/2,y-b.h/2)
  if(points.length<.1*b.w*b.h/(step*step)||points.length>.94*b.w*b.h/(step*step))continue
  const range=b.angle?5:10
  for(let angle=b.angle-range;angle<=b.angle+range;angle++){
   const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
   let l=Infinity,t=Infinity,r=-Infinity,d=-Infinity
   for(let i=0;i<points.length;i+=2){
    const x=points[i]*c+points[i+1]*s,y=points[i+1]*c-points[i]*s
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y)
   }
   const w=r-l+step,h=d-t+step
   if(w<b.w*.75||h<b.h*.53)continue
   const mask=new Uint8Array(W*H)
   let count=0
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=l+(x+.5)*w/W,v=t+(y+.5)*h/H
    const col=Math.round(b.x+b.w/2+u*c-v*s),row=Math.round(b.y+b.h/2+u*s+v*c)
    if(col<b.x||row<b.y||col>=b.x+b.w||row>=b.y+b.h)continue
    const i=4*(row*image.width+col),p=image.data
    if(Math.max(Math.abs(p[i]-color[0]),Math.abs(p[i+1]-color[1]),Math.abs(p[i+2]-color[2]))<47){
     count++;mask[y*W+x]=1
    }
   }
   for(const face of letters){
    if(Math.abs(Math.log(w/h/face.ratio))>.25)continue
    let hit=0
    for(const k of face.pixels)hit+=mask[k]
    const score=2*hit/(count+face.pixels.length)
    if(!best||score>best.score)best={score,angle,color,w,h,face,dx:((l+r)*c-(t+d)*s)/2,dy:((l+r)*s+(t+d)*c)/2}
   }
  }
 }
 return best
}

// Trace colour transitions away from the face. Only apply a double outline
// when the same pair occurs repeatedly on different letter edges.
function traceEdges(b,image,face){
 const {rgb}=sampleFaces(b,image),samples=[]
 const limit=Math.ceil(face.h*.2),step=Math.max(2,Math.round(face.h/35))
 for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
  const horizontal=!!dx
  for(let a=0;a<(horizontal?b.h:b.w);a+=step){
   let inside=false
   for(let z=0;z<(horizontal?b.w:b.h);z++){
    const x=b.x+(horizontal?(dx>0?z:b.w-1-z):a),y=b.y+(horizontal?a:(dy>0?z:b.h-1-z))
    const ink=distance(rgb(x,y),face.color)<55
    const leave=inside&&!ink
    inside=ink
    if(!leave||x+dx*limit<0||y+dy*limit<0||x+dx*limit>=image.width||y+dy*limit>=image.height)continue
    const read=k=>rgb(x+k*dx,y+k*dy)
    const first=read(1)
    if(distance(first,face.color)<80)continue
    let i=2
    while(i<limit&&distance(read(i),first)<70)i++
    if(i>face.h*.09)continue
    const second=read(i+1)
    if(distance(first,second)<80||distance(second,face.color)<55)continue
    let j=i+2
    while(j<limit&&distance(read(j),second)<70)j++
    if(j>=limit||distance(read(j+1),first)>55)continue
    let k=j+1
    while(k<limit&&distance(read(k),first)<65)k++
    samples.push({first,second,i,j,dx,dy,depth:k-j})
   }
  }
 }
 if(samples.length<15)return
 const first=middle(samples.map(a=>a.first)),second=middle(samples.map(a=>a.second))
 const pairs=samples.filter(a=>distance(a.first,first)<45&&distance(a.second,second)<45)
 if(pairs.length<15||pairs.length<samples.length*.6)return
 const lower=key=>pairs.map(a=>a[key]).sort((a,b)=>a-b)[Math.floor(pairs.length*.25)]
 const inner=lower('i'),outer=lower('j')
 // Compare long edge runs in opposing directions. A neighbouring stroke
 // can give a short run on either side, but a shadow favours one side.
 const offset=axis=>{
  const reach=sign=>pairs.filter(a=>a[axis]===sign&&a.depth>outer*1.4).map(a=>a.depth)
  const pos=reach(1),neg=reach(-1)
  const long=pos.length>neg.length?pos:neg
  if(long.length<6||Math.abs(pos.length-neg.length)<long.length*.18)return 0
  return (long===pos?1:-1)*Math.min(2*outer,median(long)-inner)
 }
 const sx=offset('dx'),sy=offset('dy')
 return {edge:hex(first),rim:hex(second),inner,outer,sx,sy}
}

export function displayStyle(b,image){
 if(b.effect!=='plain'||b.w<b.h*1.3||b.w>b.h*10||b.h<64||b.w*b.h>750000||Math.abs(b.angle)>26||
    !/^[\p{Script=Latin}\p{N} .&'-]{2,16}$/u.test(b.text))return
 const face=findFace(b,image)
 if(!face||face.score<.78)return
 const layers=traceEdges(b,image,face)
 if(!layers)return
 const {font,weight}=face.face
 return {font,weight,tracking:0,color:hex(face.color),angle:face.angle,
  display:{...layers,fill:hex(face.color),dx:face.dx,dy:face.dy,w:face.w,h:face.h,score:face.score}}
}
