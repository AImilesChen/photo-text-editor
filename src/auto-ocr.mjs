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
// Look for missed lines sharing a centred label's ink and writing angle.
// Project matching pixels along the baseline, keeping the bounds in original
// image coordinates for editing and a rotated rectangle for the local reader.
function alignedLines({width:W,height:H,data:d},boxes){
 if(!boxes.length||boxes.length>3||W*H<40000)return []
 const anchor=boxes.find(b=>b.w>=.09*W&&b.w<=.52*W&&b.w>=3*b.h&&b.h>=10&&
  Math.abs(b.x+b.w/2-W/2)<.13*W&&Math.abs(b.angle||0)<=15&&/[A-Za-z]{3}/.test(b.text))
 if(!anchor)return []
 const {x,y,w,h}=anchor,ox=x+w/2,oy=y+h/2
 const luma=i=>.3*d[i]+.6*d[i+1]+.1*d[i+2]
 const points=[],step=Math.max(1,Math.floor(Math.sqrt(w*h/10000)))
 for(let j=y;j<y+h;j+=step)for(let i=x;i<x+w;i+=step){
  const p=4*(j*W+i)
  if(d[p+3]>180)points.push({i,j,p,L:luma(p)})
 }
 if(points.length<100)return []
 points.sort((a,b)=>a.L-b.L)
 const q=f=>points[Math.floor(points.length*f)]
 const paper=q(.65).L,ink=q(.08).L
 if(paper-ink<80||q(.9).L-paper>40)return []
 let xx=0,xy=0
 for(const pt of points){
  if(pt.L>(paper+ink)/2)break
  xx+=(pt.i-ox)**2;xy+=(pt.i-ox)*(pt.j-oy)
 }
 let angle=anchor.angle||Math.round(Math.atan2(xy,xx)*180/Math.PI)
 if(Math.abs(angle)>15)return []
 // A short label may have an uneven distribution of tall and round letters.
 // Refine its slope by finding the narrowest projected strip of ink.
 if(!anchor.angle){
  const dark=points.filter(pt=>pt.L<(paper+ink)/2)
  let best=Infinity
  const guess=angle
  for(let a=guess-3;a<=guess+3;a++){
   const slope=Math.tan(a*Math.PI/180)
   const rows=dark.map(pt=>pt.j-pt.i*slope).sort((a,b)=>a-b)
   const score=rows[Math.floor(rows.length*.99)]-rows[Math.floor(rows.length*.01)]
   if(score<best){best=score;angle=a}
  }
 }
 const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
 const p=q(.06).p,r=d[p],g=d[p+1],b=d[p+2]
 const stride=Math.max(1,Math.floor(Math.max(W,H)/1250))
 const radius=Math.ceil(Math.hypot(W,H)/stride)
 const rows=new Array(2*radius+1)
 for(let j=0;j<H;j+=stride)for(let i=0;i<W;i+=stride){
  const k=4*(j*W+i)
  if(d[k+3]<180||Math.abs(d[k]-r)>53||Math.abs(d[k+1]-g)>53||Math.abs(d[k+2]-b)>53)continue
  const u=(i-ox)*c+(j-oy)*s,v=(j-oy)*c-(i-ox)*s
  if(Math.abs(u)>.39*W)continue
  const index=radius+Math.round(v/stride)
  const row=rows[index]??={l:u,r:u,x:i,y:j,right:i,bottom:j,count:0}
  row.l=Math.min(row.l,u);row.r=Math.max(row.r,u)
  row.x=Math.min(row.x,i);row.right=Math.max(row.right,i)
  row.y=Math.min(row.y,j);row.bottom=Math.max(row.bottom,j)
  row.count++
 }
 const bands=[]
 for(let i=0;i<rows.length;i++){
  const row=rows[i]
  if(!row||row.count<2)continue
  const v=(i-radius)*stride,last=bands.at(-1)
  if(!last||v-last.end>Math.max(3*stride,h*.16)){
   bands.push({...row,start:v,end:v});continue
  }
  last.end=v;last.count+=row.count
  for(const key of ['l','x','y'])last[key]=Math.min(last[key],row[key])
  for(const key of ['r','right','bottom'])last[key]=Math.max(last[key],row[key])
 }
 const found=[]
 for(const line of bands){
  const width=line.r-line.l+stride,height=line.end-line.start+stride
  const u=(line.l+line.r)/2,v=(line.start+line.end)/2
  const density=line.count*stride*stride/(width*height)
  if(height<Math.max(9,h*.32)||width<w*.55||width<1.65*height||
     Math.abs(u)>Math.max(width*.21,w*.23)||density<.045||density>.52)continue
  const pad=Math.ceil(2*stride)
  const left=Math.max(0,line.x-pad),top=Math.max(0,line.y-pad)
  const rect={x:left,y:top,w:Math.min(W,line.right+pad+1)-left,h:Math.min(H,line.bottom+pad+1)-top,angle}
  if(boxes.some(a=>overlaps(a,rect)))continue
  // A large, sparse title sharing a caption's colour and axis can
  // be a single connected stroke. Keep its location if OCR fails.
  const title=height>=2*h&&width>=w&&density>=.07&&density<=.34
  found.push({rect,cx:ox+u*c-v*s,cy:oy+u*s+v*c,width,height,title})
 }
 return found.sort((a,b)=>b.width-a.width).slice(0,3)
}

