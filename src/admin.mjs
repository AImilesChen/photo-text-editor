'use strict'
const paths={
home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3a4 4 0 0 1 0 8m1 3a5 5 0 0 1 5 5v2',
orders:'M5 2h14v20l-3.5-2-3.5 2-3.5-2L5 22zM9 7h6m-6 4h6m-6 4h3',
subs:'M5 7h12a4 4 0 0 1 4 4v2M5 7l4-4M5 7l4 4m10 6H7a4 4 0 0 1-4-4v-2m16 6-4 4m4-4-4-4',
credits:'M15 6a6 3 0 1 1-12 0 6 3 0 0 1 12 0M3 6v10q0 3 6 3M3 11q0 3 6 3M15 6v3m7 7a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0',
refunds:'M8 8H3V3m0 5a9 9 0 1 1 0 8m12-7h-4a1.5 1.5 0 1 0 0 3h2a1.5 1.5 0 0 1 0 3H9m3-8v2m0 6v2',
feedback:'M21 14a4 4 0 0 1-4 4H9l-6 4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4zM8 9h8m-8 4h5',
ocr:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3m-8 0H5a2 2 0 0 1-2-2v-3M8 9V8h8v1m-4 0v7m-2 0h4',
stats:'M4 21V10m5 11V4m6 17v-7m5 7V7',
logs:'M3 12a9 9 0 1 0 2-5L3 9m0-5v5h5m4-2v5l3 2',
settings:'M10 2h4l.7 2.7 2 .9 2.5-1.2 2.1 3.4-2 2 .2 2.4 2.2 1.7-1.5 3.7-3-.4-1.8 1.6L15 22H9l-.4-3.2-1.8-1.6-3 .4-1.5-3.7 2.2-1.7.2-2.4-2-2 2.1-3.4 2.5 1.2 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
cash:'M19 7H6a2 2 0 0 1 0-4h12v4M4 5v13a2 2 0 0 0 2 2h15V7h-3m3 5h-5v4h5',
pay:'M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 9h20M6 15h4',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
bell:'M4 17h16c-2-3-2-5-2-8A6 6 0 0 0 6 9c0 3 0 5-2 8m6 3q2 3 4 0M12 2V1',
calendar:'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2zM7 2v4m10-4v4M3 10h18',
download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',down:'m6 9 6 6 6-6',close:'M6 6l12 12M6 18 18 6',fold:'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM9 3v18',alert:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6m0 3v.1',menu:'M3 6h18M3 12h18M3 18h18',reset:'M3 11a9 9 0 1 1 2 7M3 6v5h5'}
const $=s=>document.querySelector(s),I=n=>'<svg aria-hidden="true" class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'
const colors=['#2956ed','#7955e5','#029a82','#ed8832','#d44457','#50637f'],bg=['#edf2ff','#f3efff','#e5f8f2','#fff3e5','#fff0f2','#eef2f8']
const paint=i=>'style="--c:'+colors[i]+';--bg:'+bg[i]+'"',mini=(i,c)=>'<span class="mini" '+paint(c)+'>'+I(i)+'</span>',tag=(s,c)=>'<span class="chip" '+paint(c??({'已支付':2,'正常':2,'订阅中':2,'已处理':2,'已退款':5,'已拒绝':5,'已关闭':5,'待处理':3,'处理中':0,'已停用':4,'支付失败':4,'风险标记':4,'即将取消':3}[s]??0))+'><i class="dot"></i>'+s+'</span>'
const btn=(s,a,k='btn')=>'<button class="'+k+'" data-a="'+a+'">'+s+'</button>',link=(s,a)=>btn(s,a,'link'),square=(s,a,l,k='')=>'<button class="square '+k+'" data-a="'+a+'" title="'+l+'" aria-label="'+l+'">'+I(s)+'</button>'
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),num=v=>v.toLocaleString('en-US'),usd=v=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),pad=v=>String(v).padStart(2,'0')
const pages={home:'运营总览',stats:'访客与转化',users:'用户管理',feedback:'用户反馈',orders:'支付订单',subs:'订阅管理',credits:'积分流水',refunds:'退款申请',ocr:'OCR 与成本',settings:'设置与接入',logs:'操作日志'}
const groups={'工作台':['home','stats'],'用户中心':['users','feedback'],'财务管理':['orders','subs','credits','refunds'],'服务与系统':['ocr','settings','logs']}
let range=30,metric=0,page='home',query='',filter='',pg=1,tipTimer

