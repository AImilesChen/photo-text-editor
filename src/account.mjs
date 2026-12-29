const el=id=>document.getElementById(id)
const dialog=el('identity'),body=el('account-body'),status=el('account-status'),title=el('account-title')
const login=el('sign-in'),signup=el('sign-up'),close=el('account-close')
let account={user:null},view='',busy=false,version=0
const errors={
 email:'Check your email address.',password:'Use 15 to 128 characters for your local password.',
 unavailable:'That email is unavailable. Try signing in or use a different test email.',
 signed_in:'You’re already signed in. Reopen your account.',
 current:'Check your current password.',credentials:'Check your email and password.',
 recovery:'Check the email and recovery code. Only the latest code works.',
 name:'Use a name between 1 and 60 characters.',confirm:'Type DELETE to confirm.',
 retained:'This account has saved or billing records. Deletion is unavailable in this build.',
 owner:'The active account changed. Reopen your account.',expired:'Your session expired. Sign in again.',
 limit:'Too many attempts. Wait a minute and try again.',busy:'Another request is running. Please retry.',
 invalid:'Check your entries and try again.',network:'The local account service is unavailable. Please retry.'
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const day=t=>new Date(t*1000).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
function note(text,bad=false){
 status.classList.toggle('error',bad);status.textContent=text
 if(text)status.scrollIntoView({block:'nearest'})
}
async function api(action,data){
 const r=await fetch('/api/account/'+action,{signal:AbortSignal.timeout(15000),cache:'no-store',
  ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})})
 const result=await r.json()
 if(!r.ok)throw Error(result.error)
 return result
}
function update(data){
 account=data
 login.textContent=data.user?'Account':'Sign in'
 signup.hidden=!!data.user
}
const link=(name,label,cls='')=>`<button type="button" class="minor ${cls}" data-go="${name}">${label}</button>`
const primary=(label,cls='primary')=>`<button class="btn ${cls}" type="submit">${label}</button>`
const email='<label>Email address<input name="email" type="email" maxlength="254" autocomplete="username" required placeholder="you@example.com"></label>'
const password=(label,name='password',fresh=false)=>`<label for="auth-${name}">${label}</label><div class="reveal"><input id="auth-${name}" type="password" name="${name}" maxlength="128" ${fresh?'minlength="15"':''} required autocomplete="${fresh?'new':'current'}-password"><button type="button" data-show-pass aria-label="Show ${label.toLowerCase()}">Show</button></div>`
const newPass=password('New password','password',true)+'<p class="micro">Use at least 15 characters and a unique test password.</p>'
const provider='<button class="btn soon" type="button" disabled>Continue with Google <span>Not connected</span></button><div class="separator">or use email</div>'
const tabs={profile:'Profile',edits:'My edits',credits:'Credits',billing:'Billing'}
const items=(rows,fn)=>rows.map(r=>`<div class="entry">${fn(r).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`).join('')
const empty=(heading,text)=>`<div class="empty-state"><strong>${heading}</strong><p>${text}</p></div>`
function show(name,code){
 view=name;note('')
 const u=account.user
 const form=html=>`<form method="post" action="/api/account/${name}">${html}</form>`
 let heading='',description='',html=''
 if(name==='login'||name==='register'){
  const create=name==='register'
  heading=create?'Create an account':'Sign in'
  description=create?'This account stays on this computer. Use a test email and a unique password.':'Sign in to your local account. Your current edit will stay open.'
  html=provider+form(email+password('Password','password',create)+
   (create?'<p class="micro">At least 15 characters. No verification email will be sent.</p>':link('recover','Forgot password?','lost'))+
   primary(create?'Create account':'Sign in'))+
   `<div class="bottom">${create?'Already have an account? '+link('login','Sign in'):'New here? '+link('register','Create account')}</div>`
 }else if(name==='recover'){
  heading='Reset your password'
  description='Use the recovery code you saved when you created your account or last changed your password. Local accounts cannot receive email links.'
  html=form(email+'<label>Recovery code<input name="code" spellcheck="false" autocomplete="off" required maxlength="64"></label>'+newPass+primary('Reset password'))+link('login','Back to sign in')
 }else if(name==='code'){
  heading='Save your recovery code'
  description='Keep this code somewhere private. It replaces any previous code and is shown only once. You’ll need it if you forget your password.'
  html=`<code>${esc(code)}</code><div class="stack"><button class="btn outlinebtn" type="button" data-copy>Copy code</button><button class="btn primary" type="button" data-go="profile">I saved it</button></div>`
 }else if(name==='password'){
  heading='Change password'
  description='Other sessions will be signed out and you’ll get a new recovery code.'
  html=form(password('Current password','current')+newPass+primary('Update password'))+link('profile','Cancel')
 }else if(name==='delete'){
  heading='Delete local account?'
  description='This permanently removes your local profile and signs you out on all devices. Your open image stays in this tab until you clear it.'
  html=form(password('Current password','current')+'<label>Type DELETE to confirm<input name="confirm" required pattern="DELETE" autocomplete="off"></label>'+primary('Delete account','destructive'))+link('profile','Keep account')
 }else if(name in tabs&&u){
  heading='My account'
  html=`<div class="profile-line"><span class="avatar">${esc(Array.from(u.name||u.email)[0].toUpperCase())}</span><div><b>${esc(u.name||u.email)}</b><small>${u.name?esc(u.email)+' · ':''}${u.verified?'Verified':'Email unverified'}</small></div></div>
  <div class="tabs" role="group" aria-label="Account sections">${Object.entries(tabs).map(([key,label])=>`<button type="button" data-go="${key}" aria-pressed="${key===name}">${label}</button>`).join('')}</div>`
  if(name==='profile'){
   html+=form(`<label>Display name<input name="name" value="${esc(u.name)}" maxlength="60" required autocomplete="nickname" placeholder="Your name"></label>`+primary('Save changes'))+
    `<p class="micro">Local account created ${day(u.createdAt)}. Images stay in the editor and aren’t saved to your profile.</p><div class="actions">${link('password','Change password')}${link('logout','Sign out')}</div>${link('delete','Delete account','danger')}`
  }else if(name==='edits'){
   html+=account.edits.length?items(account.edits,r=>[day(r.date),r.areas+' areas']):empty('No saved edits yet','This local version keeps images in the open editor only.')
   html+='<button class="btn primary" data-go="editor">Return to editor</button>'
  }else if(name==='credits'){
   html+=`<div class="metric">${account.balance} credits</div><p>Local editing is free and uses no credits.</p>`
   html+=account.entries.length?items(account.entries,r=>[day(r.date),r.kind,r.delta]):empty('No credit activity','Credit grants and usage will appear here.')
  }else{
   html+=account.subscriptions.length?items(account.subscriptions,r=>[r.plan,r.interval,r.state]):empty('No subscription','Checkout is disabled during local testing.')
   html+='<p>Order history</p>'+(items(account.orders,r=>[day(r.date),r.product,r.state,new Intl.NumberFormat('en-US',{style:'currency',currency:r.currency}).format(r.amount/100)])||'<b>No orders yet</b>')
  }
 }else{
  heading='Account'
  description=name==='loading'?'Checking your session…':'The local account service is unavailable. Your edit is still open.'
  if(name!=='loading')html=link('retry','Try again')
 }
 dialog.classList.toggle('wide',name in tabs)
 title.textContent=heading
 el('account-note').textContent=description;el('account-note').hidden=!description
 body.innerHTML=html
 if(!dialog.open)dialog.showModal()
 title.focus({preventScroll:true});dialog.scrollTop=0
}
async function refresh(open){
 const seq=++version
 if(open)show('loading')
 try{
  const data=await api('session')
  if(seq!==version)return
  update(data)
  if(open)show(data.user?'profile':open)
 }catch{if(seq===version&&open)show('retry')}
}
async function send(action,data={}){
 if(busy)return
 busy=true;version++;body.inert=true;close.disabled=true;note('Please wait…')
 if(account.user)data.userId=account.user.id
 try{
  const {recoveryCode,...result}=await api(action,data)
  update(result)
  if(recoveryCode)show('code',recoveryCode)
  else if(!result.user){show('login');note(action==='delete'?'Local account deleted.':'Signed out.')}
  else{show('profile');if(action==='rename')note('Changes saved.')}
 }catch(e){
  if(['expired','owner','signed_in'].includes(e.message)){update({user:null});show('login')}
  note(errors[e.message]||errors.network,true)
 }finally{busy=false;body.inert=false;close.disabled=false}
}
login.onclick=()=>refresh('login')
signup.onclick=()=>refresh('register')
close.onclick=()=>dialog.close()
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{
 version++;body.replaceChildren();note('')
 if(['#account','#sign-in','#register'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search)
}
body.onsubmit=e=>{
 e.preventDefault()
 send(view==='profile'?'rename':view,Object.fromEntries(new FormData(e.target)))
}
body.onclick=async e=>{
 const btn=e.target.closest('button')
 if(!btn||busy)return
 if(btn.hasAttribute('data-show-pass')){
  const field=btn.previousElementSibling
  field.type=field.type==='password'?'text':'password'
  btn.textContent=field.type==='password'?'Show':'Hide'
  btn.setAttribute('aria-label',btn.textContent+' '+field.labels[0].textContent.toLowerCase())
 }else if(btn.hasAttribute('data-copy')){
  try{await navigator.clipboard.writeText(body.querySelector('code').textContent);note('Code copied.')}
  catch{note('Select the code and copy it manually.',true)}
 }else if(btn.dataset.go){
  const dest=btn.dataset.go
  if(dest==='retry')refresh('login')
  else if(dest==='logout')send('logout')
  else if(dest==='editor'){
   dialog.close()
   if(el('editor'))el('editor').scrollIntoView({block:'start'})
   else location.assign('/#editor')
  }else show(dest)
 }
}
function entry(){
 const dest={'#account':'login','#sign-in':'login','#register':'register'}[location.hash]
 if(!dialog.open)refresh(dest)
}
window.addEventListener('hashchange',entry)
window.addEventListener('pageshow',e=>{if(e.persisted&&!dialog.open)refresh()})
entry()