// Independent of OCR words and their colour. Use local contrast at a
// bounded resolution; both polarities can be present on the same page.
function componentLines({width:W,height:H,data},known){
 const k=Math.max(1,Math.max(W,H)/960)
 const w=Math.floor(W/k),h=Math.floor(H/k),stride=w+1
 const gray=new Uint8Array(w*h),sum=new Uint32Array(stride*(h+1))
 for(let y=0;y<h;y++){
  let row=0
  for(let x=0;x<w;x++){
   const i=4*(Math.floor((y+.5)*k)*W+Math.floor((x+.5)*k))
   const v=data[i+3]<128?255:(data[i]*77+data[i+1]*150+data[i+2]*29)>>8
   gray[y*w+x]=v
   row+=v;sum[(y+1)*stride+x+1]=row+sum[y*stride+x+1]
  }
 }
 const bits=new Uint8Array(w*h),radius=Math.min(24,Math.max(9,Math.round(Math.min(w,h)/24)))
 for(let y=1;y<h-1;y++){
  const t=Math.max(0,y-radius),b=Math.min(h,y+radius+1)
  for(let x=1;x<w-1;x++){
   const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1)
   const mean=(sum[b*stride+r]-sum[t*stride+r]-sum[b*stride+l]+sum[t*stride+l])/((r-l)*(b-t))
   const diff=gray[y*w+x]-mean
   bits[y*w+x]=diff>45?1:diff< -45?2:0
  }
 }
 const queue=new Int32Array(w*h),glyphs=[]
 for(let p=0;p<bits.length;p++){
  const sign=bits[p]
  if(!sign)continue
  let l=w,r=0,t=h,b=0,n=1,total=0
  bits[p]=0;queue[0]=p
  for(let j=0;j<n;j++){
   const i=queue[j],x=i%w,y=(i/w)|0
   total+=gray[i]
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   for(let m=i-w;m<=i+w;m+=w)for(let q=m-1;q<=m+1;q++){
    if(bits[q]===sign){bits[q]=0;queue[n++]=q}
   }
  }
  const gw=r-l+1,gh=b-t+1
  if(n<13||gh<9||gw<2||gh>h*.52||gw>w*.9||gw>gh*7||n<gw*gh*.07||n>gw*gh*.93)continue
  if(known.some(a=>l*k>=a.x-2&&t*k>=a.y-2&&r*k<=a.x+a.w+2&&b*k<=a.y+a.h+2))continue
  glyphs.push({l,r,t,b,h:gh,x:(l+r)/2,y:(t+b)/2,n,sign,tone:total/n})
  if(glyphs.length>1000)return []
 }
 // Join neighbours with similar height and ink. Use the fitted baseline
 // to separate adjacent rows, including sloping and off-centre headings.
 glyphs.sort((a,b)=>a.l-b.l)
 const used=new Set(),lines=[]
 for(const a of glyphs){
  if(used.has(a))continue
  const group=[a]
  let last=a,slope=0
  for(const g of glyphs){
   if(g.l>last.r+1.12*a.h)break
   if(g.l<=last.l||g.l<last.r-.18*a.h||used.has(g)||g.sign!==a.sign||
      Math.abs(g.tone-a.tone)>54||g.h<a.h*.54||g.h>a.h*1.68)continue
   const dx=g.x-a.x,dy=g.y-a.y
   if(Math.abs(dy-slope*dx)>(last===a ? .44 : .36)*a.h||Math.abs(dy)>.32*dx+.18*a.h)continue
   group.push(g);last=g;slope=Math.max(-.32,Math.min(.32,dy/dx))
  }
  if(group.length<3&&!(a.r-a.l>a.h*1.7&&a.h>=23&&a.n<(a.r-a.l)*a.h*.38))continue
  const x=a.l,r=last.r,t=Math.min(...group.map(g=>g.t)),b=Math.max(...group.map(g=>g.b))
  const width=r-x+1,angle=Math.round(Math.atan(slope)*180/Math.PI)
  const mid=(x+r)/2
  const top=Math.min(...group.map(g=>g.t-slope*(g.x-mid)))
  const base=Math.max(...group.map(g=>g.b-slope*(g.x-mid)))
  const height=base-top+1,density=group.reduce((v,g)=>v+g.n,0)/(width*height)
  if(width<height*1.55||width<37||density<.09||density>.65)continue
  const pad=Math.max(2,Math.ceil(height*.06))
  const left=Math.max(0,Math.floor((x-pad)*k)),y=Math.max(0,Math.floor((t-pad)*k))
  const rect={x:left,y,w:Math.min(W,Math.ceil((r+pad+1)*k))-left,
   h:Math.min(H,Math.ceil((b+pad+1)*k))-y,angle}
  if(known.some(v=>overlaps(v,rect))||lines.some(v=>overlaps(v.rect,rect)))continue
  for(const g of group)used.add(g)
  lines.push({rect,width:width*k,height:height*k,cx:(mid+.5)*k,cy:(top+base+1)*k/2,
   independent:true,light:a.sign===1,priority:width*height*Math.min(group.length,6)})
 }
 return lines.sort((a,b)=>b.priority-a.priority)
}