let state,days,seq=0,focus,mutation,busy=false
const labels={open:'待结账',expired:'已过期',paid:'已支付',active:'订阅中',past_due:'欠费',ended:'已结束',failed:'支付失败',processing:'处理中',normal:'正常',risk:'风险标记',blocked:'已停用',new:'待处理',handling:'处理中',closed:'已处理',received:'待处理',submitted:'待核对',refunded:'已退款',check_required:'人工核对',declined:'已拒绝'}
const reasons={withdrawal:'合同撤回',duplicate:'重复扣款',missing:'积分未到账',refund:'退款申请',technical:'技术问题'}
const names={credit:'积分调整',flag:'用户状态',setting:'服务设置',feedback:'回复反馈',refund:'发起退款',reject:'拒绝申请',review:'受理申请',cancel:'停续订'}
const stamp=v=>v?new Date(v*1000).toISOString().slice(0,16).replace('T',' '):'—'
const badge=r=>tag(r.cancel&&r.state==='active'?'即将取消':labels[r.state]||'待核实')
const plan=r=>state.plans[r.sku],price=r=>plan(r)?.amount||0
const name=r=>plan(r)?plan(r).tier+' · '+({year:'年付',month:'月付'}[plan(r).interval]||'积分包'):'无订阅'
const person=r=>r.email?btn('<div class="customer"><span class="avatar" '+paint(r.email.length%5)+'>'+esc(r.email[0].toUpperCase())+'</span>'+esc(r.email)+'</div>','user:'+(r.owner||r.id),''):'已注销'
const sum=a=>a.reduce((v,x)=>v+x,0),cur=()=>days.slice(-range),series=(k,ds=cur())=>ds.map(d=>[d.income/100,d.orders,d.regs,d.visits][k])
const date=i=>stamp(days[i-1].day*86400).slice(5,10).replace('-','/')
const nums=()=>state.counts
const tasks=()=>[['refunds','待审核退款',3],['feedback','待回复反馈',0],['users','风险用户',4]].map(([key,name,c])=>'<button class="item" data-a="todo:'+key+'">'+mini(key,c)+'<span class="grow">'+name+'</span><b>'+nums()[key]+'</b>'+I('right')+'</button>').join('')
const diff=(a,b)=>{if(!b)return '<b>—</b>';const p=(a-b)/b*100;return '<b class="'+(p<0?'down':'')+'">'+(p<0?'↓ ':'↑ ')+Math.abs(p).toFixed(1)+'%</b>'}
const curve=pts=>pts.map(([x,y],i)=>i?' C'+(x+pts[i-1][0])/2+' '+pts[i-1][1]+' '+(x+pts[i-1][0])/2+' '+y+' '+x+' '+y:'M'+x+' '+y).join('')
function spark(k,values){
 const a=values.slice(-14),lo=Math.min(...a),hi=Math.max(...a),p=curve(a.map((v,i)=>[100*i/(a.length-1),37-(v-lo)*31/(hi-lo||1)]))
 return '<svg class="spark" viewBox="0 0 100 44" preserveAspectRatio="none"><defs><linearGradient id="sp'+k+'" x2="0" y2="1"><stop stop-color="'+colors[k]+'" stop-opacity=".21"/><stop offset="1" stop-color="'+colors[k]+'" stop-opacity="0"/></linearGradient></defs><path d="'+p+' L100 44 H0 Z" fill="url(#sp'+k+')"/><path d="'+p+'" stroke="'+colors[k]+'" stroke-width="1.9" fill="none"/></svg>'
}
const prev=()=>days.slice(-2*range,-range)
function metrics(){
 return '<div class="cards">'+['估算收入 (USD)','支付订单','新增用户','访客人次'].map((t,i)=>{
 const a=series(i),v=sum(a),b=sum(series(i,prev()))
 return '<article class="metric card"><div class="flex">'+mini(['cash','orders','users','stats'][i],i)+t+'</div><div class="money">'+(i?num(v):usd(v))+'</div><div class="flex change">'+diff(v,b)+'较前 '+range+' 天</div>'+spark(i,a)+'</article>'
 }).join('')+'</div>'
}
const switches=(a,k,prefix)=>'<div class="switch">'+a.map((s,i)=>btn(s,prefix+':'+i,k===i?'on':'')).join('')+'</div>'
function chartBox(){return '<section class="trend card pad"><div class="row"><h2>'+['收入趋势','订单趋势','注册趋势','访客趋势'][metric]+'</h2>'+switches(['收入','订单','注册','访客'],metric,'metric')+'</div><div class="keys"><span><i></i>近 '+range+' 天</span><span><i></i>前 '+range+' 天</span></div><div class="chart"></div></section>'}
function draw(){
 const el=$('.chart');if(!el)return
 const a=series(metric),b=series(metric,prev()),w=el.clientWidth,h=el.clientHeight,l=w>400?49:38,r=w-15,base=h-27,unit=Math.max(...a,...b)>1200?500:Math.max(...a,...b)>400?200:Math.max(...a,...b)>100?50:10,max=Math.ceil(Math.max(1,...a,...b)/(4*unit))*4*unit
 const X=i=>l+i*(r-l)/(range-1),Y=v=>base-v/max*(base-15),pts=arr=>curve(arr.map((v,i)=>[X(i),Y(v)])),point=pts(a)
 const label=(x,y,s,anchor)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="#8290a6" font-size="11">'+s+'</text>'
 let inner=''
 for(let j=0;j<=4;j++){let v=max*j/4;inner+='<path d="M'+l+' '+Y(v)+'H'+r+'" stroke="#e5eaf2" stroke-dasharray="4 4"/>'+label(l-10,Y(v)+4,(metric?'':'$')+num(v),'end')}
 const n=w<400?4:6
 for(let j=0;j<=n;j++){let k=Math.round(j*(range-1)/n);inner+=label(X(k),h-4,date(61-range+k),'middle')}
 el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#416fff" stop-opacity=".24"/><stop offset="1" stop-color="#638aff" stop-opacity=".015"/></linearGradient></defs>'+inner+'<path fill="url(#fade)" d="'+point+'V'+base+'H'+l+'Z"/><path d="'+pts(b)+'" stroke="#b8c4da" fill="none" stroke-width="1.9" stroke-dasharray="5 5"/><path d="'+point+'" stroke="#2956ed" stroke-width="2.7" fill="none" stroke-linecap="round"/><g id="mark"></g></svg><div class="tip" hidden></div>'
 const show=(k,active=true)=>{
 const x=X(k),y=Y(a[k]),tip=$('.tip')
 $('#mark').innerHTML=(active?'<path d="M'+x+' 15V'+base+'" stroke="#92aeff" stroke-dasharray="3 3"/>':'')+'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#2956ed" stroke="white" stroke-width="2"/>'
 tip.hidden=!active
 if(active){tip.innerHTML='<small>'+date(61-range+k)+'</small><div>本期 <b>'+(metric?num:usd)(a[k])+'</b></div><div>上期 <b>'+(metric?num:usd)(b[k])+'</b></div>';tip.style.left=Math.max(0,x>w/2?x-tip.offsetWidth-10:x+10)+'px'}
 }
 show(range-1,false);el.onpointermove=el.onpointerdown=e=>show(Math.max(0,Math.min(range-1,Math.round((e.clientX-el.getBoundingClientRect().left-l)/(r-l)*(range-1)))));el.onpointerleave=()=>show(range-1,false)
}
function table(cols,rows,kind='wideTable'){
 return '<div class="'+kind+'"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([a,...cells])=>'<tr '+(a?'data-a="'+a+'" tabindex="0"':'')+'>'+cells.map((s,i)=>'<td data-label="'+cols[i]+'">'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(!rows.length?'<div class="empty">暂无记录</div>':'')
}
const totals=items=>'<div class="cards">'+items.map(([title,value],i)=>'<div class="card metric"><div class="flex">'+mini(['cash','subs','calendar','logs'][i],i)+title+'</div><div class="money">'+value+'</div></div>').join('')+'</div>'
const pair=(k,v)=>'<div class="pair"><span>'+k+'</span><b>'+v+'</b></div>',hint=s=>'<div class="hint">'+s+'</div>',box=s=>'<div class="box">'+s+'</div>',panel=(title,s)=>'<section class="card pad"><h2>'+title+'</h2>'+s+'</section>',bar=(s,v,n,c)=>'<div class="funnel"><div class="row">'+s+'<b>'+n+'</b></div><div class="bar"><i '+paint(c)+' style="width:'+v+'%"></i></div></div>'

