const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const stage=$('#pv-stage'),drag=$('#pv-drag'),zoom=$('#pv-zoom')
const tabs=all('[data-case]')
let split=48
 function slide(v){
  drag.value=v;stage.style.setProperty('--pos',v+'%');drag.setAttribute('aria-valuetext',v+'% original')
  $('.pv-left').hidden=v<22;$('.pv-right').hidden=v>78
  $('#pv-a').setAttribute('aria-pressed',v==100);$('#pv-b').setAttribute('aria-pressed',v==0)
 }
 function magnify(enabled){
  zoom.setAttribute('aria-pressed',enabled);stage.classList.toggle('pv-large',enabled)
  zoom.setAttribute('aria-label',enabled?'Fit full example':'Enlarge lettering')
  zoom.querySelector('path').setAttribute('d','M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14m5 12 6 6M7 10h6'+(enabled?'':'m-3-3v6'))
 }

function select(tab){
 const {case:index,before,after,pos,note,name}=tab.dataset
 split=Number(pos)
 tabs.forEach(el=>el.setAttribute('aria-pressed',el===tab))
 $('#pv-a').textContent=before
 $('#pv-b').textContent=after
 $('#pv-old').src='/assets/home/'+name+'-before.webp'
 $('#pv-new').src='/assets/home/'+name+'-after.webp'
 $('#pv-old').alt='Original design reading '+before
 $('#pv-new').alt='Revised design reading '+after
 $('#pv-note').textContent=note
 $('.pv-load').dataset.artwork=name
 stage.style.setProperty('--origin',['64% 39%','19% 55%','58% 60%','51% 81%','50% 62%','50% 64%'][index])
 magnify(false)
 slide(split)
}
drag.oninput=()=>slide(+drag.value)
zoom.onclick=()=>magnify(!stage.classList.contains('pv-large'))
$('#pv-a').onclick=()=>slide(100)
$('#pv-b').onclick=()=>slide(0)
$('.pv-both').onclick=()=>slide(split)
tabs.forEach(tab=>tab.onclick=()=>select(tab))
select(tabs[0])

 for(const figure of document.querySelectorAll('.pv-pair')){
  const field=figure.querySelector('input')
  const buttons=Array.from(figure.querySelectorAll('button'))
  function update(n){
   field.value=n
   field.setAttribute('aria-valuetext',n+'% original, '+(100-n)+'% edited')
   figure.querySelector('.pv-frame').style.setProperty('--split',n+'%')
   for(const [idx,b] of buttons.entries())b.setAttribute('aria-pressed',idx===1?n>0&&n<100:n==+b.dataset.side)
  }
  for(const b of buttons)b.onclick=()=>update(+b.dataset.side)
  field.oninput=()=>update(+field.value)
  update(+field.value)
 }
 for(const field of document.querySelectorAll('.pv-frame input,#pv-drag')){
  let pointer=null
  const move=e=>{
   if(pointer!==e.pointerId)return
   const box=field.getBoundingClientRect()
   field.value=Math.round(100*(e.clientX-box.left)/box.width)
   field.dispatchEvent(new Event('input',{bubbles:true}))
  }
  field.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return
   e.preventDefault()
   pointer=e.pointerId;field.setPointerCapture(pointer);field.focus({preventScroll:true});move(e)
  })
  field.addEventListener('pointermove',move)
  field.addEventListener('pointerup',e=>{move(e);pointer=null})
  field.onpointercancel=field.onlostpointercapture=()=>{pointer=null}
 }