export function missedLines(image,boxes){
 if(image.width*image.height<40000||boxes.length>=96)return []
 const aligned=alignedLines(image,boxes)
 const more=componentLines(image,[...boxes,...aligned.map(a=>a.rect)])
 return [...aligned,...more].slice(0,Math.min(5,96-boxes.length))
}

// Two overlapping detections can own the same few letters. Require both
// a partial word at a space and matching geometry before removing that overlap.
function continuation(a,b){
 const left=a.text.trim(),right=b.text.trim()
 const last=left.split(/\s+/u).at(-1),first=right.split(/\s+/u)[0]
 const n=Math.min(last.length,first.length)
 if(!n||n>last.length*.8&&n>first.length*.8)return
 const prefix=last.length<first.length
 const shared=prefix?last:first
 if(!/^\p{L}[\p{L}\p{M}]*$/u.test(shared)||!left.endsWith(shared)||!right.startsWith(shared))return
 if(prefix?left===last:right===first)return
 const h=Math.min(a.h,b.h),overlap=a.x+a.w-b.x
 const angle=((a.angle||0)+(b.angle||0))/2
 if(overlap<h*.06||overlap>Math.min(a.w,b.w)*.68||b.x+b.w<=a.x+a.w||
    Math.max(a.h,b.h)>1.85*h||Math.abs(angle)>20||Math.abs((a.angle||0)-(b.angle||0))>10)return
 const dx=b.x+b.w/2-a.x-a.w/2,dy=b.y+b.h/2-a.y-a.h/2
 if(Math.abs(dy-dx*Math.tan(angle*Math.PI/180))>.35*h)return
 const expected=n*(a.w/left.length+b.w/right.length)/2
 if(overlap<expected*.32||overlap>expected*1.8+.12*h)return
 return left+right.slice(n)
}

// Rebase each mask on the wider selection. A run can cross several rows
// of the old box, so split it at each old row boundary before merging.
function mergedRuns(a,b,x,y,w,h){
 const mask=new Uint8Array(w*h)
 for(const part of [a,b])for(let i=0;i<part.runs.length;i+=2){
  let start=part.runs[i],end=part.runs[i+1]
  while(start<end){
   const col=start%part.w,len=Math.min(end-start,part.w-col)
   const offset=(part.y-y+Math.floor(start/part.w))*w+part.x-x+col
   mask.fill(1,offset,offset+len)
   start+=len
  }
 }
 const runs=[]
 let ink=0
 for(let i=0;i<mask.length;i++)if(mask[i]!==ink){ink=mask[i];runs.push(i)}
 if(ink)runs.push(mask.length)
 return runs
}

