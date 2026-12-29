const el=id=>document.getElementById('login-'+id)
const box=el('box'),open=el('open'),note=el('message')
const channel='BroadcastChannel' in window?new BroadcastChannel('pte-account'):null
let email='',waiting=false,busy=false,generation=0
function render(user){
 email=user?.email||''
 el('email').textContent=email
 el('guest').hidden=!!email
 el('member').hidden=!email
 el('remove').open=false
 open.textContent=email?'Account':'Sign in'
 el('title').textContent=email?'Your account':'Sign in'
}
async function update(action='session',message=''){
 if(busy)return
 const request=++generation,write=action!=='session'
 if(write){busy=true;el('out').disabled=el('delete').disabled=true}
 try{
  const options=write?{method:'POST',headers:{'X-PTE-Action':action,...(action==='delete'?{'X-PTE-Account':encodeURIComponent(email)}:{})}}:{}
  const res=await fetch('/api/account/'+action,{...options,cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(request!==generation)return
  if(res.status===401){note.textContent='For your security, sign out and sign in again before deleting your account.';return}
  if(!res.ok)throw Error()
  const {user}=await res.json()
  if(request!==generation)return
  render(user)
  if(write){channel?.postMessage('changed');box.close()}
  if(waiting&&user){waiting=false;box.close()}
  note.textContent=message
 }catch{
  if(request===generation)note.textContent='We couldn’t reach your account. Check your connection and try again.'
 }finally{if(write){busy=false;el('out').disabled=el('delete').disabled=false}}
}
open.onclick=()=>{note.textContent='';el('remove').open=false;box.showModal();update()}
el('close').onclick=()=>box.close()
el('out').onclick=()=>update('logout')
el('delete').onclick=()=>update('delete')
document.getElementById('google-link').onclick=()=>{
 waiting=true
 note.textContent='Finish signing in in the Google window. If it didn’t open, allow pop-ups and try again.'
}
if(channel)channel.onmessage=({data})=>{
 if(data==='cancelled'||data==='failed'){
  waiting=false
  note.textContent=data==='cancelled'?'Sign-in cancelled. You can try again.':'Google sign-in failed. Please try again.'
 }else update()
}
window.addEventListener('focus',()=>{if(waiting||email)update()})
window.addEventListener('pageshow',event=>{if(event.persisted)update()})
update()
