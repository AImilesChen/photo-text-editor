const el=id=>document.getElementById('login-'+id)
const box=el('box'),open=el('open'),note=el('message')
const channel='BroadcastChannel' in window?new BroadcastChannel('pte-account'):null
let email='',waiting=false,busy=false,generation=0
let focusTimer,refreshing=false,lastRead=0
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
 window.dispatchEvent(new CustomEvent('pte-session',{detail:{signedIn:!!email}}))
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
  if(res.status===409){note.textContent='Manage your subscription in Plans and billing first. For help deleting a billing account, email support@phototexteditor.net.';return}
  if(res.status===401){note.textContent='For your security, sign out and sign in again before deleting your account.';return}
  if(!res.ok)throw Error()
  const {user,cloudScan}=await res.json()
  if(request!==generation)return
  document.documentElement.dataset.cloudScan=String(!!user&&cloudScan===true)
  window.dispatchEvent(new Event('pte-scan-availability'))
  render(user)
  lastRead=Date.now()
  if(write){channel?.postMessage('changed');box.close()}
  if(waiting&&user){waiting=false;box.close()}
  if(!waiting)note.textContent=message
 }catch{
  if(request===generation)note.textContent='We couldn’t reach your account. Check your connection and try again.'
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
 clearTimeout(focusTimer)
 if(data==='cancelled'||data==='failed'){
  if(!waiting)return
  waiting=false
  note.textContent=data==='cancelled'?'Sign-in cancelled. You can try again.':'Google sign-in failed. Please try again.'
 }else if(data==='success'||data==='changed'){
  if(data==='success'&&waiting){
   note.textContent='Checking your account…'
  }
  update()
 }
}
window.addEventListener('focus',()=>{
 clearTimeout(focusTimer)
 if(waiting||email)focusTimer=setTimeout(()=>{
  if(!refreshing&&(waiting||Date.now()-lastRead>15000))update()
 },220)
})
window.addEventListener('pageshow',event=>{if(event.persisted)update()})
update()