export function joinFragments(boxes){
 const rows=boxes.filter(b=>b.text?.trim()&&(b.conf==null||b.conf>=75)&&b.w>0&&b.h>0).sort((a,b)=>a.x-b.x)
 const removed=new Set(),merged=new Map()
 for(let i=0;i<rows.length;i++){
  const first=rows[i]
  if(removed.has(first))continue
  let a=first
  for(const b of rows.slice(i+1)){
   if(b.x>=a.x+a.w)break
   if(removed.has(b)||b.x<=a.x||!!b.runs!==!!a.runs||a.effect!==b.effect)continue
   const text=continuation(a,b)
   if(!text)continue
   const x=a.x,y=Math.min(a.y,b.y),w=b.x+b.w-x,h=Math.max(a.y+a.h,b.y+b.h)-y
   if(w*h>1500000||text.length>300)continue
   const runs=a.runs?mergedRuns(a,b,x,y,w,h):undefined
   if(runs?.length>18000)continue
   const angle=Math.round(((a.angle||0)+(b.angle||0))/2)
   const conf=a.conf==null||b.conf==null?null:Math.min(a.conf,b.conf)
   a={...a,x,y,w,h,text,angle,conf,runs,joined:true,readings:[],
    inkWidth:w,inkHeight:Math.max(a.inkHeight||a.h,b.inkHeight||b.h)}
   removed.add(b);merged.set(first,a)
  }
 }
 return removed.size?boxes.filter(b=>!removed.has(b)).map(b=>merged.get(b)||b):boxes
}

function overlaps(a,b){
 const span=(x,w,y,h)=>Math.max(0,Math.min(x+w,y+h)-Math.max(x,y))
 const intersection=span(a.x,a.w,b.x,b.w)*span(a.y,a.h,b.y,b.h)
 if(intersection<=.48*Math.min(area(a),area(b)))return false
 // Parallel slanted rows can have overlapping axis-aligned bounds.
 // Compare centres perpendicular to their common reading direction.
 if(Math.abs(a.angle-b.angle)<=6&&Math.abs(a.angle)>=12&&a.w>=a.h&&b.w>=b.h){
  const angle=(a.angle+b.angle)*Math.PI/360
  const dx=a.x+a.w/2-b.x-b.w/2,dy=a.y+a.h/2-b.y-b.h/2
  const distance=Math.abs(dy*Math.cos(angle)-dx*Math.sin(angle))
  if(distance>.38*Math.min(a.h,b.h))return false
 }
 return true
}

// Localisation and transcription have different failure modes. A clear
// multi-character stroke mask can still be edited when its spelling is
// uncertain. Never prefill a guess as the original text for these lines.
function reviewable(b){
 if(b.reviewRegion&&b.runs?.length>=32)return true
 const long=Math.max(b.w,b.h),short=Math.min(b.w,b.h)
 return b.conf<75&&b.runs?.length>=32&&long>=120&&short>=20&&
  long>=short*2.25&&b.density>.13&&b.density<.43
}
export function combineScans(quick,photo){
 const strong=joinFragments(photo).filter(b=>b.text?.trim()&&b.conf>=75)
 const picked=[]
 for(const line of strong.sort((a,b)=>b.conf-a.conf)){
  if(picked.some(b=>overlaps(line,b)))continue
  // A complete quick line can be preferable to a short photo fragment.
  if(quick.some(b=>b.conf>=80&&overlaps(line,b)&&b.w>line.w*1.8&&b.text.length>line.text.length*1.6))continue
  picked.push({...line,text:line.text.replace(/(\d%)(?=[A-Z]{2})/g,'$1 ').replace(/ \/([A-Z])/g,' / $1')})
 }
 const uncertain=[]
 for(const b of photo.filter(reviewable).sort((a,b)=>area(b)-area(a))){
  if([...picked,...uncertain,...quick.filter(q=>!b.reviewRegion||q.conf>=80)].some(other=>overlaps(b,other)))continue
  uncertain.push({...b,conf:0,text:'',readings:[],unread:true})
  if(uncertain.length===3)break
 }
 if(!picked.length&&!uncertain.length)return quick
 const extra=quick.filter(b=>![...picked,...uncertain].some(p=>overlaps(p,b)))
 return [...picked,...extra].sort((a,b)=>area(b)-area(a)).concat(uncertain)
}

