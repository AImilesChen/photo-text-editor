import {post,downloadAccess,stamp} from './billing-client.mjs'
import {bundle,saveFile} from './results.mjs'
import {list,prefer,remove,restore,select,draw,ttl} from './library.mjs'
const $=s=>document.querySelector(s)
const icons={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6 M12 7v5l3 2',
 card:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2 M3 9h18 M6 16h4',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0',
 down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
 arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',up:'M12 20V4m-6 6 6-6 6 6',
 out:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5', close:'M6 6l12 12M18 6 6 18', check:'m4 12 5 5L20 6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',share:'M14 3h7v7M21 3 10 14M11 4H5a2 2 0 0 0-2 2v13q0 2 2 2h13q2 0 2-2v-6',
 upload:'M4 15v4q0 2 2 2h12q2 0 2-2v-4 M12 16V3m-5 5 5-5 5 5',
 download:'M4 15v4q0 2 2 2h12q2 0 2-2v-4 M12 3v13m-5-5 5 5 5-5',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
 edit:'m4 15-1 6 6-1L21 8l-5-5z M13 6l5 5',device:'M5 4h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M12 18v3m-4 0h8',
 folder:'M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18',
 receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6M9 12h6M9 16h3',
 photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 4-5 5 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 settings:'M4 7h7m5 0h4M4 17h4m5 0h7M16 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M13 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 more:'M4 12h.1m7.8 0h.1m7.8 0h.1',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',unlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8-1M12 14v3',
 cal:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
 zoom:'M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
 refresh:'M3 10a9 9 0 0 1 16-4l2 3M21 3v6h-6M21 14A9 9 0 0 1 5 18l-2-3m0 6v-6h6',
 compare:'M12 2v20M8 4H3v16h5M16 4h5v16h-5',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 shield:'M12 2 4 5v7q0 6 8 10 8-4 8-10V5zM8 12l3 3 5-6',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0m-2 5.5 5 5',
 sparkle:'M10 4q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8M19 2v6m-3-3h6',
 handle:'M8 8l-4 4 4 4m8-8 4 4-4 4',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1'
}
const ic=(id,size=18)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${id==='more'?3.6:1.8}" aria-hidden="true">${id==='coin'?'<use href="#coin"/>':'<path d="'+icons[id]+'"/>'}</svg>`
const iconArt=id=>'<svg class="planart" viewBox="0 0 120 90" aria-hidden="true"><use href="#'+id+'"/></svg>'

const btn=(a,t,c='',l='')=>'<button type="button" data-a="'+a+'" class="'+c+'" '+(l?'aria-label="'+l+'" title="'+l+'"':'')+'>'+t+'</button>'

const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

