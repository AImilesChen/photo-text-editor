import {matchFont,inkFrame} from './font-match.mjs'
import {displayStyle} from './display-type.mjs'
const east=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
const arabic=/[\p{Script=Arabic}\p{Script=Hebrew}]/u
const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'})
const chars=s=>Array.from(segmenter.segment(s),v=>v.segment)
export function direction(b){
 if(b.flow && b.flow!=='auto')return b.flow
 const s=b.value.trim()||b.text||''
 if(arabic.test(s))return 'rtl'
 if(b.h>2.6*b.w&&/^[A-Z0-9]{3,12}$/.test(b.text||'')&&/^[A-Za-z0-9]{2,16}$/.test(s))return 'vertical'
 if(east.test(s)&&b.h>1.5*b.w&&!s.includes('\n'))return 'vertical'
 return 'ltr'
}
export function partsFor(b){
 const mode=direction(b)
 const parts=b.value.split('\n')
 if(mode==='vertical')return parts.flatMap(chars)
 if(mode==='reverse')return parts.map(s=>chars(s).reverse().join(''))
 return parts
}

export function detected(b){
 return b.runs && b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])
}

// OCR rectangles also enclose the empty corners of slanted words. Measure
// ink perpendicular to the baseline, discarding isolated specks at both ends.
function originalHeight(b,image){
 if(!b.text.trim()||b.w<b.h||b.effect!=='plain'||Math.abs(b.angle)>40)return
 const angle=b.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 const rows=new Uint32Array(Math.ceil(b.h*c+b.w*Math.abs(s))+2)
 const rgb=parseInt(b.color.slice(1),16),r=rgb>>16,g=(rgb>>8)&255,blue=rgb&255
 const step=Math.max(1,Math.ceil(Math.sqrt(b.w*b.h/250000)))
 let total=0
 for(let y=0;y<b.h;y+=step)for(let x=0;x<b.w;x+=step){
  const i=4*((b.y+y)*image.width+b.x+x),d=image.data
  if(d[i+3]<128||Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-blue))>56)continue
  rows[Math.floor((y-b.h/2)*c-(x-b.w/2)*s+rows.length/2)]++
  total++
 }
 if(total<24)return
 let lo=0,hi=rows.length-1,left=total*.005,right=left
 while(rows[lo]<=left)left-=rows[lo++]
 while(rows[hi]<=right)right-=rows[hi--]
 const height=hi-lo+1
 if(height>=5&&height<=b.h&&total*step*step<.8*height*b.w)return height
}