// Recover the actual stroke envelope before suppressing uncertain OCR.
// The detector's rotated strip survives even when mask extraction kept
// only one word, or found the panel/background instead of the glyphs.
export function refineRow(image,b){
 const {width:W,height:H,data:d}=image
 const rect=b.detector
 if(!rect||b.joined||b.tube||b.effect==='arch'||b.surface||rect.score<.58)return b
 const {cx,cy,w,h,angle}=rect
 if(h<32||w<110||w<h*.85||w*h>650000)return b
 const c=Math.cos(angle),s=Math.sin(angle)
 const px=Math.min(110,h*.44),py=Math.min(90,h*.32)
 const dx=Math.abs(c)*(w/2+px)+Math.abs(s)*(h/2+py),dy=Math.abs(s)*(w/2+px)+Math.abs(c)*(h/2+py)
 const X=Math.max(0,Math.floor(cx-dx)),Y=Math.max(0,Math.floor(cy-dy))
 const cols=Math.min(W,Math.ceil(cx+dx))-X,rows=Math.min(H,Math.ceil(cy+dy))-Y
 if(cols*rows>1550000)return b
 const addr=i=>4*((Y+Math.floor(i/cols))*W+X+i%cols)
 const lum=p=>(d[p]*77+d[p+1]*150+d[p+2]*29)>>8
 const samples=[],hist=new Uint32Array(256)
 const step=Math.max(1,Math.ceil(Math.sqrt(w*h/15000)))
 for(let v=-h*.45;v<h*.45;v+=step)for(let u=-w*.48;u<w*.48;u+=step){
  const x=Math.floor(cx+c*u-s*v),y=Math.floor(cy+s*u+c*v)
  if(x<0||y<0||x>=W||y>=H)continue
  const p=(y*W+x)*4
  if(d[p+3]<180)continue
  hist[lum(p)]++;samples.push(p)
 }
 if(samples.length<80)return b
 function level(q){
  let n=0
  for(let j=0;j<256;j++)if((n+=hist[j])>=q*samples.length)return j
 }
 const low=level(.055),high=level(.945),mid=level(.5)
 if(high-low<39)return b
 const dark=mid-low>high-mid
 const anchor=parseInt(b.color?.slice(1)||'0',16)
 let rgb=[anchor>>16,anchor>>8&255,anchor&255]
 // A low-density mask on a bright decal can describe counters or
 // reflections. Use the detected white face before estimating polarity.
 const decal=b.runs&&b.density<.105&&b.w<w*.85&&Math.min(...rgb)>218&&high-mid>45
 const poor=!b.runs||b.density<.07||b.w<w*.74||b.conf<45
 if(poor&&!decal){
  const points=samples.filter(p=>dark?lum(p)<=low:lum(p)>=high)
  rgb=rgb.map((_,k)=>points.map(p=>d[p+k]).sort((a,b)=>a-b)[points.length>>1])
 }
 const [R,G,B]=rgb,spread=Math.max(...rgb)-Math.min(...rgb)
 const diff=Math.abs((R*.3+G*.59+B*.11)-mid)
 if(diff<30&&spread<55)return b
 const tol=decal?38:Math.max(23,Math.min(72,Math.max(diff,spread)*.46))
 // A thin stroke on a uniform pale background can change colour
 // along its length (ink, wood or foil). Follow contrast in that case.
 const pale=b.conf<45&&b.texture<29&&mid>=160&&mid-low>=75&&high-mid<29
 const blueInk=B>R+56&&B>G+34
 const bits=new Uint8Array(cols*rows),queue=new Int32Array(bits.length)
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=X+i-cx,y=Y+j-cy
  if(Math.abs(x*c+y*s)>w/2+px||Math.abs(y*c-x*s)>(decal?h*.54:h/2+py))continue
  const p=addr(j*cols+i)
  if(d[p+3]<180)continue
  const blue=blueInk&&d[p+2]>d[p]+24&&d[p+2]>d[p+1]+13&&d[p+2]>B*.26
  if(blue||pale&&lum(p)<mid-Math.max(40,(mid-low)*.32)||Math.max(Math.abs(d[p]-R),Math.abs(d[p+1]-G),Math.abs(d[p+2]-B))<=tol)bits[j*cols+i]=1
 }
 let L=cols,T=rows,U=0,V=0,mass=0,parts=0,umin=Infinity,umax=-Infinity,vmin=Infinity,vmax=-Infinity
 for(let a=0;a<bits.length;a++){
  if(bits[a]!==1)continue
  let n=1,inside=0,l=Infinity,r=-Infinity,t=Infinity,z=-Infinity
  queue[0]=a;bits[a]=0
  for(let j=0;j<n;j++){
   const i=queue[j],x=i%cols,y=Math.floor(i/cols)
   const u=(x+X-cx)*c+(y+Y-cy)*s,v=(y+Y-cy)*c-(x+X-cx)*s
   l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);z=Math.max(z,v)
   if(Math.abs(u)<w*.51&&Math.abs(v)<h*.51)inside++
   for(let yy=Math.max(0,y-1);yy<=Math.min(y+1,rows-1);yy++)
    for(let xx=Math.max(0,x-1);xx<=Math.min(x+1,cols-1);xx++){
     const k=yy*cols+xx
     if(bits[k]===1){bits[k]=0;queue[n++]=k}
    }
  }
  // A frame connected to an outer stripe can wrap around a whole sign.
  if(decal&&(z-t<h*.24||z<-.27*h||t>.27*h))continue
  if(r-l>w*.91&&(r-l>w*1.08||z-t>h*1.07)&&h>110)continue
  const detached=n>=Math.max(12,h*h*.002)&&Math.max(r-l,z-t)<h*.38&&Math.abs((l+r)/2)<w*.5&&Math.abs((t+z)/2)<h*.73
  if((r-l>w*.44&&Math.abs((z+t)/2)>h*.31&&z-t<h*.46)||
     (r-l>w*.87&&h>160&&Math.abs((z+t)/2)>h*.28)||
     (z-t<h*.20&&Math.abs((z+t)/2)>h*.50&&!blueInk)||
     n<Math.max(8,h*h*.0009)||(!detached&&inside<n*.28)||z-t>h*1.48||
     r-l>w*.56&&z-t<h*.11||(!detached&&(z<-.47*h||t>.47*h)))continue
  for(let j=0;j<n;j++){
   const i=queue[j],x=i%cols,y=Math.floor(i/cols)
   L=Math.min(L,x);U=Math.max(U,x);T=Math.min(T,y);V=Math.max(V,y);bits[i]=2
  }
  mass+=n;parts++;umin=Math.min(umin,l);umax=Math.max(umax,r);vmin=Math.min(vmin,t);vmax=Math.max(vmax,z)
 }
 const iw=umax-umin+1,ih=vmax-vmin+1,density=mass/(iw*ih)
 if(!parts||density<.04||density>.62||iw<w*.57||ih<h*.43||ih>h*1.52||iw>w*1.28)return b
 const compact=h>=95&&w<2.15*h&&b.conf<55
 const extend=b.w<w*.76||b.h<h*.68||b.w>1.19*(U-L+1)||b.h>1.23*(V-T+1)
 const accents=(Y+T<b.y-3||Y+V>b.y+b.h+3)&&spread>45&&ih>h*.85
 if(!compact&&!extend&&!accents&&!(poor&&b.conf<50)&&!(b.runs&&b.texture>48&&spread>=80&&ih<=h*1.09))return b
 if(iw<w*.78&&!compact&&!extend||ih>h*1.18&&!compact&&!blueInk||!b.text&&density<.09)return b
 const margin=Math.max(2,Math.min(7,Math.round(h*.028)))
 L=Math.max(0,L-margin);T=Math.max(0,T-margin);U=Math.min(cols-1,U+margin);V=Math.min(rows-1,V+margin)
 const runs=[]
 let index=0,on=false
 for(let j=T;j<=V;j++)for(let i=L;i<=U;i++,index++){
  const v=bits[j*cols+i]===2
  if(v!==on){runs.push(index);on=v}
 }
 if(on)runs.push(index)
 if(runs.length>14000)return b
 const color='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
 return {...b,x:X+L,y:Y+T,w:U-L+1,h:V-T+1,inkWidth:iw,inkHeight:ih,density,color,
  effect:b.effect==='relief'&&spread<32?'plain':b.effect,
  runs,grow:margin,refined:true,script:b.script||density<.17&&b.texture<40&&h>=65&&/[a-z]/.test(b.text),
  reviewRegion:compact||b.conf<50&&rect.score>.8&&w>h*2&&density>.13,
  localScript:compact&&density>.22&&parts<=8?'ara':!b.text&&rect.score>.8&&density>.17&&w>2.6*h&&w<8*h?'kor':null}
}