const root=$('#member'),popup=$('#popup')
let user,state,local,record,seq=0,filter='all',offset=0,variant=0,mode='Compare',format='PNG',downloading=false,timer,urls=[],expiration
const date=(t,time=false)=>t?new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',...(time?{hour:'numeric',minute:'2-digit'}:{})}):'—'
const day=t=>date(t*1000)
const section=()=>location.hash.slice(1)
const historyPage=location.pathname==='/history'
const link=(href,text,c='link')=>'<a href="'+href+'" class="'+c+'">'+text+'</a>'
const heading=(name,action='')=>'<div class="split title"><h1>'+name+'</h1>'+action+'</div>'
const sub=(name,action='')=>'<div class="split sub"><h2>'+name+'</h2>'+action+'</div>'
const tag=(v,ok=true)=>'<span class="tag '+(ok?'ok':'neutral')+'">'+v+'</span>'
const nameOf=g=>safe((g.changes[0].to||g.changes[0].from||'Image edit').slice(0,48))
const unlocked=g=>state?.unlocks?.includes(g.batch)
const flag=g=>state?unlocked(g)?tag(ic('unlock',13)+'Unlocked'):tag('Preview',false):''
const url=g=>'/history#'+g.batch
const again=g=>link('/#resume='+g.batch,ic('edit',16)+'Edit again','outline')
const find=id=>local.items.find(g=>g.batch===id)
const size=()=>local.bytes&&local.bytes<100000?Math.ceil(local.bytes/1000)+' KB':((local.bytes||0)/1000000).toFixed(1)+' MB'
const notice=text=>'<p class="notice">'+text+'</p>'
function thumb(g,i=0){
 const src=URL.createObjectURL(g.thumbs[i]);urls.push(src)
 return '<img loading="lazy" alt="" src="'+src+'">'
}
function clear(){
 clearTimeout(expiration);record=null
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 root.replaceChildren()
 popup.close();popup.replaceChildren();$('#notice').textContent=''
}
function toast(message){
 clearTimeout(timer);$('#notice').textContent=message;$('#notice').className='show'
 timer=setTimeout(()=>$('#notice').className='',4500)
}
function modal(title,html){
 popup.innerHTML=sub(title,btn('close',ic('close'),'square','Close'))+html
 popup.showModal()
}
function identity(){
 const email=safe(user.email)
 return '<div class="identity"><span class="avatar large">'+safe(Array.from(user.email)[0].toUpperCase())+'</span><div><b>'+email.split('@')[0]+'</b><small title="'+email+'">'+email+'</small></div></div>'
}
function sidebar(){
 const links=[['','Overview','grid'],['credits','Credits & usage','coin'],['billing','Plans & billing','card'],['history','History','clock'],['settings','Settings','settings']]
 return '<aside class="sidebar">'+identity()+'<div class="sidenav">'+links.map(([key,title,icon])=>
 '<a href="'+(key==='history'?'/history':'/account'+(key?'#'+key:''))+'" aria-label="'+title+'" class="menuitem '+(section()===key?'chosen ':'')+(key==='settings'?'settingslink':'')+'">'+ic(icon)+'<span class="long">'+title+'</span>'+(key==='settings'?'':'<span class="short">'+(key==='billing'?'Billing':title.split(' ')[0])+'</span>')+'</a>').join('')+'</div>'+link('/',ic('back')+'Back to editor','back')+'</aside>'
}
const planName=sku=>safe(sku.split('_').reverse().map(v=>v[0].toUpperCase()+v.slice(1)).join(' · '))
const source=k=>state.sources.find(v=>v.kind===k)||{amount:0}
function credits(){
 const n=state.credits,p=source('pack').amount,s=source('subscription')
 return '<div class="amount">'+n+ic('coin',28)+'</div><div class="meter"><i style="width:'+100*(n-p)/(n||1)+'%"></i><i style="width:'+100*p/(n||1)+'%"></i></div><div class="row legend">'+
 (state.trial?'<span>Trial <b>'+state.trial+'</b></span>':'')+(s.amount?'<span>Subscription <b>'+s.amount+'</b></span>':'')+(p?'<span class="pack">One-time <b>'+p+'</b></span>':'')+
 (!n?'No credits remaining':'')+'</div>'+(s.expiry?'<small class="expiry">Next expiry · '+day(s.expiry)+'</small>':'')
}
const plans=()=>link('/pricing#subscriptions','View subscriptions','primary')
const portal=()=>btn('portal','Manage billing'+ic('share',16),'outline')
function plan(billing=false){
 const s=state.subscription,grant=source('subscription')
 const label=s?planName(s.sku):state.credits-state.trial?'No subscription':'Free'
 const body='<span class="sidecaption">Current plan</span><div class="planname">'+label+(s?tag(safe(s.state.replace('_',' ')),s.state==='active'):'')+'</div>'+
 '<p>'+(s?grant.next?'Next credit grant · '+day(grant.next):'See Stripe for renewal details.':state.trial?state.trial+' trial credit'+(state.trial===1?'':'s')+' left':'No active subscription')+'</p>'+iconArt(s?'balloon':'parcel')
 if(!billing)return '<section class="plan box">'+body+link('/account#billing','Plans & billing '+ic('arrow',16))+'</section>'
 return '<section class="box billplan"><div class="billtop">'+body+'<div class="row notice">'+(s&&state.customer?portal():s?btn('retry','Refresh','outline'):plans())+link('/pricing#packs','Buy credits')+'</div></div></section>'
}
function empty(){
 return '<div class="box empty">'+ic('photo',30)+'<h2>'+(local.error?'Local history unavailable':'No edits on this browser')+'</h2><p>'+(local.error?'Check browser storage or try again.':'Choose Save on this device after generating a result.')+'</p>'+(local.error?btn('retry','Retry','outline'):link('/','Open editor','primary'))+'</div>'
}
function recent(){
 return local.items.length?'<div class="recents">'+local.items.slice(0,3).map(g=>link(url(g),'<div class="cover">'+thumb(g,g.selected)+(unlocked(g)?'<span class="tinycheck">'+ic('unlock',14)+'</span>':'')+'</div><div class="split"><b>'+nameOf(g)+'</b>'+ic('right',15)+'</div><small>'+date(g.created,true)+'</small>','recent')).join('')+'</div>':empty()
}
const retry=()=>notice('Could not load the latest balance. '+btn('retry','Retry','blue'))
const ledger='<div id="ledger" aria-live="polite">Loading…</div>'
const helpLinks='<div class="billing-help">'+link('/refund-policy','Refund policy')+link('/refund-policy#cancel','Cancel subscription')+link('mailto:support@phototexteditor.net','Contact support')+'</div>'
const reasons={refund:'Request a refund',withdrawal:'Withdraw from contract',duplicate:'Duplicate charge',missing:'Missing credits',technical:'Technical error'}
const when=t=>new Date(t*1000).toISOString().replace('T',' ').slice(0,19)+' UTC'
let currentReceipt=''
function receipt(order,r){
 const statement=r.kind==='withdrawal'?'I withdraw from the contract for this order.':reasons[r.kind]
 currentReceipt=['Photo Text Editor',statement,'Order '+order,'Billing period '+when(r.period),
  'Received '+when(r.created),'Reference '+r.id,'Status '+r.state,'support@phototexteditor.net'].join('\n')
 modal('Request receipt','<p class="notice">Save this acknowledgment for your records. It confirms receipt only. A refund request does not stop automatic renewal.</p><pre class="receipt">'+safe(currentReceipt)+'</pre>'+
  btn('receipt','Save receipt','primary full')+btn('close','Done','outline full'))
}
async function requestOptions(owner,order,withdraw){
 const {periods,requests}=await post('periods',{account:owner,order})
 if(user?.id!==owner)return
 const fields='<label class="request-field">Billing period<select id="request-period">'+periods.map(p=>
  '<option value="'+p.period+'">'+day(p.period)+(p.reason==='refunded'?' · Refunded':p.held?' · On hold':p.refunded?' · Partly refunded':'')+'</option>').join('')+'</select></label>'
 const prior=requests.map((r,i)=>btn('prior:'+i,reasons[r.kind]+' · '+day(r.created)+' · '+safe(r.state),'outline full')).join('')
 const reason=withdraw?'withdrawal':'refund'
 modal(withdraw?'Withdraw from contract':'Request a refund',notice('Order '+safe(order.slice(-8))+' · We use the email on your account to identify you and reply.')+
  fields+(withdraw?notice('I withdraw from the contract for this order. You can save the acknowledgment immediately after confirming.'):
   '<label class="request-field">Reason<select id="request-kind">'+Object.entries(reasons).filter(([k])=>k!=='withdrawal').map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
   notice('We review requests individually. To stop the next renewal, use Manage billing.'))+
  link('/refund-policy','Read the refund policy')+'<p role="alert" id="request-error"></p>'+
  btn('submitrequest:'+order+':'+reason,withdraw?'Confirm withdrawal':'Submit request','primary full')+
  btn('close','Go back','outline full')+(prior?'<h3>Previous receipts</h3>'+prior:''))
 popup.querySelectorAll('[data-a^="prior:"]').forEach((b,i)=>b.onclick=e=>{e.stopPropagation();receipt(order,requests[i])})
}
function accountPage(){
 const key=section()
 if(key==='settings')return heading('Settings')+'<section class="box preferences">'+identity()+'<div class="row notice">'+btn('logout','Sign out','outline')+btn('forget','Clear history and sign out','outline')+'</div></section>'+
 '<section class="box preferences">'+sub('Save on this device',btn('toggle','<i></i>','toggle '+(local.auto?'yes':''),'Local history '+(local.auto?'on':'off')))+'<p>Keep up to 20 edits for 7 days here. Other browsers won’t see them. Turning off saving keeps existing edits. Avoid saving on shared devices.</p><small>'+(local.error?'Storage unavailable':local.items.length+' of 20 edits · '+size()+' · 100 MB shared browser limit')+'</small>'+link('/history','View history')+(local.items.length?btn('clear','Clear local history','outline full red'):'')+'</section>'+
 '<section class="box preferences">'+sub('Delete account')+'<p>Other browsers may retain local copies until you clear them.</p>'+btn('delete','Delete account','outline red')+'</section>'
 if(key==='billing')return heading('Plans & billing',state?.customer&&!state.subscription?portal():'')+(state?plan(true):retry())+helpLinks+sub('Order history')+ledger+notice('For invoices and cancellations, open Manage billing. To see a request receipt again, select Request a refund on that order.')
 if(key==='credits')return heading('Credits & usage',link('/pricing#packs',ic('plus')+'Get credits','primary'))+
 (state?'<section class="box totals"><div><span class="sidecaption">Available credits</span>'+credits()+'</div><div class="sources">'+[['trial','Trial'],['subscription','Subscription'],['pack','One-time']].map(([k,t])=>{
 const g=source(k);return '<div class="source"><span>'+t+'</span><b>'+g.amount+'</b><small>'+(g.expiry?'Next expiry '+day(g.expiry):k==='subscription'?'—':'No expiry')+'</small></div>'
 }).join('')+'</div></section>':retry())+'<div class="tip">'+ic('coin',17)+'One credit unlocks all versions. Repeat downloads are free.</div>'+
 sub('Credit activity','<div class="tabs">'+['All','Added','Used'].map(v=>btn('filter:'+v.toLowerCase(),v,filter===v.toLowerCase()?'on':'')).join('')+'</div>')+ledger
 return heading('Account overview',link('/',ic('plus')+'New edit','primary'))+(state?'<div class="summary">'+plan()+'<section class="box creditbox">'+
 '<div class="split"><span class="sidecaption">Available credits</span>'+link('/account#credits','View usage '+ic('arrow',16))+'</div>'+credits()+'</section></div>':retry())+
 sub('Recent edits',link('/history','View history '+ic('arrow',16)))+recent()+sub('Recent activity',link('/account#credits','See all '+ic('arrow',16)))+ledger
}
async function loadRows(){
 const container=$('#ledger')
 if(!container)return
 const orders=section()==='billing',full=section()==='credits'||orders
 try{
  const data=await post(orders?'orders':'activity',{account:user.id,filter,offset})
  if(!container.isConnected)return
  const labels={trial:'Free trial',pack:'Credit purchase',subscription:'Subscription grant',unlock:'Image unlocked',expired:'Credits expired',hold:'Credits on hold',refund:'Refund adjustment',bonus:'Support credit',adjust:'Support adjustment'}
  const rows=data.rows.slice(0,full?20:3).map(r=>{
   if(orders)return '<div class="entry"><div><b>'+planName(r.sku)+'</b><small>Order '+safe(r.reference)+(r.payments?' · '+r.payments+' payment'+(r.payments===1?'':'s'):'')+'</small></div><span>'+day(r.created)+'</span>'+tag(r.adjusted?'Refund activity':r.held?'On hold':safe(r.state.replace('_',' ')),!r.held&&!r.adjusted&&['paid','active'].includes(r.state))+
    (r.state==='open'?'':'<div class="billing-help">'+btn('request:'+safe(r.id),'Request a refund','blue')+btn('withdraw:'+safe(r.id),'Withdraw from contract','blue')+'</div>')+'</div>'
   const g=find(r.batch)
   return '<div class="entry"><div class="row name">'+(g?link(url(g),thumb(g),'mini'):'<span class="glyph '+(r.delta>0?'added':'')+'">'+ic(r.delta>0?'plus':'photo')+'</span>')+'<div><b>'+(g?nameOf(g):labels[r.kind])+'</b><small>'+(g?labels[r.kind]:r.batch?'Edit '+safe(r.batch.slice(0,8)):'')+'</small></div></div><span class="date">'+(r.stamp?day(r.stamp):'')+'</span><b class="'+(r.delta>0?'green':'')+'">'+(r.delta>0?'+':'')+r.delta+'</b></div>'
  }).join('')
  container.innerHTML='<div class="box table '+(orders?'bills':'')+'">'+(rows||'<p class="empty">No '+(orders?'orders':'activity')+' yet.</p>')+'</div>'+(full?'<div class="row pager">'+(offset?btn('prev','Previous','outline'):'')+(data.more?btn('next','Next','outline'):'')+'</div>':'')
 }catch{if(container.isConnected)container.innerHTML=notice('Records unavailable. '+btn('retry','Retry','blue'))}
}