function quota(){
 const v=state.ocr,p=v.used/10
 return '<button class="quota" data-a="go:ocr"><div class="row"><strong>本月 OCR 免费额度</strong>'+I('right')+'</div><div class="bar"><i style="width:'+Math.min(100,p)+'%"></i></div><div class="row"><small>'+v.used+' / 1,000 次</small><small>已分配剩余 '+Math.max(0,(v.allowance||0)-v.used)+' 次</small></div></button>'
}
function ring(){
 const values=[0,1,2].map(i=>sum(cur().map(r=>r.types[i]))/100),total=sum(values),pct=values.map(x=>total?100*x/total:0),f=pct[0],g=f+pct[1]
 return panel('收入构成','<div class="ring" style="background:'+(total?'conic-gradient(#315bf3 '+f+'%,#8763ed '+f+'% '+g+'%,#18b69a '+g+'%)':'#edf1f7')+'"><div><strong>'+sum(series(1))+'</strong><small>成功付款</small></div></div>'+['月付订阅','年付订阅','一次性积分包'].map((n,i)=>'<div class="share"><i class="dot" '+paint(i)+'></i><span class="grow">'+n+'</span>'+usd(values[i])+'<b>'+pct[i].toFixed(1)+'%</b></div>').join(''))
}
const latest=r=>['order:'+r.id,person(r),name(r),usd(price(r)/100),stamp(r.created).slice(5),badge(r)]
function home(){
 return metrics()+'<div class="grid">'+chartBox()+'<section class="card pad todo"><div class="row"><h2>待处理事项</h2>'+link('查看全部'+I('right'),'alerts')+'</div>'+tasks()+quota()+'</section></div><div class="grid"><section class="card"><div class="row hd"><h2>最近订单</h2>'+link('全部订单'+I('right'),'go:orders')+'</div>'+table(['用户','购买项目','标价','下单时间','状态'],state.latest.map(latest),'recent')+'</section>'+ring()+'</div>'
}
const fields={users:['用户','当前订阅','可用积分','注册日期','状态','操作'],orders:['订单尾号','用户','购买项目','标价','下单时间','状态'],subs:['用户','方案','每期标价','续费或到期','状态','操作'],credits:['用户','类型','积分变化','时间'],feedback:['反馈内容','提交人','时间','状态','操作'],refunds:['申请尾号','用户','原因','原价','申请时间','状态','操作'],logs:['时间','操作','对象','说明']}
const filters={users:['normal','risk','blocked'],orders:['paid','open','expired','active','processing','past_due','failed','ended'],subs:['active','past_due','ended','processing'],feedback:['new','handling','closed'],refunds:['received','processing','submitted','refunded','declined','check_required']}
function row(r){
 const o='order:'+r.id,u='user:'+r.id,t=stamp(r.created),v=usd(price(r)/100)
 switch(page){
 case 'users':return [u,person(r),name(r),r.balance,t.slice(0,10),badge(r),link('管理',u)]
 case 'orders':return [o,link(r.id.slice(-8),o),person(r),name(r),v,t,badge(r)+(r.refunded?' · 已退 '+usd(r.refunded/100):'')]
 case 'subs':return [o,person(r),name(r),v,stamp(r.ends),badge(r),link('详情',o)]
 case 'credits':return [r.email?'user:'+r.owner:'',person(r),r.kind,(r.delta>0?'+':'')+r.delta,t]
 case 'feedback':return ['ticket:'+r.id,link('<span class="snippet">'+esc(r.body)+'</span>','ticket:'+r.id),person(r),t,badge(r),link('查看','ticket:'+r.id)]
 case 'refunds':return ['review:'+r.id,link(r.id.slice(-8),'review:'+r.id),person(r),reasons[r.kind],v,t,badge(r),link('详情','review:'+r.id)]
 case 'logs':return ['',t,names[r.kind],esc(r.target.slice(-10)),esc(r.note)]
 }
}
function list(){
 const end=Math.max(1,Math.ceil(state.total/20)),options=filters[page]
 const renewing=state.subs.filter(s=>!s.cancel),n=k=>sum(renewing.filter(r=>plan(r)?.interval===k).map(r=>r.n))
 const summary=page==='subs'?totals([['月度经常性收入估算',usd(sum(renewing.map(r=>r.n*price(r)/(plan(r)?.interval==='year'?1200:100))))],['月付订阅',n('month')],['年付订阅',n('year')],['即将取消',sum(state.subs.filter(s=>s.cancel).map(s=>s.n))]]):''
 return summary+'<section class="card"><form class="tools" id="query"><label class="input flex">'+I('search')+'<input type="search" id="q" aria-label="列表搜索" maxlength="100" placeholder="'+(page==='logs'?'操作、说明或编号':'输入邮箱或关键词')+'" value="'+esc(query)+'"></label>'+(options?'<select id="filter" aria-label="状态"><option value="">全部状态</option>'+options.map(k=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+labels[k]+'</option>').join('')+'</select>':'')+'<button class="btn" type="submit">查询</button><button type="button" data-a="clear" class="link">重置筛选</button></form>'+table(fields[page],state.rows.map(row))+'<div class="row pagination"><span>共 '+state.total+' 条</span><div class="flex">'+(pg>1?btn('上页','pg:'+(pg-1)):'')+pg+' / '+end+(pg<end?btn('下页','pg:'+(pg+1)):'')+'</div></div></section>'
}
function stats(){
 const n=sum(series(3)),report=rows=>rows.map(r=>pair(esc(({direct:'直接访问',social:'社交媒体',search:'搜索引擎',referral:'外部推荐'})[r.title]||r.title),r.n)).join('')||hint('暂无已同意的访问记录。')
 return metrics()+'<div class="grid">'+chartBox()+panel('访问与编辑', ['访问','上传','识别到文字','生成结果'].map((t,i)=>{const v=sum(cur().map(r=>r[['visits','upload','scan','generated'][i]]));return bar(t,n?v*100/n:0,v+' 人次',i)}).join(''))+'</div><div class="two">'+panel('访问来源',report(state.source))+panel('国家和地区代码',report(state.region))+'</div>'
}
function ocr(){
 const d=state.ocr
 return '<div class="two">'+panel('Google Cloud Vision',quota()+pair('当月已分配额度',d.allowance||0)+pair('当前配置',state.enabled&&state.settings.cloud?'允许额度内识别':'本地识别')+pair('额度内预计费用','USD 0.00')+link('调整提醒阈值','go:settings'))+panel('云端识别记录',pair('识别请求成功',d.successes)+pair('失败',d.measured-d.successes)+pair('未记录结果',d.used-d.measured)+pair('平均耗时',d.ms===null?'—':d.ms+' ms')+hint('只统计本站当月预留请求。达到分配上限后使用本地识别，实际账单以服务商为准。'))+'</div><div class="card">'+table(['任务','时间','耗时','云端结果'],state.tasks.map(t=>['',t.id,stamp(t.created_at/1000),t.ms===null?'—':t.ms+' ms',tag(t.ok===null?'未记录':t.ok?'成功':'失败',t.ok===null?5:t.ok?2:4)]))+'</div>'
}
const prefs={cloud:'云端 OCR',alerts:'额度预警',reminders:'退款待办提醒',threshold:'提醒阈值'}
function config(){
 return '<div class="two">'+panel('服务开关',Object.keys(prefs).slice(0,3).map(k=>pair(prefs[k],'<button role="switch" aria-label="'+prefs[k]+'" class="toggle" aria-checked="'+!!state.settings[k]+'" data-a="switch:'+k+'"></button>')).join('')+pair('免费额度提醒',link(state.settings.threshold+'% · 修改','threshold'))+hint('提醒显示在此工作区。开关不会增加免费额度或修改服务商账单。'))+panel('账号与权限',pair('管理员','已验证的 Google 账号')+pair('敏感操作','二次确认并记录')+link('查看操作日志','go:logs'))+panel('服务接入',pair('Stripe',state.billing?'已配置':'未配置')+pair('Cloudflare D1','连接正常')+pair('客服','站内反馈')+pair('Google Cloud Vision',state.enabled?'已配置':'关闭'))+'</div>'
}
const dialog=$('dialog')
function render(){
 const counts=nums()
 $('nav').innerHTML=Object.entries(groups).map(([label,items])=>'<label>'+label+'</label>'+items.map(k=>'<button title="'+pages[k]+'" class="nav '+(page===k?'active':'')+'" data-a="go:'+k+'" '+(page===k?'aria-current="page"':'')+'>'+I(k)+'<span>'+pages[k]+'</span>'+(counts[k]&&k!=='users'?'<span class="count">'+counts[k]+'</span>':'')+'</button>').join('')).join('')
 $('.sideFoot').innerHTML='<span class="avatar">A</span><span class="grow"><strong>Admin</strong><small>超级管理员</small></span>'+I('settings')
 $('.top').innerHTML=square('fold','menu','收起或展开侧栏','desk')+square('menu','menu','打开导航','mobile')+'<div class="flex crumb"><span>管理后台</span>'+I('right')+'<strong>'+pages[page]+'</strong></div><div class="grow"></div>'+'<button class="finder flex" data-a="search" aria-label="搜索用户、订单">'+I('search')+'<span>搜索用户、订单…</span><kbd>Ctrl K</kbd></button>'+'<span class="vline"></span>'+square('bell','alerts','待办通知',alerts()?'notice':'')+btn('<i class="dot"></i>返回网站','site','pill flex')
 const timePage=['home','stats'].includes(page)
 document.title=pages[page]+' · Photo Text Editor 管理后台'
 $('#view').innerHTML='<div class="row title"><div><h1>'+pages[page]+'</h1>'+(timePage?'<p>UTC · 访客按已同意统计的浏览器每日去重</p>':'')+'</div><div class="flex">'+(timePage?'<label class="pick">'+I('calendar')+'近 '+range+' 天'+I('down')+'<select aria-label="日期范围" id="range">'+[7,14,30].map(n=>'<option value="'+n+'" '+(n===range?'selected':'')+'>近 '+n+' 天</option>').join('')+'</select></label>':'')+(page==='settings'?'':page==='users'?btn('调整积分','finduser','btn primary'):'<button class="btn primary" data-a="export" aria-label="导出当前数据">'+I('download')+'<span>导出 CSV</span></button>')+'</div></div>'+({home,stats,ocr,settings:config}[page]||list)()+'<div class="row foot"><span>Photo Text Editor · 运营管理</span>'+link('刷新数据','refresh')+'</div>'
 draw()
}
function go(key,f=''){
 dialog.close();document.body.classList.remove('open');page=key;query='';pg=1;filter=f;metric=key==='stats'?3:0
 if(location.hash!=='#'+key)location.hash=key
 loadPage();scrollTo(0,0)
}
function pop(title,html,drawer=true){
 dialog.className=drawer?'drawer':''
 dialog.setAttribute('aria-labelledby','popupTitle')
 dialog.innerHTML='<div class="hd row"><h2 id="popupTitle">'+title+'</h2>'+square('close','close','关闭')+'</div><div class="details">'+html+'</div>'
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function toast(msg){clearTimeout(tipTimer);const t=$('.toast');t.textContent=msg;t.hidden=false;tipTimer=setTimeout(()=>t.hidden=true,3300)}
const actions=(a,b)=>'<div class="actions">'+a+b+'</div>',primary=(s,a)=>btn(s,a,'btn primary'),closeBtn=btn('取消','close'),field=(s,v)=>'<label class="field">'+s+v+'</label>'

const warning=()=>state.settings.alerts&&state.ocr.used>=state.settings.threshold*10
const alerts=()=>warning()||state.counts.feedback||state.counts.users||state.settings.reminders&&state.counts.refunds
const messages={changed:'数据已更新，请刷新后重试。',manual:'此付款需要人工核对，请在 Stripe 中查看详情。',claimed:'已提交过该申请，请核对支付状态。',closed:'申请已处理。',balance:'积分不足或余额已变化。',invalid:'请检查输入。不能停用当前管理员。',mismatch:'付款信息不一致，已停止操作。',payment_config:'支付配置不可用。'}
async function api(data){
 const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json','X-PTE-Action':'operations'},body:JSON.stringify(data)})
 const body=await r.json().catch(()=>null)
 if(!r.ok||!body)throw Object.assign(Error(messages[body?.error]||'暂时无法确认状态，请刷新核对。'),{status:r.status})
 return body
}
function gate(status){
 seq++;state=focus=days=null;dialog.close();dialog.replaceChildren()
 document.body.className='gate'
 for(const el of document.querySelectorAll('nav,header'))el.replaceChildren()
 $('#view').innerHTML=panel('Photo Text Editor · 管理后台','<p>'+(status===401?'请使用已授权的 Google 账号登录。':status===403?'当前账号无管理权限。':'暂时无法读取后台数据。')+'</p>'+(status===401?primary('使用 Google 登录','login'):btn('重新验证','refresh'))+btn('返回网站','site'))
}
async function loadPage(){
 const id=++seq
 try{
 const data=await api({action:'dashboard',page,range,search:query,filter,offset:(pg-1)*20})
 if(seq!==id)return
 state=data;days=data.days;document.body.classList.remove('gate');render()
 }catch(e){if(id===seq)gate(e.status)}
}
const selection=(a,b)=>'<option value="'+a+'">'+b+'</option>'
const input=(id,values)=>'<select id="'+id+'">'+values.map(k=>selection(k,labels[k]||k+'%')).join('')+'</select>'
function edit(d,description,fields=''){
 mutation={...d,id:crypto.randomUUID(),confirm:true}
 pop(names[d.action],box(description)+fields+field(d.action==='feedback'?'回复内容（用户可见）':'操作原因（仅后台可见）','<textarea id="note" rows="4" maxlength="400" required></textarea>')+actions(closeBtn,primary('下一步','check')),false)
}
function check(){
 const m=mutation
 m.note=$('#note').value.trim()
 if(!m.note)return toast('请填写说明')
 let summary=''
 if($('#status')){m.state=$('#status').value;summary=labels[m.state]}
 if(m.action==='credit'){
  m.delta=Number($('#delta').value)
  if(!Number.isInteger(m.delta)||!m.delta||Math.abs(m.delta)>10000||m.balance+m.delta<0)return toast('请检查调整数量和余额')
  summary='积分 '+m.balance+' → '+(m.balance+m.delta)
 }
 if(m.action==='setting')summary=prefs[m.target]+' → '+(m.target==='threshold'? (m.value=Number($('#threshold').value))+'%':m.value?'开启':'关闭')
 if(m.action==='refund')summary='将通过 Stripe 原路全额退回 '+usd(m.amount/100)+' USD，确认到账后收回对应积分。订阅续费需另行取消。'
 if(m.action==='cancel')summary='将通过 Stripe 关闭期末自动续订，本期继续有效。'
 pop('确认'+names[m.action],box(pair('对象',esc(focus?.email||prefs[m.target]||m.target))+ (m.order?pair('订单',m.order):'')+(m.period?pair('账期',stamp(m.period)):'')+hint(summary||names[m.action])+pair('说明',esc(m.note)))+actions(closeBtn,primary('确认'+names[m.action],'commit')),false)
}
async function detail(kind,target){
 const id=++seq,d=await api({action:'detail',kind,target})
 if(seq!==id)return
 const r=focus=d.user||d.order
 const top=box(pair('用户',esc(r.email||'已注销'))+pair('编号',r.id)+pair('状态',badge(r))+pair('创建时间',stamp(r.created)))
 if(d.user)return pop('用户详情',top+box(pair('当前订阅',name(r))+pair('可用积分',r.balance))+actions(btn('修改状态','flag'),primary('调整积分','credit'))+'<h3>最近订单</h3>'+d.orders.map(o=>pair(link(name(o),'order:'+o.id),badge(o))).join('')+'<h3>最近积分流水</h3>'+d.flow.map(f=>pair(f.kind+' · '+stamp(f.created),f.delta)).join(''))
 pop('订单详情',top+box(pair('购买项目',name(r))+pair('标价',usd(price(r)/100))+pair('当前期末',stamp(r.ends)))+d.payments.map(p=>box(pair('账期',stamp(p.period))+pair('已解锁 / 发放',p.used+' / '+p.issued)+pair('已退款',usd((p.refunded||0)/100)))).join('')+d.requests.map(t=>pair(reasons[t.kind],badge(t))).join('')+(plan(r)?.interval&&!r.cancel&&['active','past_due'].includes(r.state)?btn('到期停止续订','cancel'):''))
}
function download(){
 const data=(state.rows|| (page==='ocr'?state.tasks:cur())).map(({types,...r})=>r)
 if(!data.length)return toast('暂无记录')
 const keys=Object.keys(data[0])
 const safe=x=>{const s=String(x??'');return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
 const csv=[keys,...data.map(d=>keys.map(k=>d[k]))].map(row=>row.map(safe).join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download=page+'-'+pg+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

async function act(a){
 if(busy)return
 const [key,v]=a.split(':')
 switch(key){
 case 'site':location.assign('/');return
 case 'login':window.open('/api/account/google/start','pte-login','popup,width=520,height=690');return
 case 'refresh':return loadPage()
 case 'close':dialog.close();return
 case 'menu':document.body.classList.toggle(innerWidth<=1050?'open':'compact');return
 case 'admin':return go('settings')
 case 'go':return go(v)
 case 'todo':return go(v,{users:'risk',feedback:'new',refunds:'received'}[v])
 case 'metric':metric=Number(v);render();return
 case 'pg':pg=Number(v);return loadPage()
 case 'clear':return go(page)
 case 'export':return download()
 case 'finduser':$('#q').focus();return toast('搜索用户后，点击管理调整积分')
 case 'search':pop('搜索用户或订单','<form id="lookup">'+field('邮箱或编号','<input autofocus required maxlength="100" id="term" type="search">')+field('搜索范围','<select id="scope">'+selection('users','用户')+selection('orders','订单')+'</select>')+'<button class="btn primary">查询</button></form>',false);return
 case 'alerts':return pop('待处理事项',tasks()+(warning()?hint('本月云端识别已达到提醒阈值。')+btn('查看用量','go:ocr'):''))
 case 'user':case 'order':return detail(key,v)
 case 'flag':return edit({action:key,target:focus.id},esc(focus.email),field('用户状态',input('status',filters.users)))
 case 'credit':return edit({action:key,target:focus.id,balance:focus.balance},pair(esc(focus.email),focus.balance+' 积分'),field('调整数量，扣减请输入负数','<input id="delta" type="number" min="-10000" max="10000">'))
 case 'ticket':{
  const r=focus=state.rows.find(r=>r.id===v)
  return edit({action:'feedback',target:r.id},pair('用户',esc(r.email))+hint(esc(r.body))+(r.reply?pair('上次回复',esc(r.reply)):''),field('处理状态',input('status',['handling','closed'])))
 }
 case 'review':{
  const r=focus=state.rows.find(r=>r.id===v)
  return pop('退款申请',box(pair('申请人',esc(r.email||'已注销'))+pair('申请原因',reasons[r.kind])+pair('申请时间',stamp(r.created))+pair('状态',badge(r)))+box(pair('订单',link(name(r),'order:'+r.oid))+pair('账期',stamp(r.period))+pair('已解锁 / 发放',(r.used??'—')+' / '+(r.issued??'—'))+pair('标价',usd(price(r)/100))+pair('已退款',usd((r.refunded||0)/100)))+(['received','processing'].includes(r.state)?hint('请先核实申请。受理不触发退款，提交全额退款需要再次确认。')+actions(btn('拒绝申请','reject'),r.state==='received'?btn('受理申请','accept'):'')+(!r.hold&&!r.refunded&&r.issued?btn('全额退款','refund'):''):hint('请在操作日志及 Stripe 中核对处理结果。')))
 }
 case 'reject':case 'accept':return edit({action:key==='accept'?'review':key,target:focus.id},pair('订单',focus.oid)+hint('仅更改处理状态，不划款。'))
 case 'cancel':case 'refund':return edit({action:key,target:focus.id,order:focus.oid||focus.id,period:focus.period,amount:price(focus)},pair(name(focus),usd(price(focus)/100))+hint(key==='refund'?'将操作真实付款。请确认退款资格及账期。':'本期结束后停止自动续订。'))
 case 'switch':case 'threshold':{
  focus=null
  const k=v||key,value=Number(!state.settings[k])
  return edit({action:'setting',target:k,value},prefs[k]+(v?(value?' · 开启':' · 关闭'):''),v?'':field('新阈值',input('threshold',[60,70,80,90,95])))
 }
 case 'check':return check()
 case 'commit':{
  busy=true
  const d=mutation
  dialog.close()
  try{const r=await api(d);toast(r.pending?'已提交，等待确认':'已处理，详情见操作日志')}
  finally{busy=false;await loadPage()}
 }
 }
}
function run(action){act(action).catch(e=>[401,403].includes(e.status)?gate(e.status):toast(e.message))}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el)run(el.dataset.a)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')document.body.classList.remove('open')
 if(state&&!dialog.open&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();run('search')}
 if(e.target.matches('tr[data-a]')&&e.key==='Enter')run(e.target.dataset.a)
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='lookup'){
  const term=$('#term').value.trim(),key=$('#scope').value
  dialog.close();page=key;location.hash=key;filter='';query=term
 }else query=$('#q').value.trim()
 pg=1;loadPage()
})
document.addEventListener('change',e=>{
 if(e.target.id==='range')range=Number(e.target.value)
 else if(e.target.id==='filter'){filter=e.target.value;query=$('#q').value.trim();pg=1}
 else return
 loadPage()
})
const route=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home'
window.addEventListener('hashchange',()=>{if(route()!==page)go(route())})
window.addEventListener('resize',draw)
window.addEventListener('pageshow',e=>{if(e.persisted)loadPage()})
window.addEventListener('pagehide',()=>gate(401))
window.addEventListener('focus',()=>{if(!state)loadPage()})
if('BroadcastChannel' in window)new BroadcastChannel('pte-account').onmessage=()=>{gate(401);loadPage()}
page=route();metric=page==='stats'?3:0;loadPage()