// A connected descender can pull the next OCR mask into the previous
// line. Split only at a sustained dip in ink between two distinct rows.
// Work in image coordinates before creating editable bounds or fitting type.
export function separateRows({data,width},boxes){
 const limits=new Map()
 const eligible=b=>b.color&&b.w>=b.h&&b.h>=16&&Math.abs(b.angle||0)<=3&&
  !b.tube&&!b.surface&&!b.display&&(!b.effect||b.effect==='plain')
 const rows=boxes.filter(eligible).sort((a,b)=>a.y-b.y)
 const rgb=b=>{
  const n=parseInt(b.color.slice(1),16)
  return [n>>16,n>>8&255,n&255]
 }
 let budget=2000000
 for(let i=0;i<rows.length&&budget>0;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i],b=rows[j],overlap=a.y+a.h-b.y
  if(overlap<=0)break
  const left=Math.max(a.x,b.x),right=Math.min(a.x+a.w,b.x+b.w)
  if(overlap>.46*Math.min(a.h,b.h)||right-left<.5*Math.min(a.w,b.w))continue
  const start=Math.floor(a.y+a.h/2),end=Math.floor(b.y+b.h/2)
  const n=end-start,step=Math.max(1,Math.ceil((right-left)/512))
  if((budget-=n*Math.ceil((right-left)/step))<0)break
  const colors=[rgb(a),rgb(b)],profile=new Uint16Array(n)
  for(let y=0;y<n;y++)for(let x=left;x<right;x+=step){
   const p=((start+y)*width+x)*4
   if(data[p+3]>=180&&colors.some(([r,g,b])=>
    Math.max(Math.abs(data[p]-r),Math.abs(data[p+1]-g),Math.abs(data[p+2]-b))<48))profile[y]++
  }
  const lo=Math.max(1,Math.floor(a.h*.13)),hi=n-Math.max(1,Math.floor(b.h*.13))
  const upper=Math.max(...profile.subarray(0,lo)),lower=Math.max(...profile.subarray(hi))
  const peak=Math.min(upper,lower)
  if(peak<Math.max(5,(right-left)/step*.07))continue
  let split=lo
  for(let k=lo;k<hi;k++)if(profile[k]<profile[split])split=k
  if(profile[split]>.15*peak)continue
  let top=split,bottom=split
  while(top>lo&&profile[top-1]<upper*.25)top--
  while(bottom<hi&&profile[bottom]<lower*.25)bottom++
  if(bottom-top<Math.max(2,.04*Math.min(a.h,b.h)))continue
  // A hard step identifies a new line even when a thin connecting
  // stroke crosses the gap. Leave soft, ambiguous transitions alone.
  if(top>lo&&profile[top-1]-profile[top]>=upper*.22&&start+bottom<=a.y+a.h){
   const bound=limits.get(a)||{}
   bound.bottom=Math.min(bound.bottom??Infinity,start+top)
   limits.set(a,bound)
  }
  if(bottom<hi&&profile[bottom]-profile[bottom-1]>=lower*.22&&start+top>=b.y){
   const bound=limits.get(b)||{}
   bound.top=Math.max(bound.top??0,start+bottom)
   limits.set(b,bound)
  }
 }
 return boxes.map(b=>{
  const clip=limits.get(b)
  if(!clip)return b
  const y=clip.top??b.y,h=(clip.bottom??b.y+b.h)-y
  if(h<b.h*.5)return b
  const row={...b,y,h,rowClip:clip,inkHeight:Math.min(b.inkHeight||h,h)}
  if(b.runs){
   const offset=(y-b.y)*b.w,runs=[]
   let mass=0
   for(let k=0;k<b.runs.length;k+=2){
    const from=Math.max(0,b.runs[k]-offset),to=Math.min(h*b.w,b.runs[k+1]-offset)
    if(to>from){runs.push(from,to);mass+=to-from}
   }
   if(!mass)return b
   row.runs=runs
   row.density=mass/(h*b.w)
  }
  return row
 })
}
