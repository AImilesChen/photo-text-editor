const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const header=$('#site-head'),nav=$('#nav'),burger=header.querySelector('.hamb'),shade=$('.sn-shade')
const mobile=matchMedia('(max-width:980px)'),small=matchMedia('(max-width:700px)')
const toggle=$('.sn-toggle'),tools=$('#sn-tools'),categories=all('.sn-category')
const expanded=b=>b.getAttribute('aria-expanded')==='true'
const set=(b,on)=>b.setAttribute('aria-expanded',String(on))
let timer,hovered=false
function show(on){
 clearTimeout(timer)
 hovered=false
 if(on&&$('#login-avatar')?.getAttribute('aria-expanded')==='true')$('#login-avatar').click()
 set(toggle,on)
 tools.hidden=!on
 if(!on&&mobile.matches)categories.forEach(b=>set(b,false))
}
function drawer(on){
 set(burger,on)
 nav.classList.toggle('sn-visible',on)
 shade.hidden=!on
 show(false)
 if(on)nav.scrollTop=0
}
function responsive(){
 drawer(false)
 for(const b of categories){
  b.disabled=!mobile.matches
  set(b,!mobile.matches)
 }
}
function footer(){
 for(const b of all('.sn-column button')){
  b.disabled=!small.matches
  set(b,!small.matches)
  b.onclick=()=>set(b,!expanded(b))
 }
}
burger.onclick=()=>drawer(!expanded(burger))
toggle.onclick=()=>show(!expanded(toggle)||hovered)
toggle.onpointerenter=e=>{
 if(e.pointerType==='mouse'&&!mobile.matches&&!expanded(toggle)){
  clearTimeout(timer)
  timer=setTimeout(()=>{show(true);hovered=true},180)
 }
}
toggle.onpointerleave=()=>{clearTimeout(timer);hovered=false}
toggle.onkeydown=e=>{
 if(e.key!=='ArrowDown')return
 e.preventDefault()
 show(true)
 tools.querySelector(mobile.matches?'.sn-category':'a').focus()
}
header.onpointerleave=e=>{
 if(e.pointerType==='mouse'&&!mobile.matches&&expanded(toggle)){
  timer=setTimeout(()=>show(false),180)
 }
}
header.onpointerenter=()=>clearTimeout(timer)
for(const link of all('#nav>a,.sn-actions,.sn-brand')){
 link.addEventListener('pointerenter',e=>{if(!mobile.matches&&e.pointerType==='mouse')show(false)})
}
for(const b of categories)b.onclick=()=>{
 const on=!expanded(b)
 categories.forEach(c=>set(c,on&&b===c))
}
$('#sn-logout').onclick=()=>$('#login-signout')?.click()
$('#sn-top').onclick=()=>{scrollTo(0,0);$('.sn-brand').focus({preventScroll:true})}
document.addEventListener('click',e=>{
 if(!nav.contains(e.target)&&!burger.contains(e.target)||e.target.closest('#nav a'))drawer(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(expanded(burger)){drawer(false);burger.focus()}
  else if(expanded(toggle)){show(false);toggle.focus()}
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
nav.addEventListener('focusin',e=>{if(!mobile.matches&&e.target!==toggle&&!tools.contains(e.target))show(false)})
header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))drawer(false)})
document.addEventListener('wheel',e=>{if(!mobile.matches&&!e.target.closest('.sn-panel'))show(false)},{passive:true})
// Keep an in-progress image available when leaving the editor for another tool.
header.addEventListener('click',protectDraft,true)
$('#site-foot').addEventListener('click',protectDraft,true)
function protectDraft(e){
 const a=e.target.closest('a')
 if(!a||a.protocol==='mailto:')return
 const draft=$('#editor:not(.empty)')
 a.target=draft&&(a.pathname!==location.pathname||!a.hash)?'_blank':'_self'
 a.rel='noopener'
}
for(const a of nav.querySelectorAll('a'))if(a.pathname===location.pathname&&!a.hash)a.setAttribute('aria-current','page')
mobile.addEventListener('change',responsive)
small.addEventListener('change',footer)
window.addEventListener('pageshow',()=>drawer(false))
responsive()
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
