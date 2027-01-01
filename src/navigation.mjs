const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const header=$('#site-head'),nav=$('#nav'),burger=header.querySelector('.hamb'),shade=$('.sn-shade')
const mobile=matchMedia('(max-width:980px)'),small=matchMedia('(max-width:700px)')
const toggles=all('#nav .sn-toggle')
const panel=b=>document.getElementById(b.getAttribute('aria-controls'))
const expanded=b=>b.getAttribute('aria-expanded')==='true'
const set=(b,on)=>b.setAttribute('aria-expanded',String(on))
let timer,hovered,active
function show(button=null){
 clearTimeout(timer)
 hovered=null
 if(button&&$('#login-avatar')?.getAttribute('aria-expanded')==='true')$('#login-avatar').click()
 active=button
 for(const b of toggles){
  set(b,b===active)
  panel(b).hidden=b!==active
 }
}
function drawer(on){
 set(burger,on)
 nav.classList.toggle('sn-visible',on)
 shade.hidden=!on
 show()
 if(on)nav.scrollTop=0
}
function footer(){
 for(const b of all('.sn-column button')){
  b.disabled=!small.matches
  set(b,!small.matches)
  b.onclick=()=>set(b,!expanded(b))
 }
}
burger.onclick=()=>drawer(!expanded(burger))
for(const toggle of toggles){
 toggle.onclick=()=>show((!expanded(toggle)||hovered===toggle)?toggle:null)
 panel(toggle).onpointerenter=()=>clearTimeout(timer)
 toggle.onpointerenter=e=>{
  clearTimeout(timer)
  if(e.pointerType==='mouse'&&!mobile.matches&&!expanded(toggle)){
   timer=setTimeout(()=>{show(toggle);hovered=toggle},160)
  }
 }
 toggle.onpointerleave=()=>{clearTimeout(timer);hovered=null}
 toggle.onkeydown=e=>{
  if(e.key!=='ArrowDown')return
  e.preventDefault()
  show(toggle)
  panel(toggle).querySelector('a').focus()
 }
}
// Allow diagonal travel from a trigger to the links across its panel.
function scheduleClose(e){
 if(e.pointerType!=='mouse'||mobile.matches)return
 clearTimeout(timer)
 if(active)timer=setTimeout(()=>show(),180)
}
header.onpointerleave=scheduleClose
header.onpointerenter=()=>clearTimeout(timer)
for(const link of all('#nav>a,.sn-actions,.sn-brand'))link.addEventListener('pointerenter',scheduleClose)
$('#sn-logout').onclick=()=>$('#login-signout')?.click()
$('#sn-top').onclick=()=>{scrollTo(0,0);$('.sn-brand').focus({preventScroll:true})}
document.addEventListener('click',e=>{
 if(!nav.contains(e.target)&&!burger.contains(e.target)||e.target.closest('#nav a'))drawer(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(expanded(burger)){drawer(false);burger.focus()}
  else if(active){const button=active;show();button.focus()}
 }
 if(e.key==='Tab'&&expanded(burger)){
  const links=Array.from(nav.querySelectorAll('button:not(:disabled),a')).filter(a=>a.getClientRects().length)
  const index=links.indexOf(document.activeElement)
  if(index<0||(!e.shiftKey&&index===links.length-1)||(e.shiftKey&&index===0)){
   e.preventDefault()
   links[e.shiftKey?links.length-1:0]?.focus()
  }
 }
})
nav.addEventListener('focusin',e=>{if(!mobile.matches&&active&&e.target!==active&&!panel(active).contains(e.target))show()})
header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))drawer(false)})
document.addEventListener('wheel',e=>{if(!mobile.matches&&!e.target.closest('.sn-panel'))show()},{passive:true})
// Leave modified clicks (including open in new tab) to the browser.
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 const editor=$('#editor')
 if(!a||!editor||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||
    a.origin!==location.origin||a.hasAttribute('download')||a.target&&a.target!=='_self')return
 if(a.pathname===location.pathname){
  if(a.hash&&a.hash!=='#editor'){
   // Keep the result history entry when reading an on-page guide.
   const section=document.getElementById(a.hash.slice(1))
   if(section&&editor.dataset.results){
    e.preventDefault()
    section.scrollIntoView({block:'start'})
   }
   return
  }
  e.preventDefault()
  const workspace=editor.querySelector('.workspace')
  const destination=!editor.classList.contains('empty')&&workspace?.getClientRects().length?workspace:editor
  destination.tabIndex=-1
  destination.focus({preventScroll:true})
  destination.scrollIntoView({block:'start'})
  return
 }
 if(!editor.dispatchEvent(new CustomEvent('pte-before-leave',{cancelable:true,detail:{href:a.href}})))e.preventDefault()
})
for(const a of nav.querySelectorAll('a'))if(a.pathname===location.pathname&&!a.hash)a.setAttribute('aria-current','page')
mobile.addEventListener('change',()=>drawer(false))
small.addEventListener('change',footer)
window.addEventListener('pageshow',()=>drawer(false))
drawer(false)
footer()