// Estimate any extra tracking from the original heading, never from the
// length of its replacement. Leave short, cursive and mixed-script lines alone.
function headingSpacing(b){
 if(!b.sourceHeight||b.text.length<6||!/[A-Z]/.test(b.text)||!/^[-A-Z0-9 ×·&./]+$/.test(b.text))return
 const ctx=document.createElement('canvas').getContext('2d')
 ctx.font=b.weight+' 100px "'+b.font+'", sans-serif'
 const m=ctx.measureText(b.text)
 const target=(b.inkWidth||b.w)*(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)/b.sourceHeight
 const extra=(target-m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/(b.text.length-1)
 if(extra>1&&extra<=30)b.tracking=Math.round(extra)
}

// Find the actual ink and the spaces between glyphs on short, flat labels.
// OCR often drops gaps around numbers and punctuation. Only recover them
// when each non-space character has its own visible column run.
function readCaption(b,image){
 const text=b.text.replace(/ /g,'')
 if(b.angle||b.effect!=='plain'||b.h>48||b.w<3*b.h||b.h<10||
    !/^[A-Z0-9.·&/:-]{5,36}$/.test(text)||!/[A-Z]/.test(text))return
 const rgb=parseInt(b.color.slice(1),16),d=image.data
 const delta=p=>Math.max(Math.abs(d[p]-(rgb>>16)),Math.abs(d[p+1]-(rgb>>8&255)),Math.abs(d[p+2]-(rgb&255)))
 const border=[]
 for(let x=b.x;x<b.x+b.w;x++){
  for(const y of [b.y,b.y+b.h-1])border.push(delta(4*(y*image.width+x)))
 }
 const limit=border.sort((a,b)=>a-b)[b.w]*.48
 if(limit<42)return
 const runs=[]
 let top=b.h,bottom=0,ink=0
 for(let x=0;x<b.w;x++){
  for(let y=0;y<b.h;y++){
   const p=4*((b.y+y)*image.width+b.x+x)
   if(d[p+3]<128||delta(p)>limit)continue
   ink++
   if(!runs.length||runs.at(-1).end<x-1)runs.push({start:x,end:x})
   else runs.at(-1).end=x
   top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
 }
 const h=bottom-top+1
 if(runs.length!==text.length||h<10||h>34)return
 const gaps=runs.slice(1).map((r,i)=>r.start-runs[i].end-1)
 const typical=[...gaps].sort((a,b)=>a-b)[gaps.length>>1]
 const breaks=gaps.map(gap=>gap>=typical+h*.19)
 const sample=Array.from(text,(ch,i)=>(breaks[i-1]?' ':'')+ch).join('')
 const w=runs.at(-1).end-runs[0].start+1
 const density=ink/(h*runs.reduce((sum,r)=>sum+r.end-r.start+1,0))
 return {sample,w,h,density,dx:runs[0].start+(w-b.w)/2,dy:top+(h-b.h)/2}
}

function captionText(sample,value){
 const compact=value.replace(/ /g,'')
 if(!/\d/.test(sample)||sample.replace(/ /g,'').replace(/\d/g,'#')!==compact.replace(/\d/g,'#'))return value
 // Restore visual gaps only for number substitutions in the same pattern.
 let i=0
 const spaced=sample.replace(/[^ ]/g,()=>compact[i++])
 return spaced.length>value.length?spaced:value
}

// Render local font candidates against a normalized sample of the detected lettering.
// Only run for the line currently being edited.
export function suggest(b,image,force=false){
 if(!force&&b.conf===undefined&&!b.runs&&!/[\p{Script=Arabic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(b.text))return
 if((b.conf!==undefined||force)&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])){
  const style=displayStyle(b,image)
  if(style){
   const {font,weight,tracking}=style
   const alternate=font==='Lobster'?'Pacifico':['Pacifico','Great Vibes','Caveat'].includes(font)?'Lobster':font==='DM Sans'?'Arial':'DM Sans'
   Object.assign(b,style,{size:100,variants:[{font,weight,tracking},{font:alternate,weight,tracking}]})
   return
  }
  delete b.display
  b.caption=readCaption(b,image)
  if(!b.caption&&!b.display&&b.effect==='plain'&&!b.userColor){
   const glow=lightStyle(b,image)
   if(glow)Object.assign(b,glow)
  }
  b.frame=inkFrame(b,image)
  b.sourceHeight=b.caption?.h||b.frame?.h||originalHeight(b,image)
  if(b.inkHeight&&b.sourceHeight>b.inkHeight*1.1&&east.test(b.text))
   b.sourceHeight=b.inkHeight
  if(b.sourceHeight&&!b.runs)b.inkHeight=b.sourceHeight
  if(!force&&b.sourceHeight&&b.runs)b.size=100
 }
 const label=b.caption
 b.variants=matchFont(label?{...b,x:b.x+b.w/2+label.dx-label.w/2,y:b.y+b.h/2+label.dy-label.h/2,
  w:label.w,h:label.h,inkWidth:label.w,sourceHeight:label.h-1,text:label.sample}:b,image)
 if(!b.variants.length){headingSpacing(b);return}
 // Connected rows can bias the spacing estimate. Keep adjacent
 // capitals distinct even when the original face could not be matched.
 if(b.rowClip&&/^[A-Z0-9 ]+$/.test(b.text))
  for(const face of b.variants)face.tracking=Math.max(3,face.tracking)
 const {font,weight,tracking}=b.variants[0]
 Object.assign(b,{font,weight,tracking})
 if(label){
  // Background texture in tiny counters can make a normal bold face
  // score as black. Keep heavy weights for genuinely solid lettering.
  if(label.density<.67&&+weight>=850)b.weight='700'
  b.tracking=Math.max(0,tracking)
  Object.assign(b.variants[0],{weight:b.weight,tracking:b.tracking})
 }
 if(!label&&b.sourceHeight<=30&&b.w>12*b.sourceHeight&&tracking>=15&&+weight>700&&/^[A-Z0-9 ·&./-]{6,}$/.test(b.text)){
  b.weight='700'
  headingSpacing(b)
 }
 if(b.joined&&b.effect==='neon')b.size=88
 if(b.surface==='panel'){b.shadow=Math.min(8,Math.round(b.h*.04));b.outline=1;b.edge='#44232a'}
 if(b.loose)b.dy=-Math.round(b.h*.07)
 if(b.effect==='plain'&&b.density<.21&&/[a-z]/.test(b.text)&&!b.script&&['Caveat','Ink Free','Segoe Print'].includes(font))b.effect='chalk'
}

export function layout(ctx,b){
 const parts=partsFor(b),mode=direction(b)
 const stack=mode==='vertical'||(parts.length>1&&parts.every(s=>chars(s).length===1))
 const font=size=>b.weight+' '+size+'px "'+b.font+'", sans-serif'
 const auto=detected(b)
 let w=auto?Math.min(b.w,b.inkWidth||b.w):b.w
 let h=auto?Math.min(b.h,b.inkHeight||b.h):b.h
 const display=b.effect==='plain'&&b.display&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.display:null
 if(display){w=display.w;h=display.h}
 const frame=b.frame&&b.effect==='plain'&&b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.frame:null
 if(frame)w=frame.w
 const label=b.caption&&mode==='ltr'&&parts.length===1&&b.effect==='plain'&&
  b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.caption:null
 if(label){w=label.w;parts[0]=captionText(label.sample,parts[0])}
 ctx.save()
 ctx.direction=mode==='rtl'?'rtl':'ltr'
 ctx.font=font(100)
 ctx.letterSpacing=(b.tracking||0)+'px'
 ctx.textAlign='center'
 const probe=ctx.measureText(/[A-Za-z]/.test(b.value)?'Hh':parts[0])
 const cap=Math.max(1,probe.actualBoundingBoxAscent+(mode==='rtl'||east.test(b.value)?probe.actualBoundingBoxDescent:0))
 const metrics=parts.map(s=>ctx.measureText(s))
 let inkW=Math.max(1,...metrics.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight))
 const inkH=Math.max(68,...metrics.map(m=>m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
 const leading=Math.max(106,inkH+8)
 let heightFit=100*h/(inkH+leading*(parts.length-1))
 if(!display&&b.sourceHeight&&parts.length===1&&mode==='ltr'&&b.effect==='plain'&&
    b.bounds.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])){
  // Match the source font scale, so descenders in a new word do not
  // shrink the body of lowercase letters replacing a capitalized heading.
  const m=ctx.measureText(b.text)
  const sourceInk=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
  const reference=sourceInk>=45&&sourceInk<=140?sourceInk:inkH
  heightFit=Math.min(100*b.sourceHeight/reference,100*b.h/inkH)
 }
 if(label&&/^[A-Z0-9 .·/-]+$/.test(parts[0]))heightFit=100*label.h/inkH
 let tracking=b.tracking||0
 if(label&&tracking>0&&tracking===b.variants?.[0]?.tracking&&parts[0].length>1){
  // Spend excess spacing before reducing the visible height of the letters.
  const excess=inkW-(tracking>=15?106:100)*w/heightFit
  if(excess>0){
   tracking=Math.max(0,tracking-excess/(parts[0].length-1))
   ctx.letterSpacing=tracking+'px'
   const m=ctx.measureText(parts[0])
   inkW=m.actualBoundingBoxLeft+m.actualBoundingBoxRight
  }
 }
 // Allow modest horizontal compression before reducing a matched
 // type size. A shorter line keeps its natural width and original height.
 const matched=frame&&parts.length===1&&!stack&&mode==='ltr'&&!display&&!label
 if(matched&&tracking>0&&tracking===b.variants?.[0]?.tracking&&chars(parts[0]).length>1){
  const excess=inkW-100*w/heightFit
  if(excess>0){
   tracking=Math.max(0,tracking-excess/(chars(parts[0]).length-1))
   ctx.letterSpacing=tracking+'px'
   const m=ctx.measureText(parts[0])
   inkW=m.actualBoundingBoxLeft+m.actualBoundingBoxRight
  }
 }
 const widthLimit=matched?120:display?118:label||frame?106:100
 const fit=Math.min(widthLimit*w/inkW,heightFit)
 let size=b.renderSize??Math.max(1,fit*b.size/100)
 let shiftY=0
 // A different font or a heavier alternative can close the last few
 // pixels of clearance. Reserve the stroke width on the crowded side.
 if(b.rowClip&&!display&&!label&&parts.length===1&&b.size<=100&&
    b.bounds?.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])){
  const pad=Math.max(2,Math.round(b.h*.045))
  const top=b.rowClip.top!=null?pad:0,bottom=b.rowClip.bottom!=null?pad:0
  size=Math.min(size,100*Math.max(1,b.h-top-bottom-2*(b.outline||0))/inkH)
  shiftY=(top-bottom)/2-(frame?.dy||0)
 }
 const scaleX=b.renderSize||display||label||frame?Math.min(1,w*b.size/size/inkW):1
 ctx.restore()
 return {parts,cap,shiftY,width:inkW*size/100,font:font(size),line:size*leading/100,fit,size,w,stack,mode,scaleX,display,origin:display||label||frame,tracking}
}
export function typeset(ctx,b){
 const {parts,font,line,size,w,mode,scaleX,display,origin,tracking,shiftY}=layout(ctx,b)
 ctx.save();ctx.font=font;ctx.letterSpacing=tracking*size/100+'px';ctx.fillStyle=b.color;ctx.textAlign='center';ctx.textBaseline='alphabetic'
 ctx.direction=mode==='rtl'?'rtl':'ltr'
 ctx.translate(b.x+b.w/2+b.dx+(origin?.dx||0),b.y+b.h/2+b.dy+shiftY+(origin?.dy||0));ctx.rotate(b.angle*Math.PI/180)
 ctx.scale(scaleX,1)
 parts.forEach((s,i)=>{
  const m=ctx.measureText(s),L=m.actualBoundingBoxLeft,R=m.actualBoundingBoxRight
  const x=b.align==='left'?-w/(2*scaleX)+L:b.align==='right'?w/(2*scaleX)-R:(L-R)/2
  const y=(i-(parts.length-1)/2)*line+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
  ctx.save()
  ctx.globalAlpha=(b.opacity??100)/100
  if(display){
   const {edge,rim,inner,outer,sx,sy}=display
   ctx.lineJoin='round'
   const layer=(color,r,dx=0,dy=0)=>{
    ctx.strokeStyle=ctx.fillStyle=color
    ctx.lineWidth=2*r
    ctx.strokeText(s,x+dx,y+dy)
    ctx.fillText(s,x+dx,y+dy)
   }
   const angle=b.angle*Math.PI/180,c=Math.cos(angle),t=Math.sin(angle)
   if(sx||sy)layer(edge,outer+inner/2,(sx*c+sy*t)/scaleX,sy*c-sx*t)
   layer(rim,outer)
   layer(edge,inner)
   ctx.fillStyle=b.color
  }
  if(b.outline){
   ctx.strokeStyle=b.edge||'#000000';ctx.lineWidth=b.outline*2;ctx.lineJoin='round'
   ctx.strokeText(s,x,y)
  }
  if(b.shadow){
   ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=b.shadow*1.5
   ctx.shadowOffsetX=b.shadow*.6;ctx.shadowOffsetY=b.shadow
  }
  if(b.effect==='arch'&&mode==='ltr'&&parts.length===1&&/^[A-Z0-9 .'-]{2,50}$/.test(s)){
   const letters=chars(s),widths=letters.map(ch=>ctx.measureText(ch).width)
   const total=widths.reduce((a,b)=>a+b,0)||1
   const scale=Math.min(w/total,b.size/100)
   const height=Math.min(b.h,b.inkHeight||b.h)*b.size/100
   let at=b.align==='left'?-w/2:b.align==='right'?w/2-total*scale:-total*scale/2
   for(let j=0;j<letters.length;j++){
    const step=widths[j]*scale,centre=at+step/2
    const u=Math.min(1,Math.abs(centre*2/w))
    const peak=1-(b.arc??.32)*(1-u*u)
    ctx.save();ctx.translate(centre,-height/2)
    ctx.scale(scale,height*peak/Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
    ctx.fillText(letters[j],0,m.actualBoundingBoxAscent)
    ctx.restore();at+=step
   }
   ctx.restore();return
  }
  if(b.effect==='neon'&&b.halo){
   ctx.shadowColor=b.halo;ctx.shadowBlur=Math.min(48,size*.15)
   ctx.strokeStyle=b.color;ctx.lineJoin='round'
   ctx.lineWidth=Math.max(1.5,size*(b.hollow?.026:.012))
   ctx.strokeText(s,x,y);ctx.strokeText(s,x,y)
   if(b.hollow){ctx.restore();return}
  }else if(b.effect==='neon'){
   ctx.shadowColor=b.tube||'#ff122d';ctx.shadowBlur=Math.min(54,size*.16);ctx.strokeStyle=b.tube||'#ff163d'
   ctx.lineWidth=size*(east.test(s)?.018:.046);ctx.lineJoin='round';ctx.strokeText(s,x,y);ctx.strokeText(s,x,y)
   ctx.shadowColor=b.tube?'#50caff':'#ff8191';ctx.shadowBlur=Math.min(20,size*.05)
   if(east.test(s)){
    ctx.strokeStyle=b.color;ctx.lineWidth=Math.max(1,size*.014)
    ctx.strokeText(s,x,y);ctx.restore();return
   }
  }else if(b.effect==='relief'){
   ctx.shadowColor='#240a04';ctx.shadowBlur=Math.min(12,size*.03)
   ctx.shadowOffsetX=-size*.022;ctx.shadowOffsetY=size*.036
   const g=ctx.createLinearGradient(0,y-size*.8,0,y)
   for(const [n,c] of [[0,b.color],[.2,'#fff3c2'],[.44,'#b36c27'],[.58,b.color],[1,'#be7833']])g.addColorStop(n,c)
   ctx.fillStyle=g
  }else if(b.effect==='chalk'){
   ctx.globalAlpha*=.85
   ctx.shadowColor=b.color;ctx.shadowBlur=Math.min(4,size*.025)
  }
  ctx.fillText(s,x,y)
  ctx.restore()
 })
 ctx.restore()
}

// A light tube has a bright core surrounded by a repeated, saturated
// fringe. Sample near the core, not the average colour of the sign.
function lightStyle(b,{width:W,height:H,data:d}){
 if(b.h<32||b.w<100||b.h>b.w*1.2||b.w*b.h>1100000)return
 const step=Math.max(1,Math.floor(Math.min(b.w,b.h)/65))
 let bright=0,halo=0,blue=0,red=0,n=0
 for(let y=b.y+step*3;y<b.y+b.h-step*3;y+=step)
  for(let x=b.x+step*3;x<b.x+b.w-step*3;x+=step){
   n++
   const p=(y*W+x)*4
   if(Math.max(d[p],d[p+1],d[p+2])<216||Math.min(d[p],d[p+1],d[p+2])<146)continue
   bright++
   for(const q of [p-step*12,p+step*12,p-step*12*W,p+step*12*W]){
    const r=d[q],g=d[q+1],v=d[q+2]
    if(v>130&&v-r>70&&v-g>15){blue++;halo++;break}
    if(r>192&&r-v>100&&r-g>56){red++;halo++;break}
   }
  }
 if(bright<.037*n||bright>.37*n||halo<bright*.4||Math.max(blue,red)<.75*halo)return
 return {effect:'neon',halo:blue>red?'#35acff':'#ff5826',hollow:blue>red&&bright/n<.18&&b.h>105,
  color:blue>red?'#edfdff':'#fff1ce'}
}
