import {matchFont} from './font-match.mjs'
const east=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
const arabic=/[\p{Script=Arabic}\p{Script=Hebrew}]/u
const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'})
const chars=s=>Array.from(segmenter.segment(s),v=>v.segment)
export function direction(b){
 if(b.flow && b.flow!=='auto')return b.flow
 const s=b.value.trim()||b.text||''
 if(arabic.test(s))return 'rtl'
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

// Render local font candidates against a normalized sample of the detected lettering.
// Only run for the line currently being edited.
export function suggest(b,image,force=false){
 if(!force&&b.conf===undefined&&!b.runs&&!/[\p{Script=Arabic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(b.text))return
 b.variants=matchFont(b,image)
 if(!b.variants.length)return
 const {font,weight,tracking}=b.variants[0]
 Object.assign(b,{font,weight,tracking})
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
 ctx.save()
 ctx.direction=mode==='rtl'?'rtl':'ltr'
 ctx.font=font(100)
 ctx.letterSpacing=(b.tracking||0)+'px'
 ctx.textAlign='center'
 const metrics=parts.map(s=>ctx.measureText(s))
 const inkW=Math.max(1,...metrics.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight))
 const inkH=Math.max(68,...metrics.map(m=>m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
 const leading=Math.max(106,inkH+8)
 const fit=Math.min(100*w/inkW,100*h/(inkH+leading*(parts.length-1)))
 const size=Math.max(1,fit*b.size/100)
 ctx.restore()
 return {parts,font:font(size),line:size*leading/100,fit,size,w,stack,mode}
}
export function typeset(ctx,b){
 const {parts,font,line,size,w,mode}=layout(ctx,b)
 ctx.save();ctx.font=font;ctx.letterSpacing=(b.tracking||0)*size/100+'px';ctx.fillStyle=b.color;ctx.textAlign='center';ctx.textBaseline='alphabetic'
 ctx.direction=mode==='rtl'?'rtl':'ltr'
 ctx.translate(b.x+b.w/2+b.dx,b.y+b.h/2+b.dy);ctx.rotate(b.angle*Math.PI/180)
 parts.forEach((s,i)=>{
  const m=ctx.measureText(s),L=m.actualBoundingBoxLeft,R=m.actualBoundingBoxRight
  const x=b.align==='left'?-w/2+L:b.align==='right'?w/2-R:(L-R)/2
  const y=(i-(parts.length-1)/2)*line+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
  ctx.save()
  ctx.globalAlpha=(b.opacity??100)/100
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
  if(b.effect==='neon'){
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