async function service(path,body){
 const r=await fetch('/api/'+path,{method:'POST',credentials:path==='visit'?'omit':'same-origin',headers:{'Content-Type':'application/json','X-PTE-Action':'operations'},body:JSON.stringify(body)})
 if(!r.ok)throw Error(r.status===429?'Daily limit reached. Please try again tomorrow.':'Unable to connect. Try again or contact support.')
 return r.json()
}
function box(title,html){
 const d=document.createElement('dialog')
 d.className='sn-contact'
 d.setAttribute('aria-label',title)
 d.innerHTML='<button type="button" aria-label="Close">×</button><h2>'+title+'</h2>'+html
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
 return d
}
$('#sn-feedback')?.addEventListener('click',()=>{
 const account=window.pteUser?.id
 if(!account){$('#login-open')?.click();return}
 const d=box('Feedback','<form><textarea required maxlength="600" aria-label="Message" placeholder="How can we improve?"></textarea><p>Leave out personal and payment details. Check back here for a reply.</p><button>Send feedback</button></form><p role="status"></p><section></section>')
 const form=d.querySelector('form'),field=form.querySelector('textarea'),send=form.querySelector('button'),status=d.querySelector('[role=status]')
 async function refresh(action){
  send.disabled=true
  try{
   const data=await service('feedback',{action,body:field.value.trim(),account})
   if(!d.open||window.pteUser?.id!==account)return d.close()
   if(action==='write')field.value=''
   status.textContent=action==='write'?'Feedback received.':''
   d.querySelector('section').replaceChildren(...data.rows.map(row=>{
    const p=document.createElement('p')
    p.textContent=new Date(row.created*1000).toLocaleDateString()+' · '+row.state+'\n'+row.body+(row.reply?'\nReply · '+row.reply:'')
    return p
   }))
  }catch(e){status.textContent=e.message}finally{send.disabled=false}
 }
 form.onsubmit=e=>{e.preventDefault();if(field.value.trim())refresh('write')}
 refresh('list')
})
function opted(){try{return localStorage.getItem('pte-stats')==='yes'}catch{return false}}
window.pteVisit=action=>{
 if(!opted())return
 try{
 const day=new Date().toISOString().slice(0,10),key='pte-visit'
 let [date,visitor]=String(localStorage.getItem(key)).split('|')
 if(date!==day){visitor=crypto.randomUUID();localStorage.setItem(key,day+'|'+visitor)}
 const h=document.referrer&&new URL(document.referrer).hostname
 const source=!h||h===location.hostname?'direct':/(google|bing|duckduckgo|baidu|yahoo)\./.test(h)?'search':/(instagram|facebook|reddit|twitter|pinterest|youtube)\./.test(h)?'social':'referral'
 service('visit',{action,allow:true,visitor,source}).catch(()=>{})
 }catch{}
}
$('#sn-stats')?.addEventListener('click',()=>{
 const d=box('Analytics choices','<p>Optional analytics are '+(opted()?'on':'off')+'. Help us improve the editor by sharing daily usage counts, traffic source category and country code. No photos or edited text are included. <a href="/privacy-policy">Privacy policy</a></p><form><button>Allow analytics</button> <button type="button">Turn off</button></form>')
 function save(allow){
  try{localStorage.setItem('pte-stats',allow?'yes':'no');if(allow)window.pteVisit('view');else localStorage.removeItem('pte-visit');d.close()}
  catch{d.querySelector('p').textContent='Browser storage is unavailable.'}
 }
 d.querySelector('form').onsubmit=e=>{e.preventDefault();save(true)}
 d.querySelector('form button[type=button]').onclick=()=>save(false)
})
window.pteVisit('view')