const version=i=>'ABCD'[i]
const download=(g,i,caption)=>btn('save:'+g.batch+':'+i,ic('download',17)+caption,caption?'primary':'square',caption||'Download '+version(i))
const more=g=>btn('more:'+g.batch,ic('more',20),'square','Edit options')
function gallery(){
 return link('/',ic('back',17)+'Back to editor','back')+heading('History & results',link('/account#settings',ic('settings',17)+'Storage settings','outline'))+
 '<p class="local">'+ic('device',16)+(local.auto?'Saved here for up to 7 days':'Saving is off on this browser')+' · '+size()+' used · 100 MB shared</p>'+
 (!state?retry():'')+(local.items.map(g=>'<section class="box group"><div class="split ghead"><div class="row"><h2>'+nameOf(g)+'</h2>'+flag(g)+'<span class="gdate">'+date(g.created,true)+'</span></div>'+more(g)+'</div>'+
 '<div class="versions">'+g.thumbs.map((_,i)=>'<div class="vcard">'+link(url(g)+'/'+i,thumb(g,i)+'<span>'+version(i)+'</span><i>'+ic('zoom')+'</i>','vimage')+'<div class="split"><b>'+safe(g.labels[i])+'</b>'+download(g,i,'')+'</div></div>').join('')+'</div>'+
 '<div class="split grow"><div class="row change">'+changes(g)+'</div><div class="row">'+again(g)+download(g,'all',!unlocked(g)?'Download options':g.thumbs.length>1?'Download all ('+g.thumbs.length+')':'Download')+'</div></div></section>').join('')||empty())
}
function changes(g){
 return g.changes.map(v=>'<s>'+safe(v.from||'Selection')+'</s>'+ic('arrow',14)+'<b>'+safe(v.to)+'</b>').join(' ')
}
function detail(g){
 const comparing=mode==='Compare'
 return link('/history',ic('back')+'History & results','back')+heading(nameOf(g),'<div class="row">'+flag(g)+more(g)+'</div>')+
 '<div class="workbench"><section class="box view"><div class="split viewbar"><div class="tabs">'+['Before','Compare','After'].map(v=>btn('mode:'+v,v,v===mode?'on':'')).join('')+'</div>'+btn('zoom',ic('zoom'),'square','Enlarge')+'</div>'+
 '<div class="stage"><div class="compare" style="--pos:50%"><canvas></canvas>'+(comparing?'<canvas class="cut"></canvas><div class="sides"><span>Before</span><span>After</span></div><div class="divider"><i>'+ic('handle',21)+'</i></div><input id="drag" type="range" aria-label="Compare original and result" min="0" max="100" value="50">':'')+'</div></div>'+
 '<div class="split meta">'+date(g.created,true)+'<span>'+g.width+' × '+g.height+' px</span></div></section>'+
 '<aside class="box controls">'+sub('Versions','<small>'+version(variant)+' · '+safe(g.labels[variant])+'</small>')+
 '<div class="thumbstrip">'+g.thumbs.map((_,i)=>btn('variant:'+i,thumb(g,i)+'<span>'+version(i)+'</span>',i===variant?'selected':'','Version '+version(i))).join('')+'</div>'+
 '<div class="edits">'+g.changes.map(c=>'<small>Original text</small><s>'+safe(c.from||'Selection')+'</s><small>New text</small><strong>'+safe(c.to)+'</strong>').join('')+'</div>'+
 link('/#resume='+g.batch,ic('edit',16)+'Edit again','outline full')+
 '<label class="split format"><b>Format</b><select id="format"><option>PNG</option><option '+(format==='JPG'?'selected':'')+'>JPG</option></select></label>'+
 btn('save:'+g.batch+':'+variant,ic('download')+'Download '+format,'primary full')+
 (g.versions.length>1?btn('save:'+g.batch+':all','Download all ('+g.versions.length+')','blue full'):'')+
 '<p class="hint">'+(unlocked(g)?'Already unlocked. No extra credits needed.':'Watermarked downloads are free.')+'</p></aside></div>'
}
function paint(c,original=false){
 c.width=record.width;c.height=record.height
 const ctx=c.getContext('2d',{willReadFrequently:true})
 if(original)ctx.putImageData(record.original,0,0)
 else draw(ctx,record.image,record.versions[variant])
}
function showVersion(){
 const g=record
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 root.innerHTML=detail(g)
 paint($('.compare canvas'),mode==='Before')
 if($('#drag')){
  paint($('.cut'),true)
  $('#drag').oninput=e=>$('.compare').style.setProperty('--pos',e.target.value+'%')
 }
 $('#format').onchange=e=>{format=e.target.value;showVersion()}
}
async function exportGroup(g,n){
 if(downloading)return
 downloading=true
 const owner=user.id
 try{
  const item=record?.batch===g.batch?record:await restore(owner,g.batch)
  if(user?.id!==owner||Date.now()>=item.created+ttl)return
  const access=await downloadAccess(item.batch,owner)
  if(!access||user?.id!==owner)return
  const c=document.createElement('canvas')
  c.width=item.width;c.height=item.height
  const ctx=c.getContext('2d',{willReadFrequently:true}),files=[]
  const jpeg=n!=='all'&&record&&format==='JPG'
  for(const [i,rows] of item.versions.entries()){
   if(n!=='all'&&+n!==i)continue
   draw(ctx,item.image,rows)
   if(jpeg){ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.restore()}
   if(access.marked)stamp(c)
   const file=await new Promise(ok=>c.toBlob(ok,jpeg?'image/jpeg':'image/png',.95))
   if(!file?.size)throw Error()
   files.push({file,name:'edited-'+version(i)+(jpeg?'.jpg':'.png')})
  }
  const zip=files.length>1,file=zip?await bundle(files):files[0].file
  if(!file?.size||user?.id!==owner||Date.now()>=item.created+ttl||!await access.confirm())throw Error()
  if(user?.id===owner)saveFile(file,zip?'photo-text-results.zip':files[0].name)
 }catch{toast('Download unavailable. Check your account and try again.')}
 finally{downloading=false}
}
async function render(){
 const turn=++seq
 clear()
 root.className='wrap'
 if(!user?.id){
  root.innerHTML='<div class="empty">'+heading(historyPage?'History & results':'My account')+notice('Sign in to continue.')+btn('login','Sign in','primary')+'</div>'
  return
 }
 const owner=user.id
 root.innerHTML='<p role="status" class="empty">Loading…</p>'
 const data=await list(owner).catch(()=>({items:[],error:true}))
 if(turn!==seq)return
 local=data
 if(local.items.length)expiration=setTimeout(render,Math.max(0,local.items.at(-1).created+ttl-Date.now()+5))
 if(!historyPage){
  root.className='wrap dash'
  root.innerHTML=sidebar()+'<div class="pane">'+accountPage()+'</div>'
  loadRows()
 }else if(!section()){
  root.className='wrap gallery'
  root.innerHTML=gallery()
 }else{
  const [batch,index]=section().split('/')
  root.className='wrap detail'
  try{
   const g=await restore(owner,batch)
   if(turn!==seq)return
   record=g
   variant=index!==undefined&&g.versions[+index]?+index:g.selected
   showVersion()
   select(owner,batch,variant).catch(()=>{})
  }catch{
   if(turn===seq)root.innerHTML='<div class="empty">'+notice('Edit expired or unavailable in this browser. Check the original device and fonts.')+link('/history','Back to history','primary')+'</div>'
  }
 }
}
function routes(){
 offset=0;filter='all';mode='Compare';format='PNG'
 render();scrollTo(0,0)
}
window.addEventListener('hashchange',routes)
window.addEventListener('pte-session',e=>{
 const prev=user?.id
 user=e.detail.user;state=null
 if(!user||prev!==user.id){
  local=null;clear();seq++
  if(!user)routes()
  else root.innerHTML='<p class="empty">Loading your account…</p>'
 }
})
window.addEventListener('pte-balance',e=>{
 if(!user||e.detail&&e.detail.account!==user.id)return
 state=e.detail
 if(!popup.open){
  if(record&&historyPage&&local?.items.length){
   const g=record
   if(Date.now()>=g.created+ttl)render()
   else showVersion()
  }else render()
 }
})
window.addEventListener('pte-session-failed',()=>{root.innerHTML='<div class="empty">Account unavailable. '+btn('retry','Retry','outline')+'</div>'})
if(window.pteUser!==undefined){user=window.pteUser;if(user)window.dispatchEvent(new Event('pte-refresh'));else render()}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]')
 if(!b)return
 const [a,v,n]=b.dataset.a.split(':'),owner=user?.id
 try{
  if(a==='login')return $('#login-open').click()
  if(a==='retry')return location.reload()
  if(a==='close')return popup.close()
  if(!owner)return
  if(a==='request'||a==='withdraw'){b.disabled=true;await requestOptions(owner,v,a==='withdraw');return}
  if(a==='submitrequest'){
   b.disabled=true
   const dialogButton=b
   try{
    const {receipt:r}=await post('request',{account:owner,order:v,period:Number($('#request-period').value),
     kind:n==='withdrawal'?n:$('#request-kind').value,confirm:true})
    if(user?.id===owner&&popup.open&&dialogButton.isConnected)receipt(v,r)
   }catch{
    if(dialogButton.isConnected)$('#request-error').textContent='Receipt unavailable. Retry or email support@phototexteditor.net. Retrying the same request is safe.'
   }
   return
  }
  if(a==='receipt'){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([currentReceipt],{type:'text/plain;charset=utf-8'}))
   a.download='photo-text-editor-receipt.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   return
  }
  if(a==='logout'||a==='delete')return window.dispatchEvent(new Event('pte-'+(a==='logout'?'signout':a)))
  if(a==='portal'){
   b.disabled=true
   const result=await post('portal',{account:owner,fromAccount:true})
   if(owner===user?.id&&new URL(result.url).origin==='https://billing.stripe.com')location.assign(result.url)
   return
  }
  if(a==='save')return exportGroup(find(v),n)
  if(a==='zoom'){modal(nameOf(record),'<div class="zoom"><canvas></canvas></div>');paint($('.zoom canvas'),mode==='Before');return}
  if(a==='mode'){mode=v;showVersion();return}
  if(a==='variant'){
   variant=+v;mode='After';showVersion()
   history.replaceState(null,'',url(record)+'/'+variant)
   await select(owner,record.batch,variant);return
  }
  if(a==='more')return modal(nameOf(find(v)),notice('Saved here until '+date(find(v).created+ttl,true))+btn('clear:'+v,'Delete edit','outline full red')+btn('close','Cancel','outline full'))
  if(a==='clear'||a==='forget')return modal(v?'Delete this edit?':'Clear local history?',notice('Only saved edits in this browser will be removed. Your credit and billing records stay available.')+
   btn('remove:'+(v||'')+':'+a,a==='forget'?'Clear and sign out':'Delete','danger full')+btn('close','Cancel','outline full'))
  if(a==='remove'){
   await remove(owner,v,n==='forget')
   popup.close()
   if(n==='forget')return window.dispatchEvent(new Event('pte-signout'))
   if(historyPage&&section()){location.replace('/history');return}
  }
  if(a==='toggle')await prefer(owner,!local.auto)
  if(a==='filter'){offset=0;filter=v}
  if(a==='next'||a==='prev')offset=Math.max(0,offset+(a==='next'?20:-20))
  render()
 }catch{toast('Could not complete this action. Please retry.')}
 finally{b.disabled=false}
})
