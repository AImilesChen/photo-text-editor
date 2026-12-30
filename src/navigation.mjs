const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const header=$('#site-head'),nav=$('#nav'),burger=header.querySelector('.hamb'),shade=$('.sn-shade')
const mobile=matchMedia('(max-width:980px)'),small=matchMedia('(max-width:700px)')
const toggles=all('.sn-toggle'),categories=all('.sn-category')
const expanded=b=>b.getAttribute('aria-expanded')==='true'
const set=(b,on)=>b.setAttribute('aria-expanded',String(on))
const panel=b=>document.getElementById(b.getAttribute('aria-controls'))
let timer,hovered
function show(btn){
 clearTimeout(timer)
 for(const b of toggles){
  set(b,b===btn)
  panel(b).hidden=b!==btn
 }
 if(btn&&!mobile.matches&&panel(btn).id==='sn-resources')panel(btn).style.left=(btn.offsetLeft-10)+'px'
 shade.hidden=mobile.matches?!expanded(burger):!btn
}
function drawer(on){
 set(burger,on)
 nav.classList.toggle('sn-visible',on)
 show(on?toggles[0]:null)
 if(on)nav.scrollTop=0
}
function responsive(){
 drawer(false)
 categories.forEach((b,n)=>{
  b.disabled=!mobile.matches
  set(b,!mobile.matches||n===0)
 })
}
function footer(){
 for(const b of all('.sn-column button')){
  b.disabled=!small.matches
  set(b,!small.matches)
  b.onclick=()=>set(b,!expanded(b))
 }
}
burger.onclick=()=>drawer(!expanded(burger))
for(const b of toggles){
 b.onclick=()=>{show(expanded(b)&&hovered!==b?null:b);hovered=null}
 b.onpointerenter=e=>{
  if(e.pointerType==='mouse'&&!mobile.matches&&!expanded(b)){
   clearTimeout(timer)
   timer=setTimeout(()=>{
    if($('#login-avatar')?.getAttribute('aria-expanded')==='true')$('#login-avatar').click()
    hovered=b
    show(b)
   },180)
  }
 }
 b.onpointerleave=()=>{clearTimeout(timer);hovered=null}
 b.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();show(b);panel(b).querySelector('a').focus()}}
}
for(const link of all('#nav>a,.sn-actions,.sn-brand')){
 link.addEventListener('pointerenter',e=>{if(!mobile.matches&&e.pointerType==='mouse')show(null)})
}
for(const b of categories)b.onclick=()=>{
 const on=!expanded(b)
 categories.forEach(c=>set(c,on&&b===c))
}
$('#sn-logout').onclick=()=>$('#login-signout')?.click()
$('#sn-top').onclick=()=>{scrollTo(0,0);$('.sn-brand').focus({preventScroll:true})}
document.addEventListener('click',e=>{
 if(!nav.contains(e.target)&&!burger.contains(e.target)||e.target.closest('#nav a,#nav [data-info]'))drawer(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(expanded(burger)){drawer(false);burger.focus()}
  else if(toggles.some(expanded)){toggles.find(expanded).focus();show(null)}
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
header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))drawer(false)})
document.addEventListener('wheel',e=>{if(!mobile.matches&&!e.target.closest('.sn-panel'))show(null)},{passive:true})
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
window.addEventListener('resize',()=>{if(!mobile.matches&&expanded(toggles[1]))show(toggles[1])})
window.addEventListener('pageshow',()=>drawer(false))
responsive()
footer()
