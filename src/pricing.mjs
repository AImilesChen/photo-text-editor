const tiers=[
 {name:'Lite',use:'For occasional edits',icon:'plane',cost:[8.99,9.99,99.99],pack:30,grant:60},
 {name:'Standard',use:'For regular projects',icon:'balloon',cost:[13.99,14.99,149.99],pack:70,grant:150},
 {name:'Pro',use:'For high-volume work',icon:'rocket',cost:[27.99,29.99,299.99],pack:180,grant:400}
]
const icon=s=>'<svg aria-hidden="true" class="icon"><use href="#'+s+'"/></svg>'
const dollars=n=>'$'+n.toFixed(2)
const period=['One-time pack','Monthly','Annual']

function allowance(mode){
 const count=t=>mode?t.grant:t.pack, units=t=>mode===2?t.grant*12:count(t), per=t=>dollars(t.cost[mode]/units(t))
 return {count,units,per}
}

export function planView(mode){
 const {count,units,per}=allowance(mode)
 const cards=tiers.map((t,i)=>{
  const amt=t.cost[mode], monthly=mode===2?amt/12:amt
  const facts=['All versions for 1 credit','Full resolution, no watermark',mode?'Roll over credits for one month':'Use credits at your own pace']
  return '<article class="card '+(i===1?'choice':'')+'">'+(i===1?'<div class="tag">'+icon('shine')+'Recommended</div>':'')+
  '<svg class="art" aria-hidden="true" viewBox="0 0 120 90"><use href="#'+t.icon+'"/></svg>'+
  '<h2>'+t.name+'</h2><p class="blurb">'+t.use+'</p>'+
  '<div class="amount"><strong class="price"><span class="currency">$</span>'+monthly.toFixed(2)+'</strong><span class="period">'+(mode?' / month':'one time')+'</span></div>'+
  '<p class="bill">'+['One payment, no renewal','Billed monthly · Cancel anytime',dollars(amt)+' billed annually'][mode]+'</p>'+
  '<div class="rate"><span class="credit">'+icon('coin')+count(t)+' credits'+(mode?' / month':'')+'</span><span class="each">≈ '+per(t)+' / image</span></div>'+
  '<button class="btn '+(i===1?'solid':'outline')+'" aria-haspopup="dialog" data-tier="'+i+'">'+('View '+t.name+' details')+' '+icon('arrow')+'</button>'+
  '<ul class="checks">'+facts.map(f=>'<li>'+icon('tick')+f+'</li>').join('')+'</ul></article>'
 }).join('')
 const renew=mode?'Subscriptions renew '+(mode===1?'monthly':'yearly')+' until canceled.':'Credit packs do not renew.'
 const caption=mode===2?'Annual plans include 12 monthly credit grants.':mode?'Monthly plans give you a new credit allowance each month.':'A one-time pack would cover multiple projects without a subscription.'
 const yes='<span aria-label="Included" role="img">'+icon('tick')+'</span>',rows=[
  [mode?'Credits per month':'Credits per pack','—',...tiers.map(count)],
  ...(mode===2?[['Credits per year','—',...tiers.map(t=>units(t).toLocaleString('en-US'))]]:[]),
  ['Cost per image¹','—',...tiers.map(per)],
  ['Text recognition',yes,yes,yes,yes],
  ['Multiple text areas',yes,yes,yes,yes],
  ['Font and size controls',yes,yes,yes,yes],
  ['Compare versions',yes,yes,yes,yes],
  ['PNG and JPG export',yes,yes,yes,yes],
  ['Watermark-free files','—',yes,yes,yes],
  ['Unlock all versions','—','1 credit','1 credit','1 credit']
 ]
 const matrix=rows.map(([h,...cells])=>'<tr><th scope="row">'+h+'</th>'+cells.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')
 return {cards,caption,renew,matrix}
}

if(typeof document!=='undefined'){
 const $=s=>document.querySelector(s)
 const tabs=[...document.querySelectorAll('.switch button')],panel=$('#panel')
 let mode=1
 function render(key){
  mode=key
  tabs.forEach((b,i)=>{b.setAttribute('aria-checked',i===key);b.tabIndex=i===key?0:-1})
  const view=planView(mode)
  $('#cards').innerHTML=view.cards
  $('#matrix').innerHTML=view.matrix
  $('#caption').textContent=view.caption
  $('#renew').textContent=view.renew
 }
 $('#cards').addEventListener('click',event=>{
  const btn=event.target.closest('[data-tier]')
  if(btn)review(Number(btn.dataset.tier))
 })
 for(const btn of panel.querySelectorAll('[data-close]'))btn.addEventListener('click',()=>panel.close())
 tabs.forEach((b,i)=>{b.onclick=()=>render(i);b.onkeydown=e=>{const k=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key);if(k<0)return;e.preventDefault();render((i+(k%2?1:2))%3);tabs[mode].focus()}})
 function show(title,content){$('#body').innerHTML='<h2 id="dlgTitle">'+title+'</h2>'+content;panel.showModal()}
 function review(i){
  const t=tiers[i],price=t.cost[mode],{count,units}=allowance(mode)
  show(t.name+' · '+period[mode],'<p>'+[count(t)+' credits added once. No subscription.',count(t)+' credits each month. Cancel before the next renewal to stop future charges.',units(t).toLocaleString('en-US')+' credits per year, delivered in 12 monthly batches of '+count(t)+'.'][mode]+'</p>'+
  '<div class="billbox"><div class="line"><span>First credit grant</span><b>'+count(t)+' credits</b></div><div class="line"><span>Renewal</span><span>'+['None',dollars(price)+' / month',dollars(price)+' / year'][mode]+'</span></div><div class="line"><span>Total before tax</span><span>'+dollars(price)+'</span></div></div><p>Purchases are not available yet. You can edit and download for free today.</p>')
 }
 panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}})
 $('.hamb').onclick=()=>$('.hamb').setAttribute('aria-expanded',$('#nav').classList.toggle('open'))
 $('#nav').onclick=()=>{$('#nav').classList.remove('open');$('.hamb').setAttribute('aria-expanded','false')}

 document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
  const i=+btn.dataset.view
  render(i)
  tabs[i].focus({preventScroll:true})
  $('#plans').scrollIntoView()
 }))
 const slider=$('.reveal input'),splitButtons=[...document.querySelectorAll('[data-split]')]
 function splitState(){
  for(const btn of splitButtons)btn.setAttribute('aria-pressed',String(btn.dataset.split===slider.value))
  const pos=Number(slider.value)
  const tags=document.querySelectorAll('.reveal span')
  tags[0].hidden=pos<21
  tags[1].hidden=pos>75
  $('.reveal i').hidden=pos===0||pos===100
 }
 for(const btn of splitButtons)btn.addEventListener('click',()=>{slider.value=btn.dataset.split;slider.dispatchEvent(new Event('input'))})
 slider.addEventListener('input',()=>{
  slider.parentNode.style.setProperty('--pos',slider.value+'%')
  slider.setAttribute('aria-valuetext',slider.value+'% original')
  splitState()
 })
 splitState()
}
