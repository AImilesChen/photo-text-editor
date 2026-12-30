const el=id=>document.getElementById('login-'+id)
const box=el('box'),open=el('open'),note=el('message')
const channel='BroadcastChannel' in window?new BroadcastChannel('pte-account'):null
let email='',waiting=false,busy=false,generation=0
let focusTimer,refreshing=false,lastRead=0
const nav=document.createElement('div')
nav.id='pte-nav'
nav.hidden=true
open.after(nav)
window.pteLibrary=()=>import('./library.mjs')
function hideMenu(){
 const menu=el('menu')
 if(menu)menu.hidden=true
 el('avatar')?.setAttribute('aria-expanded','false')
}
document.addEventListener('click',e=>{if(!nav.contains(e.target))hideMenu()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('menu')&&!el('menu').hidden){hideMenu();el('avatar').focus()}})
nav.onfocusout=e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))hideMenu()}
function render(user){
 email=user?.email||''
 const trialNote=document.getElementById('trial-note')
 if(trialNote)trialNote.hidden=!!email
 el('email').textContent=email
 el('guest').hidden=!!email
 el('member').hidden=!email
 el('remove').open=false
 open.textContent=email?'Account':'Sign in'
 el('title').textContent=email?'Your account':box.dataset.prompt||'Sign in'
 const old=window.pteUser
 window.pteUser=user
 const show=!!user?.id
 nav.hidden=!show
 open.hidden=show
 nav.replaceChildren()
 if(show){
  nav.innerHTML='<a href="/history" class="pn-history"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/></svg>History</a><a id="login-credits" href="/pricing"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="10" cy="6" rx="8" ry="3.5"/><path d="M2 6v9q1 4 9 4M2 11q2 4 10 3m6-8v4"/><circle cx="17" cy="16" r="5"/></svg><b>…</b><span>credits</span></a><button id="login-avatar" aria-label="Account menu" aria-controls="login-menu" aria-expanded="false"></button><div id="login-menu" hidden><div><small>Signed in as</small><strong></strong></div><a href="/account"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></svg>My account</a><a href="/history" class="pn-mobile">History</a><button id="login-signout"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M10 3H4v18h6m-1-9h12l-4-4m4 4-4 4"/></svg>Sign out</button></div>'
  el('avatar').textContent=Array.from(email)[0].toUpperCase()
  nav.querySelector('strong').textContent=email
  if(user.admin){
   const admin=document.createElement('a')
   admin.href='/admin';admin.textContent='管理后台'
   el('menu').insertBefore(admin,el('signout'))
  }
  el('avatar').onclick=()=>{el('menu').hidden=!el('menu').hidden;el('avatar').setAttribute('aria-expanded',String(!el('menu').hidden))}
  el('signout').onclick=()=>{hideMenu();update('logout')}
  if(document.getElementById('editor'))for(const a of nav.querySelectorAll('a'))a.onclick=()=>{
   a.target=document.getElementById('editor').classList.contains('empty')?'_self':'_blank'
   a.rel='noopener';hideMenu()
  }
  refreshCredits()
 }
 if(old?.id&&old.id!==user?.id)document.querySelectorAll('.pte-download[open]').forEach(d=>d.close('cancel'))
 window.dispatchEvent(new CustomEvent('pte-session',{detail:{signedIn:!!email,user,previous:old?.id}}))
}
let read=0
async function refreshCredits(){
 const user=window.pteUser,seq=++read
 if(!user?.id)return
 try{
  const {post}=await import('./billing-client.mjs')
  const state=await post('status',{account:user.id,summary:true})
  if(seq!==read||window.pteUser!==user)return
  nav.querySelector('b').textContent=state.credits
  nav.querySelector('#login-credits span').textContent=state.credits===1?'credit':'credits'
  window.dispatchEvent(new CustomEvent('pte-balance',{detail:state}))
 }catch(e){
  if(seq!==read||window.pteUser!==user)return
  if(e.status===401||e.status===409){render(null);return}
  nav.querySelector('b').textContent='—'
  window.dispatchEvent(new CustomEvent('pte-balance',{detail:null}))
 }
}
window.addEventListener('pte-refresh',refreshCredits)
window.addEventListener('pte-spent',()=>{refreshCredits();channel?.postMessage('balance')})
window.addEventListener('pte-retry',()=>update())
window.addEventListener('pte-signout',()=>update('logout'))
window.addEventListener('pte-delete',()=>{box.showModal();el('remove').open=true;el('delete').focus()})
function failure(){
 if(!box.open)box.showModal()

}
async function update(action='session',message=''){
 if(busy)return
 const request=++generation,write=action!=='session'
 if(write){busy=true;el('out').disabled=el('delete').disabled=true}
 else refreshing=true
 try{
  const options=write?{method:'POST',headers:{'X-PTE-Action':action,...(action==='delete'?{'X-PTE-Account':encodeURIComponent(email)}:{})}}:{}
  const res=await fetch('/api/account/'+action,{...options,cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(request!==generation)return
  if(res.status===409){failure();note.textContent='Manage your subscription in Plans and billing first. For help deleting a billing account, email support@phototexteditor.net.';return}
  if(res.status===401){failure();note.textContent='For your security, sign out and sign in again before deleting your account.';return}
  if(!res.ok)throw Error()
  const {user,cloudScan,suspended}=await res.json()
  if(suspended)message='Account access paused. Contact support@phototexteditor.net.'
  if(request!==generation)return
  document.documentElement.dataset.cloudScan=String(!!user&&cloudScan===true)
  window.dispatchEvent(new Event('pte-scan-availability'))
  const previous=window.pteUser
  render(user)
  if(action==='delete'&&previous?.id){
   try{await (await window.pteLibrary()).remove(previous.id,null,true)}
   catch{alert('Clear site data in this browser to remove any remaining local edits.')}
  }
  lastRead=Date.now()
  if(write){channel?.postMessage('changed');box.close()}
  if(waiting&&user){waiting=false;box.close()}
  if(!waiting)note.textContent=message
 }catch{
  if(request===generation){
   if(write)failure()
   else{render(null);window.dispatchEvent(new Event('pte-session-failed'))}
   note.textContent='We couldn’t reach your account. Check your connection and try again.'}
 }finally{
  if(request===generation)refreshing=false
  if(write){busy=false;el('out').disabled=el('delete').disabled=false}
 }
}
open.onclick=()=>{
 note.textContent='';el('remove').open=false;box.showModal()
 el('title').textContent=box.dataset.prompt||(email?'Your account':'Sign in')
 if(!refreshing&&(box.dataset.prompt||email||Date.now()-lastRead>15000))update()
}
box.addEventListener('close',()=>{waiting=false})
el('close').onclick=()=>box.close()
el('out').onclick=()=>update('logout')
el('delete').onclick=()=>update('delete')
document.getElementById('google-link').onclick=event=>{
 if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
 waiting=true
 clearTimeout(focusTimer)
 note.textContent='Continue in the Google window. If it didn’t open, allow pop-ups and try again.'
 if(window.innerWidth>=780&&window.innerHeight>=620){
  const width=510,height=Math.min(690,window.innerHeight-40)
  const left=Math.round(window.screenX+(window.outerWidth-width)/2)
  const top=Math.round(window.screenY+(window.outerHeight-height)/2)
  event.preventDefault()
  window.open(event.currentTarget.href,'_blank',`popup,noopener,width=${width},height=${height},left=${left},top=${top}`)
 }
}
if(channel)channel.onmessage=({data})=>{
 if(data==='balance'){refreshCredits();return}
 clearTimeout(focusTimer)
 if(data==='cancelled'||data==='failed'){
  if(!waiting)return
  waiting=false
  note.textContent=data==='cancelled'?'Sign-in cancelled. You can try again.':'Google sign-in failed. Please try again.'
 }else if(data==='success'||data==='changed'){
  if(data==='changed')render(null)
  if(data==='success'&&waiting){
   note.textContent='Checking your account…'
  }
  update()
 }
}
window.addEventListener('focus',()=>{
 clearTimeout(focusTimer)
 if(waiting||email||window.pteUser===null)focusTimer=setTimeout(()=>{
  if(!refreshing&&(waiting||Date.now()-lastRead>12000||window.pteUser?.id))update()
 },220)
})
window.addEventListener('pagehide',e=>{if(e.persisted&&window.pteUser?.id)render(null)})
window.addEventListener('pageshow',event=>{if(event.persisted)update()})
update()
