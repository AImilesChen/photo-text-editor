// Eight-connected foreground regions. Store pixel offsets, not per-pixel objects.
function components(mask,w,h,visit){
 const stack=new Int32Array(mask.length)
 for(let seed=0;seed<mask.length;seed++){
  if(!mask[seed])continue
  let len=1
  mask[seed]=0;stack[0]=seed
  for(let j=0;j<len;j++){
   const n=stack[j],x=n%w,y=(n/w)|0
   for(let dy=y? -1:0;dy<=(y<h-1?1:0);dy++)for(let dx=x?-1:0;dx<=(x<w-1?1:0);dx++){
    const i=n+dy*w+dx
    if(mask[i]){mask[i]=0;stack[len++]=i}
   }
  }
  visit(stack.subarray(0,len))
 }
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function bounds(ids,width){
 const rows=new Map()
 for(const n of ids){
  const x=n%width,y=(n/width)|0,r=rows.get(y)
  if(!r)rows.set(y,[x,x])
  else{r[0]=Math.min(r[0],x);r[1]=Math.max(r[1],x)}
 }
 const points=Array.from(rows,([y,[a,b]])=>[[a,y],[b,y]]).flat().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function half(arr){
  const hull=[]
  for(const p of arr){
   while(hull.length>1&&cross(hull.at(-2),hull.at(-1),p)<=0)hull.pop()
   hull.push(p)
  }
  hull.pop()
  return hull
 }
 const hull=[...half(points),...half(points.reverse())]
 let best
 for(let i=0;i<hull.length;i++){
  const [x,y]=hull[i],[u,v]=hull[(i+1)%hull.length]
  let angle=Math.atan2(v-y,u-x)
  angle-=Math.round(angle/(Math.PI/2))*(Math.PI/2)
  const c=Math.cos(angle),s=Math.sin(angle)
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(const [a,d] of hull){
   const X=a*c+d*s,Y=d*c-a*s
   l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y)
  }
  const area=(r-l)*(b-t)
  if(!best||area<best.area)best={cx:(l+r)*c/2-(t+b)*s/2,cy:(l+r)*s/2+(t+b)*c/2,w:r-l,h:b-t,angle,area}
 }
 return best
}
export function regions(data,w,h,W,H){
 const mask=new Uint8Array(w*h),found=[]
 for(let i=0;i<data.length;i++)if(data[i]>.3){
  mask[i]=1
  if(i%w!==w-1){mask[i+1]=1;mask[i+w+1]=1}
  mask[i+w]=1
 }
 components(mask,w,h,ids=>{
  if(ids.length<18||found.length>=300)return
  const rect=bounds(ids,w)
  if(!rect||Math.min(rect.w,rect.h)<3)return
  const {cx,cy,w:a,h:b,angle}=rect,c=Math.cos(angle),s=Math.sin(angle)
  let score=0,n=0
  for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){
   const x=Math.round(cx+c*(i-a/2)-s*(j-b/2)),y=Math.round(cy+s*(i-a/2)+c*(j-b/2))
   if(x>=0&&x<w&&y>=0&&y<h){score+=data[y*w+x];n++}
  }
  if(!n||score/n<.49)return
  const pad=.8*a*b/(a+b)
  const rw=(a+2*pad)*W/w,rh=(b+2*pad)*H/h
  if(rw<5||rh<5)return
  found.push({cx:cx*W/w,cy:cy*H/h,w:rw,h:rh,angle,score:score/n})
 })
 return found.sort((a,b)=>b.w*b.h*b.score-a.w*a.h*a.score).slice(0,100)
}
const quantile=(values,p)=>values[Math.floor((values.length-1)*p)]
function dilate(mask,w,h,r,erode=false){
 const out=new Uint8Array(mask.length)
 for(let y=0;y<h;y++){
  let count=0
  for(let i=-r;i<w;i++){
   if(i+r<w)count+=mask[y*w+i+r]
   if(i>r)count-=mask[y*w+i-r-1]
   if(i>=0)out[y*w+i]=+(erode?count===2*r+1:count>0)
  }
 }
 const result=new Uint8Array(mask.length)
 for(let x=0;x<w;x++){
  let count=0
  for(let i=-r;i<h;i++){
   if(i+r<h)count+=out[(i+r)*w+x]
   if(i>r)count-=out[(i-r-1)*w+x]
   if(i>=0)result[i*w+x]=+(erode?count===2*r+1:count>0)
  }
 }
 return result
}
// Photo lettering analysis adapted from scripts/lettering.py.
export function analyze(image,rect){
 const {cx,cy,w:W,h:H,angle}=rect,c=Math.cos(angle),s=Math.sin(angle)
 const minor=Math.min(W,H),tall=H>W*1.6
 const rx=(W*Math.abs(c)+H*Math.abs(s))/2,ry=(W*Math.abs(s)+H*Math.abs(c))/2
 const left=Math.max(0,Math.floor(cx-rx)),top=Math.max(0,Math.floor(cy-ry))
 const right=Math.min(image.width,Math.ceil(cx+rx)),bottom=Math.min(image.height,Math.ceil(cy+ry))
 const fallback={x:left,y:top,w:right-left,h:bottom-top,angle:Math.round(angle*180/Math.PI)}
 if(minor<9||W*H>1500000||rx*ry>500000)return fallback
 const pad=Math.min(110,Math.floor(minor*.58))
 const x=Math.max(0,left-pad),y=Math.max(0,top-pad)
 const w=Math.min(image.width,right+pad)-x,h=Math.min(image.height,bottom+pad)-y
 const A=new Float32Array(w*h),D=new Float32Array(w*h),gray=new Uint8Array(w*h)
 const centre=[],rim=[],red=[],offset=i=>((y+(i/w|0))*image.width+x+i%w)*4
 const data=image.data
 let dull=0,colour=0,hot=0
 for(let i=0;i<w*h;i++){
  const X=x+i%w-cx,Y=y+(i/w|0)-cy,u=(X*c+Y*s)/W,v=(Y*c-X*s)/H
  const a=A[i]=tall?v:u,d=D[i]=tall?u:v
  const j=offset(i),R=data[j],G=data[j+1],B=data[j+2]
  gray[i]=Math.round(.299*R+.587*G+.114*B)
  if(Math.abs(a)<.435&&Math.abs(d)<.30){
   centre.push(gray[i]);red.push(R-G)
   if(R>232&&R-G>75&&R-B>60)hot++
   const delta=Math.max(R,G,B)-Math.min(R,G,B)
   if(delta<25)dull++
   if(delta>38)colour++
  }
  if(Math.abs(a)<.47&&Math.abs(d)>.39&&Math.abs(d)<.49)rim.push(gray[i])
 }
 if(centre.length<15||!rim.length)return fallback
 for(const list of [centre,rim,red])list.sort((a,b)=>a-b)
 const lo=quantile(centre,.04),hi=quantile(centre,.96),mid=(lo+hi)/2
 if(hi-lo<14)return fallback
 let light=quantile(rim,.5)<mid||lo<18&&quantile(centre,.5)<lo+.25*(hi-lo)
 if(tall)light=quantile(centre,.5)<mid
 const glow=hot>centre.length*.055&&quantile(rim,.5)<130&&quantile(centre,.5)<145
 if(glow)light=true
 const metallic=light&&!glow&&quantile(red,.5)>65&&hi-lo>65
 const decal=dull>.16*centre.length&&colour>.21*centre.length&&hi>140&&!glow&&quantile(rim,.9)-quantile(rim,.1)>90
 if(decal)light=true
 const oversized=light&&quantile(rim,.5)>mid&&!decal&&!glow
 const raw=new Uint8Array(w*h),ink=new Uint8Array(w*h)
 const wide=!light&&!tall&&W>1.6*H&&hi>160&&H>90
 for(let i=0;i<w*h;i++){
  if(Math.abs(A[i])>.56||Math.abs(D[i])>(wide?1.18:.59))continue
  const j=offset(i),g=gray[i],r=data[j],a=data[j+1],b=data[j+2]
  raw[i]=+(glow?r>158&&r-a>46&&r-b>35:decal?Math.max(r,a,b)-Math.min(r,a,b)<28&&g>mid+7:metallic?g>lo+(hi-lo)*.34||g<lo-10:light?g>mid&&g<=hi+50:g<mid)
 }
 let groups=0
 components(oversized?dilate(dilate(raw,w,h,1,true),w,h,1):raw.slice(),w,h,ids=>{
  if(ids.length<Math.max(2,minor*minor*.0005))return
  let a=0,d=0,l=w,t=h,r=0,b=0
  for(const i of ids){
   a+=A[i];d+=D[i]
   const X=i%w,Y=(i/w)|0
   l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y)
  }
  a=Math.abs(a/ids.length);d=Math.abs(d/ids.length)
  const bw=r-l+1,bh=b-t+1,span=tall?bw/W:bh/H
  if(a>.5||d>(decal?.50:.46)||span<.07)return
  if(oversized&&(d>.35||bw>W*.6||span>.8||span<.14))return
  if(!tall&&((bh>1.08*H&&bw>W&&!glow)||(a>.47&&d>.3&&!decal)))return
  if(span>1.05&&(ids.length/(bw*bh)>.91||light&&!glow&&!decal))return
  for(const i of ids)ink[i]=1
  groups++
 })
 if(glow)for(let i=0;i<raw.length;i++)if(Math.abs(D[i])<.54&&Math.abs(A[i])<.54&&raw[i])ink[i]=1
 if(!groups&&!glow)return fallback
 const indices=[]
 let start=1,end=-1,low=2,high=-2
 for(let i=0;i<ink.length;i++){
  if(!light&&!tall&&H<72&&raw[i]&&Math.abs(A[i])<.475&&Math.abs(D[i])<.46)ink[i]=1
  if(!ink[i])continue
  indices.push(i)
  start=Math.min(start,A[i]);end=Math.max(end,A[i]);low=Math.min(low,D[i]);high=Math.max(high,D[i])
 }
 if(end-start<.54||indices.length>.65*W*H)return fallback
 const script=wide&&high-low>1.32&&indices.length<.18*W*H
 const inner=dilate(ink,w,h,1,true)
 let sample=indices.filter(i=>inner[i])
 if(sample.length<.22*indices.length)sample=indices
 if(glow||metallic)sample=indices.sort((a,b)=>gray[b]-gray[a]).slice(0,Math.ceil(indices.length*.19))
 const color='#'+[0,1,2].map(k=>quantile(sample.map(i=>data[offset(i)+k]).sort((a,b)=>a-b),tall&&!light?.15:.5).toString(16).padStart(2,'0')).join('')
 const radius=Math.min(11,Math.max(2,Math.round(minor*(glow||metallic?.06:.031))))
 let mask=dilate(ink,w,h,radius)
 let L=w,T=h,R=0,B=0
 for(let i=0;i<mask.length;i++)if(mask[i]){
  if(!script&&Math.abs(D[i])>(tall?.51:decal?.66:.55)){mask[i]=0;continue}
  const X=i%w,Y=(i/w)|0
  L=Math.min(L,X);T=Math.min(T,Y);R=Math.max(R,X+1);B=Math.max(B,Y+1)
 }
 if(R-L<5||B-T<5)return fallback
 const runs=[]
 let on=0,n=0
 for(let j=T;j<B;j++)for(let i=L;i<R;i++,n++)if(mask[j*w+i]!==on){runs.push(n);on=1-on}
 if(on)runs.push(n)
 if(runs.length>18000)return fallback
 const inkWidth=Math.max(1,Math.round((tall?high-low:end-start)*W)),inkHeight=Math.max(1,Math.round((tall?end-start:high-low)*H))
 return {x:x+L,y:y+T,w:R-L,h:B-T,angle:fallback.angle,color,runs,inkWidth,inkHeight,
  script,loose:oversized,density:indices.length/(inkWidth*inkHeight),effect:glow?'neon':metallic?'relief':'plain'}
}
