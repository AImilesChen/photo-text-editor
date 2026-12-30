import {post,signedRequest} from './billing-client.mjs'
export const tiers=[
 {name:'Lite',use:'For occasional edits',icon:'plane',cost:[8.99,9.99,99.99],pack:30,grant:60},
 {name:'Standard',use:'For regular projects',icon:'balloon',cost:[13.99,14.99,149.99],pack:70,grant:150},
 {name:'Pro',use:'For high-volume work',icon:'rocket',cost:[27.99,29.99,299.99],pack:180,grant:400}
]
const icon=s=>'<svg aria-hidden="true" class="icon"><use href="#'+s+'"/></svg>'
const dollars=n=>'$'+n.toFixed(2)

function allowance(mode){
 const count=t=>mode?t.grant:t.pack, units=t=>mode===2?t.grant*12:count(t), per=t=>dollars(t.cost[mode]/units(t))
 return {count,per}
}

export function planView(mode){
 const {count,per}=allowance(mode)
 const cards=tiers.map((t,i)=>{
  const sku=['pack','monthly','annual'][mode]+'_'+t.name.toLowerCase()
  const recommended=mode!==0&&i===1
  const amt=t.cost[mode], monthly=mode===2?amt/12:amt
  const facts=['All versions for 1 credit','Full-size PNG and JPG',mode?'Roll over credits for one month':'No expiry while account is open']
  return '<article class="card '+(recommended?'choice':'')+'">'+(recommended?'<div class="tag">'+icon('shine')+'Recommended</div>':'')+
  '<svg class="art" aria-hidden="true" viewBox="0 0 120 90"><use href="#'+t.icon+'"/></svg>'+
  '<h3>'+t.name+'</h3><p class="blurb">'+t.use+'</p>'+
  '<div class="amount"><strong class="price"><span class="currency">$</span>'+monthly.toFixed(2)+'</strong><span class="period">'+(mode?' / month':'one time')+'</span></div>'+
  '<p class="bill">'+['One payment, no renewal','Billed monthly · Cancel anytime',dollars(amt)+' billed annually'][mode]+'</p>'+
  '<div class="rate"><span class="credit">'+icon('coin')+count(t)+' credits'+(mode?' / month':'')+'</span><span class="each">≈ '+per(t)+' / image</span></div>'+
  '<button class="btn '+(recommended?'solid':'outline')+'" data-sku="'+sku+'" data-mode="'+mode+'" data-tier="'+i+'">'+(mode?'Choose '+t.name:'Buy credits')+' '+icon('arrow')+'</button>'+
  '<ul class="checks">'+facts.map(f=>'<li>'+icon('tick')+f+'</li>').join('')+'</ul></article>'
 }).join('')
 const renew=mode?'Subscriptions renew '+(mode===1?'monthly':'yearly')+' until canceled.':'Credit packs do not renew.'
 const caption='Each credit unlocks all versions of one edit. Trial credits are used before paid credits.'
 const yes='<span aria-label="Included" role="img">'+icon('tick')+'</span>',rows=[
  ['Subscription credits per month','—',...tiers.map(t=>t.grant)],
  ['Monthly price','—',...tiers.map(t=>dollars(t.cost[1]))],
  ['Annual price','—',...tiers.map(t=>dollars(t.cost[2]))],
  ['One-time credits','3',...tiers.map(t=>t.pack)],
  ['Price per pack','$0',...tiers.map(t=>dollars(t.cost[0]))],
  ['Cost per image¹','$0',...tiers.map(allowance(0).per)],
  ['Text recognition',yes,yes,yes,yes],
  ['Multiple text areas',yes,yes,yes,yes],
  ['Font and size controls',yes,yes,yes,yes],
  ['Compare versions',yes,yes,yes,yes],
  ['Full-size PNG and JPG',yes,yes,yes,yes]
 ]
 const matrix=rows.map(([h,...cells])=>'<tr><th scope="row">'+h+'</th>'+cells.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')
 return {cards,caption,renew,matrix}
}

if(typeof document!=='undefined'){
 const $=s=>document.querySelector(s)
 const tabs=[...document.querySelectorAll('.switch button')]
 function render(mode){
  tabs.forEach((b,i)=>{b.setAttribute('aria-checked',i+1===mode);b.tabIndex=i+1===mode?0:-1})
  const view=planView(mode)
  $('#cards').innerHTML=view.cards
  $('#renew').textContent=view.renew
 }
 for(const group of document.querySelectorAll('.grid'))group.addEventListener('click',event=>{
  const btn=event.target.closest('[data-tier]')
  if(btn)go(btn,'checkout',{sku:btn.dataset.sku})
 })
 tabs.forEach((b,i)=>{
  b.onclick=()=>render(i+1)
  b.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
   e.preventDefault()
   render(2-i)
   tabs[1-i].focus()
  }
 })
 $('#trial-login').onclick=()=>$('#login-open').click()
 const params=new URLSearchParams(location.search),order=params.get('paid')
 const status=$('#billing-message'),manage=$('#manage-plan'),summary=$('#billing-summary')
 let timer,revision=0
 function message(t){status.hidden=!t;status.textContent=t}
 async function refresh(attempt=0){
  const seq=++revision
  clearTimeout(timer)
  try{
   const info=await post('status',{order})
   if(seq!==revision)return
   const sub=info.subscription
   $('#trial-count').textContent=info.trial+' of 3 trial credits left'
   summary.textContent=info.trial+' trial credits left · '+(info.credits-info.trial)+' paid credits'+(sub?' · '+sub.sku.replace('_',' ')+' ('+sub.state.replace('_',' ')+')':'')
   manage.hidden=!info.customer
   if(order){
    if(['paid','active'].includes(info.order)&&info.granted){
     message('Payment confirmed. Your credits are ready.')
     window.dispatchEvent(new Event('pte-spent'))
    }
    else if(['failed','ended','expired'].includes(info.order))message('Payment was not completed. Check your billing details.')
    else{
     message('Waiting for payment confirmation. Check your balance before paying again.')
     if(attempt<12)timer=setTimeout(()=>refresh(attempt+1),3000)
    }
   }
  }catch(e){if(seq!==revision)return;$('#trial-count').textContent='Trial balance unavailable';message(e.status===401?'Sign in to see your balance.':'Couldn’t check your balance. Refresh this page to retry.')}
 }
 window.addEventListener('pte-session',e=>{
  $('#trial-login').hidden=e.detail.signedIn
  $('#trial-editor').hidden=!e.detail.signedIn
  $('#trial-count').textContent=e.detail.signedIn?'Checking balance…':'3 free trial credits'
  if(e.detail.signedIn)refresh()
  else{revision++;clearTimeout(timer);summary.textContent='';manage.hidden=true;if(order)message('Sign in to check your payment.')}
 })
 if(params.has('canceled'))message('Checkout canceled. You can choose another plan.')
 let resetBilling
 window.addEventListener('pageshow',event=>{if(event.persisted)resetBilling?.()})
 async function go(button,action,data){
  if(resetBilling)return
  const controls=document.querySelectorAll('[data-tier],.switch button,[data-view],#manage-plan')
  const label=[...button.childNodes]
  resetBilling=()=>{
   button.replaceChildren(...label)
   button.removeAttribute('aria-busy')
   for(const control of controls)control.disabled=false
   resetBilling=null
  }
  for(const control of controls)control.disabled=true
  button.setAttribute('aria-busy','true')
  button.textContent='Opening Stripe…'
  message('')
  try{
   const res=await signedRequest(action,data,'Sign in to continue')
   if(!res)return resetBilling()
   const url=new URL(res.url)
   const origin=action==='checkout'?'https://checkout.stripe.com':'https://billing.stripe.com'
   if(url.origin!==origin)throw Error()
   location.assign(url.href)
  }catch(e){
   resetBilling()
   message(e.message==='subscription_exists'?'You already have a subscription. Choose Manage billing to review it.':e.message==='pending'?'We’re confirming your payment. Check your balance before trying again.':'Couldn’t open Stripe. Please retry or contact support@phototexteditor.net.')
   status.scrollIntoView({block:'center'})
  }
 }
 manage.onclick=()=>go(manage,'portal',{})
 if(!document.getElementById('site-head')){
  $('.hamb').onclick=()=>$('.hamb').setAttribute('aria-expanded',$('#nav').classList.toggle('open'))
  $('#nav').onclick=()=>{$('#nav').classList.remove('open');$('.hamb').setAttribute('aria-expanded','false')}
 }

 document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
  const i=+btn.dataset.view
  if(i)render(i)
  const area=i?$('#subscriptions'):$('#packs')
  const focus=i?tabs[i-1]:area.querySelector('[data-tier]')
  focus.focus({preventScroll:true})
  area.scrollIntoView()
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
