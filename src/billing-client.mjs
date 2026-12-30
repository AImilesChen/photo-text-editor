const byId=id=>document.getElementById(id)
export async function post(action,data={}){
 const res=await fetch('/api/billing/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-PTE-Action':action},
  body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(35000)})
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error),{status:res.status})
 return result
}
export async function signedRequest(action,data,title){
 try{return await post(action,data)}catch(e){
  if(e.status!==401)throw e
 }
 const box=byId('login-box')
 const signed=await new Promise(resolve=>{
  const finish=ok=>{
   window.removeEventListener('pte-session',session)
   box.removeEventListener('close',closed)
   delete box.dataset.prompt
   resolve(ok)
  }
  const session=e=>{if(e.detail.signedIn){finish(true);box.close()}}
  const closed=()=>finish(false)
  window.addEventListener('pte-session',session)
  box.addEventListener('close',closed)
  box.dataset.prompt=title
  byId('login-open').click()
  byId('login-title').textContent=title
 })
 return signed?post(action,data):null
}
function choose(state){
 return new Promise(resolve=>{
  const box=document.createElement('dialog')
  box.className='pte-download'
  box.setAttribute('aria-labelledby','pte-download-title')
  document.body.append(box)
  box.innerHTML='<h2 id="pte-download-title">Download your edit</h2><p></p><button class="btn primary" value="clean"></button><button class="btn" value="marked">Free download with watermark</button><button class="btn" value="cancel">Cancel</button>'
  box.querySelector('p').textContent=state.trial?'One trial credit unlocks all versions without a watermark.':state.credits?
   'One credit unlocks every version in this set. You have '+state.credits+' credits.':'You’ve used your 3 trial credits. Get credits to save without a watermark, then return here and click Download again.'
  const clean=box.querySelector('.primary')
  if(state.credits)clean.textContent=state.trial?'Use 1 trial credit ('+state.trial+' left)':'Unlock for 1 credit'
  else clean.outerHTML='<a class="btn primary" href="/pricing" target="_blank" rel="noopener">View plans ↗</a>'
  const check=e=>{
   if(e.detail?.account===state.account&&e.detail.credits!==state.credits)box.close('refresh')
  }
  window.addEventListener('pte-balance',check)
  box.onclick=e=>{if(e.target.tagName==='BUTTON')box.close(e.target.value)}
  box.onclose=()=>{window.removeEventListener('pte-balance',check);box.remove();resolve(box.returnValue)}
  box.showModal()
 })
}
export async function downloadAccess(batch,owner){
 const state=await signedRequest('download',{batch,account:owner},'Sign in to download')
 if(!state)return
 const option=state.unlocked?'clean':await choose(state)
 if(option==='refresh')return downloadAccess(batch,state.account)
 if(!['clean','marked'].includes(option))return
 const marked=option==='marked'
 return {marked,async confirm(){
  // Recheck the owner after encoding. Never silently replace a free use with a paid one.
  const action=marked||state.unlocked?'download':'unlock'
  const result=await post(action,{batch,account:state.account,source:state.trial?'free':'paid'})
  if(action==='unlock'&&result.unlocked)window.dispatchEvent(new Event('pte-spent'))
  return result.account===state.account&&(marked||result.unlocked)
 }}
}
export function stamp(canvas){
 const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas
 const size=Math.max(1,Math.min(w,h)/29),r=Math.hypot(w,h)
 ctx.save()
 ctx.globalCompositeOperation='source-over'
 ctx.translate(w/2,h/2)
 ctx.rotate(-Math.PI/7)
 ctx.font='bold '+size+'px sans-serif'
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 ctx.fillStyle='rgba(255,255,255,.4)'
 ctx.strokeStyle='rgba(12,20,42,.31)'
 ctx.lineWidth=size*.07
 const brand='PhotoTextEditor.net',step=ctx.measureText(brand).width+size*2
 // Cover the rotated rectangle, including the corners of panoramic images.
 for(let i=-Math.ceil(r/(7*size));i<=Math.ceil(r/(7*size));i++){
  for(let j=-Math.ceil(r/(2*step));j<=Math.ceil(r/(2*step));j++){
   const x=(j+(i%2)*.5)*step,y=i*3.5*size
   ctx.strokeText(brand,x,y);ctx.fillText(brand,x,y)
  }
 }
 ctx.restore()
}
