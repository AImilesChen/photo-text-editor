const root=document.querySelector('#et-guide')
const $=s=>root.querySelector(s)
const all=s=>Array.from(root.querySelectorAll(s))
const asset=name=>'/assets/edit-text/'+name+'.webp'
const scenes=[
 ['shop','Coffee House','Coffee Studio',46],
 ['card','Clara','Sophie',20],
 ['cafe','Oat latte','Iced oat latte',14]
]
all('.note').forEach(d=>d.ontoggle=()=>{if(d.open)all('.note').forEach(x=>{if(x!==d)x.open=false})})
const slider=$('#et-compare input')
slider.oninput=()=>{
 $('#et-compare').style.setProperty('--v',slider.value+'%')
 slider.setAttribute('aria-valuetext',slider.value+'% original, '+(100-slider.value)+'% edited')
}
slider.oninput()
function group(selector,cb){
 const buttons=all(selector)
 buttons.forEach((b,k)=>b.onclick=()=>{buttons.forEach((x,i)=>x.setAttribute('aria-pressed',i===k));cb(k)})
}
group('#et-switch button',k=>{
 const [name,before,after,split]=scenes[k]
 $('#et-compare img').src=asset(name+'-after')
 $('#et-compare .before').src=asset(name+'-before')
 $('#et-caption').textContent=['Same lettering, new shop name.','Follow the curve of the capital S.','A longer name, same price.'][k]
 $('#observe').textContent=['Drag the divider across the photo. Watch the sign above the awning as House becomes Studio. The new name sits between the same two horizontal lines.','Drag across the card to change Clara to Sophie. Check the tall loop on the S and the way the final e finishes above the blue flowers.','Move the slider to compare the drink names. Iced oat latte takes more room than Oat latte, but the price and the next line stay in place.'][k]
 $('#et-compare img').alt='After · '+after
 $('#et-compare .before').alt='Before · '+before
 $('#et-try').dataset.artwork=name
 $('#et-try').dataset.sampleSrc=asset(name+'-before')
 slider.value=split
 slider.oninput()
})
group('#mount button',k=>{$('#mountain').src=asset(k?'book-after':'book-before');$('#mountain').alt=k?'Autumn title':'Summer title'})
group('#et-repair button',k=>{
 $('#bay').src=asset(k?'trail-after':'trail-before');$('#bay').alt=k?'Bare wood with continuous grain':'Pine Ridge trail sign'
 $('.sea .outlined').hidden=!!k;$('#toggleBay').firstChild.textContent=k?'Show the original ':'See the background '
})
$('#toggleBay').onclick=()=>$('#et-repair [aria-pressed=false]').click()
all('.reveal').forEach(btn=>btn.onclick=()=>{
 const on=btn.getAttribute('aria-pressed')!=='true'
 btn.setAttribute('aria-pressed',on);btn.querySelector('b').textContent=on?'After':'Before'
 btn.querySelector('strong').textContent=on?'Show before':'Show after'
})
all('.tips summary').forEach(s=>s.onclick=e=>{
 e.preventDefault()
 if(!s.parentNode.open){all(".tips details").forEach(d=>d.open=d===s.parentNode)
 if(matchMedia('(max-width:800px)').matches && s.getBoundingClientRect().top<document.querySelector('#site-head').offsetHeight) s.scrollIntoView({block:'start'})}
})
document.querySelector('#drop').addEventListener('click',e=>{
 if(!e.target.closest('button'))document.querySelector('#drop .upload').click()
})
