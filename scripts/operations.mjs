import {query,ensure,now,remaining,forever} from './stripe-ledger.mjs'
import {operator} from './ops-schema.mjs'
import {plans,project,stripeClient,root} from './stripe-api.mjs'
import {reconcile} from './payment-review.mjs'

const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'private, no-store','x-robots-tag':'noindex','x-content-type-options':'nosniff'}})
const fail=(error,status=400)=>json({error},status)
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x)
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():''
const active="g.starts<=unixepoch() AND g.expires>unixepoch() AND g.blocked=0"
const available=`coalesce((SELECT sum(${remaining}) FROM pte_grants g WHERE g.owner=u.id AND ${active}),0)`
const paid=`SELECT o.id AS oid,o.sku,o.owner,g.payment,min(g.starts) AS period,sum(g.credits) AS issued,
 sum((SELECT count(*) FROM pte_unlocks x WHERE x.source=g.id)) AS used,
 max(r.refunded) AS refunded,max(r.reason) AS hold
 FROM pte_grants g JOIN pte_orders o ON g.owner=o.owner AND
 (g.origin=o.subscription OR g.id=o.session||':0')
 LEFT JOIN pte_review r ON r.payment=g.payment
 WHERE g.payment IS NOT NULL GROUP BY o.id,g.payment`
const requests=`WITH paid AS (${paid})
 SELECT r.id,r.period,r.kind,r.created,r.state,o.id AS oid,o.sku,o.owner,u.email,p.issued,p.used,p.refunded,p.hold
 FROM pte_requests r JOIN pte_orders o ON o.id=r.order_id LEFT JOIN users u ON u.id=o.owner
 LEFT JOIN paid p ON p.oid=o.id AND p.period=r.period`
const orders=`SELECT o.id,o.created,o.sku,o.state,o.owner,u.email,c.cancel,c.ends,
 (SELECT sum(coalesce(r.refunded,0)) FROM pte_review r WHERE r.payment IN
 (SELECT payment FROM pte_grants g WHERE g.owner=o.owner AND (g.origin=o.subscription OR g.id=o.session||':0'))) AS refunded
 FROM pte_orders o LEFT JOIN users u ON u.id=o.owner LEFT JOIN pte_renewals c ON c.sid=o.subscription`
const users=`SELECT u.id,u.email,u.created_at AS created,${available} AS balance,
 (SELECT sku FROM pte_orders WHERE owner=u.id AND state='active' LIMIT 1) AS sku,
 coalesce(f.state,CASE WHEN EXISTS (SELECT 1 FROM pte_grants g JOIN pte_holds h ON h.payment=g.payment
 WHERE g.owner=u.id AND h.reason IN ('risk','dispute')) THEN 'risk' ELSE 'normal' END) AS state
 FROM users u LEFT JOIN pte_flags f ON f.owner=u.id`
const flow=`SELECT t.*,u.email FROM (
 SELECT owner,starts created,credits delta,CASE WHEN id LIKE 'manual:%' THEN '人工补发' WHEN origin='trial' THEN '试用发放' WHEN origin='pack' THEN '购买积分' ELSE '订阅发放' END kind FROM pte_grants WHERE starts<=unixepoch() AND starts<expires
 UNION ALL SELECT owner,created,-1,'下载解锁' FROM pte_unlocks
 UNION ALL SELECT g.owner,d.created,-sum(d.amount),'人工扣减' FROM pte_admin_debits d JOIN pte_grants g ON g.id=d.source GROUP BY d.action
 UNION ALL SELECT g.owner,max(g.starts,r.created),-r.removed,'退款收回' FROM pte_reductions r JOIN pte_grants g ON g.id=r.grant_id WHERE g.starts<=unixepoch()
 UNION ALL SELECT g.owner,max(g.starts,h.created),-(${remaining}),CASE WHEN h.reason='refunded' THEN '全额退款' ELSE '付款冻结' END FROM pte_holds h JOIN pte_grants g ON g.payment=h.payment WHERE g.starts<=unixepoch() AND g.starts<g.expires
 ) t LEFT JOIN users u ON t.owner=u.id WHERE t.delta!=0`
const lists={
 users,orders,subs:orders+' WHERE o.subscription IS NOT NULL',credits:flow,refunds:requests,
 logs:'SELECT kind,note,target,created FROM pte_ops_log',
 feedback:'SELECT f.*,u.email FROM pte_feedback f JOIN users u ON u.id=f.owner'
}
const options=async q=>Object.fromEntries((await q('SELECT name,value FROM pte_controls').all()).results.map(r=>[r.name,r.value]))
async function dashboard(db,d,env){
 const q=query(db),day=Math.floor(now()/86400),start=(day-59)*86400,range=[7,14,30].includes(d.range)?d.range:30
 const month=new Date().toISOString().slice(0,7)
 const settings={cloud:1,alerts:1,reminders:1,threshold:80,...await options(q)}
 const list=Object.hasOwn(lists,d.page)?lists[d.page]:null
 const [reg,traffic,sales,latest,counts,ocr,tasks,source,region,subs]= (await db.batch([
  q('SELECT cast(created_at/86400 AS INTEGER) day,count(*) n FROM users WHERE created_at>=? GROUP BY day',start),
  q('SELECT day,count(*) visits,sum(upload) upload,sum(scan) scan,sum(generate) generated FROM pte_visits WHERE day>=? GROUP BY day',day-59),
  q(`SELECT cast(period/86400 AS INTEGER) day,sku,count(*) n,sum(coalesce(refunded,0)) refunds FROM (${paid}) WHERE period>=? GROUP BY day,sku`,start),
  q(orders+' ORDER BY o.created DESC LIMIT 5'),
  q(`SELECT (SELECT count(*) FROM pte_requests WHERE state='received') refunds,(SELECT count(*) FROM pte_feedback WHERE state='new') feedback,(SELECT count(*) FROM (${users}) WHERE state='risk') users`),
  q(`SELECT count(*) used,coalesce(sum(ok),0) successes,count(ok) measured,round(avg(ms)) ms,(SELECT allowance FROM vision_grants WHERE month=?) allowance FROM vision_requests v LEFT JOIN pte_vision_results t ON v.request_id=t.id WHERE v.month=?`,month,month),
  q('SELECT substr(v.request_id,1,8) id,v.created_at,ok,ms FROM vision_requests v LEFT JOIN pte_vision_results t ON t.id=v.request_id WHERE v.month=? ORDER BY created_at DESC LIMIT 50',month),
  q('SELECT source title,count(*) n FROM pte_visits WHERE day>? GROUP BY source ORDER BY n DESC LIMIT 10',day-range),
  q('SELECT region title,count(*) n FROM pte_visits WHERE day>? GROUP BY region ORDER BY n DESC LIMIT 10',day-range),
  q("SELECT sku,c.cancel,count(*) n FROM pte_orders o LEFT JOIN pte_renewals c ON o.subscription=c.sid WHERE o.state='active' GROUP BY sku,c.cancel")
 ])).map(r=>r.results)
 const days=Array.from({length:60},(_,i)=>({day:day-59+i,regs:0,visits:0,upload:0,scan:0,generated:0,income:0,orders:0,types:[0,0,0]}))
 for(const row of reg)if(days[row.day-day+59])days[row.day-day+59].regs=row.n
 for(const row of traffic)if(days[row.day-day+59])Object.assign(days[row.day-day+59],row)
 for(const row of sales){
  const entry=days[row.day-day+59],plan=plans[row.sku]
  if(!entry||!plan)continue
  const cents=row.n*plan.amount-row.refunds
  entry.income+=cents;entry.orders+=row.n;entry.types[plan.interval==='month'?0:plan.interval==='year'?1:2]+=cents
 }
 const out={days,latest,counts:counts[0],settings,ocr:ocr[0],tasks,source,region,subs,month,enabled:env.VISION_ENABLED==='true'&&!!env.GOOGLE_VISION_API_KEY,billing:!!env.PTE_STRIPE_CONFIG,plans}
 if(list){
  const offset=Number.isSafeInteger(d.offset)&&d.offset>=0?d.offset:0
  const search=text(d.search,100)
  const fields={users:['email','id'],orders:['email','id','sku'],subs:['email','id','sku'],credits:['email','kind'],refunds:['email','id','oid'],feedback:['email','body'],logs:['target','kind','note']}[d.page]
  const where=[],args=[]
  if(search){where.push('('+fields.map(f=>'instr(lower('+f+'),lower(?))>0').join(' OR ')+')');args.push(...fields.map(()=>search))}
  if(text(d.filter,40)){where.push((['credits','logs'].includes(d.page)?'kind':'state')+'=?');args.push(d.filter)}
  const from=' FROM ('+list+')'+(where.length?' WHERE '+where.join(' AND '):'')
  const [total,data]=await db.batch([q('SELECT count(*) n'+from,...args),q('SELECT *'+from+' ORDER BY created DESC LIMIT 20 OFFSET ?',...args,offset)])
  out.total=total.results[0].n;out.rows=data.results
 }
 return json(out)
}
async function detail(q,d){
 if(!uuid(d.target))return fail('invalid')
 if(d.kind==='user'){
  const user=await q(users+' WHERE u.id=?',d.target).first()
  if(!user)return fail('missing',404)
  return json({user,orders:(await q(orders+' WHERE o.owner=? ORDER BY o.created DESC LIMIT 15',user.id).all()).results,flow:(await q(flow+' AND t.owner=? ORDER BY t.created DESC LIMIT 20',user.id).all()).results})
 }
 const order=await q(orders+' WHERE o.id=?',d.target).first()
 if(!order)return fail('missing',404)
 return json({order,payments:(await q('SELECT period,issued,used,refunded,hold FROM ('+paid+') WHERE oid=? ORDER BY period DESC',d.target).all()).results,requests:(await q(requests+' WHERE o.id=? ORDER BY r.created DESC',d.target).all()).results})
}
const ref=x=>typeof x==='string'?x:x?.id
export async function paymentAction(db,d,client,log){
 const q=query(db),refund=d.action==='refund'
 const row=await q(`SELECT o.*,c.customer${refund?',r.period,r.state requestState':''}
 FROM pte_orders o JOIN pte_customers c ON c.owner=o.owner ${refund?'JOIN pte_requests r ON r.order_id=o.id WHERE r.id=?':'WHERE o.id=?'}`,d.target).first()
 const plan=plans[row?.sku]
 if(!plan||d.amount!==plan.amount||d.order!==row.id)return fail('changed',409)
 if(!refund){
  if(!row.subscription||!['active','past_due'].includes(row.state))return fail('subscription',409)
  const s=await client.subscriptions.retrieve(row.subscription)
  if(s.id!==row.subscription||ref(s.customer)!==row.customer||s.metadata?.site!==project||s.metadata.order!==row.id||s.metadata.sku!==row.sku||s.items.data.length!==1||s.items.data[0].price.id!==row.price)return fail('mismatch',409)
  const updated=await client.subscriptions.update(s.id,{cancel_at_period_end:true},{idempotencyKey:'pte-stop-'+d.id})
  if(!updated.cancel_at_period_end)throw Error('subscription')
  await db.batch([log,q('INSERT OR REPLACE INTO pte_renewals VALUES(?,1,?)',s.id,updated.cancel_at||s.items.data[0].current_period_end||null)])
  return json({ok:true})
 }
 if(!['received','processing'].includes(row.requestState))return fail('closed',409)
 const matches=(await q('SELECT * FROM ('+paid+') WHERE oid=? AND period=?',row.id,row.period).all()).results
 const p=matches[0]
 if(matches.length!==1||p.hold||p.refunded||d.period!==p.period)return fail('manual',409)
 const pi=await client.paymentIntents.retrieve(p.payment,{expand:['latest_charge']})
 if(pi.id!==p.payment||ref(pi.customer)!==row.customer||pi.status!=='succeeded'||pi.amount_received!==plan.amount||pi.currency!=='usd'||!pi.latest_charge?.id||pi.latest_charge.disputed||pi.latest_charge.amount_refunded)return fail('manual',409)
 if(!plan.interval&&(pi.metadata?.site!==project||pi.metadata.order!==row.id))return fail('mismatch',409)
 if(plan.interval){
  const sub=await client.subscriptions.retrieve(row.subscription)
  if(sub.id!==row.subscription||sub.metadata?.site!==project||sub.metadata.order!==row.id||ref(sub.customer)!==row.customer)return fail('mismatch',409)
 }
 const claimed=await db.batch([q("INSERT OR IGNORE INTO pte_refund_actions SELECT id,?,? FROM pte_requests WHERE id=? AND state IN ('received','processing')",p.payment,now(),d.target),
  q("UPDATE pte_requests SET state='submitted' WHERE id=? AND state IN ('received','processing') AND EXISTS(SELECT 1 FROM pte_refund_actions WHERE request=pte_requests.id)",d.target),log])
 if(!claimed[0].meta.changes)return fail('claimed',409)
 const result=await client.refunds.create({payment_intent:p.payment,amount:plan.amount,metadata:{site:project,request:d.target}},{idempotencyKey:'pte-refund-'+p.payment})
 await reconcile(db,client,p.payment,{type:'refund.updated',id:'pte:'+result.id},now())
 return json({ok:true,pending:result.status!=='succeeded'})
}
async function mutate(db,d,env,owner,local){
 const q=query(db),at=now(),target=d.target,note=text(d.note,400),action=d.action
 if(!uuid(d.id)||!d.confirm||d.confirm!==true||!note||(!uuid(target)&&action!=='setting'))return fail('invalid')
 const log=q('INSERT INTO pte_ops_log VALUES(?,?,?,?,?,?)',d.id,owner,action,target,note,at)
 if(action==='refund'||action==='cancel'){
  const config=JSON.parse(env.PTE_STRIPE_CONFIG||'{}')
  if(config.site!==project||config.live!==!local||!['sk','rk'].some(prefix=>config.secret?.startsWith(prefix+(local?'_test_':'_live_'))))return fail('payment_config',503)
  return paymentAction(db,d,stripeClient(config.secret),log)
 }
 const ops=[]
 if(action==='setting'){
  if(!Object.hasOwn({alerts:1,cloud:1,threshold:1,reminders:1},target)||!(target==='threshold'?[60,70,80,90,95]:[0,1]).includes(d.value))return fail('invalid')
  ops.push(q('INSERT OR REPLACE INTO pte_controls VALUES(?,?)',target,d.value))
 }else if(action==='feedback'){
  if(!['handling','closed'].includes(d.state))return fail('invalid')
  ops.push(q('UPDATE pte_feedback SET state=?,reply=? WHERE id=?',d.state,note,target))
 }else if(action==='reject'||action==='review'){
  ops.push(q("UPDATE pte_requests SET state=? WHERE id=? AND state IN ('received','processing')",action==='reject'?'declined':'processing',target))
 }else if(action==='flag'||action==='credit'){
  const u=await q(users+' WHERE u.id=?',target).first()
  if(!u)return fail('missing',404)
  if(action==='flag'){
   if(!['normal','blocked','risk'].includes(d.state)||owner===target)return fail('invalid')
   ops.push(q('INSERT OR REPLACE INTO pte_flags VALUES(?,?)',target,d.state))
   if(d.state==='blocked')ops.push(q('DELETE FROM sessions WHERE user_id=?',target))
  }else{
   const n=d.delta
   if(!Number.isSafeInteger(n)||n===0||Math.abs(n)>10000||u.balance+n<0||d.balance!==u.balance)return fail('balance',409)
   if(n>0)ops.push(q(`INSERT INTO pte_grants(id,owner,origin,starts,expires,credits)
    SELECT ?,u.id,'pack',?,?,? FROM users u WHERE u.id=? AND ${available}=?`,'manual:'+d.id,at,forever,n,target,u.balance))
   else ops.push(q(`WITH stock AS (SELECT g.id,g.expires,${remaining} left_now FROM pte_grants g WHERE g.owner=? AND ${active}),
    parts AS (SELECT id,min(left_now,?-coalesce(sum(left_now) over (order by expires,id rows between unbounded preceding and 1 preceding),0)) take,sum(left_now) over () balance FROM stock)
    INSERT INTO pte_admin_debits SELECT id,?,take,? FROM parts WHERE take>0 AND balance=?`,target,-n,d.id,at,u.balance))
  }
 }else return fail('invalid')
 // A duplicate audit UUID aborts the whole atomic batch, including a replayed credit.
 const rows=await db.batch([...ops,log])
 return rows[0].meta.changes?json({ok:true}):fail('changed',409)
}
export async function operations(request,env,sessionOwner){
 const url=new URL(request.url),local=['localhost','127.0.0.1'].includes(url.hostname)
 if((!local&&url.origin!==root)||request.method!=='POST'||request.headers.get('Origin')!==url.origin||request.headers.get('X-PTE-Action')!=='operations'||request.headers.get('content-type')!=='application/json')return fail('forbidden',403)
 if(Number(request.headers.get('content-length'))>4096)return fail('size',413)
 const d=await request.json().catch(()=>null)
 if(!d||typeof d.action!=='string')return fail('invalid')
 const db=env.DB,q=query(db)
 try{
  if(url.pathname==='/api/visit'){
   if(d.allow!==true||!uuid(d.visitor)||!['view','upload','scan','generate'].includes(d.action))return fail('invalid')
   await ensure(db)
   const day=Math.floor(now()/86400),source=['search','social','referral'].includes(d.source)?d.source:'direct'
   const region=/^[A-Z]{2}$/.test(request.cf?.country)?request.cf.country:'--'
   const update=d.action==='view'?'NOTHING':'UPDATE SET '+d.action+'=1'
   await q('INSERT INTO pte_visits(day,visitor,source,region,upload,scan,generate) VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,visitor) DO '+update,day,d.visitor,source,region,Number(d.action==='upload'),Number(d.action==='scan'),Number(d.action==='generate')).run()
   if(Math.random()<.02)await q('DELETE FROM pte_visits WHERE day<?',day-89).run()
   return json({ok:true})
  }
  const owner=await sessionOwner(request,env)
  if(!owner)return fail('login',401)
  await ensure(db)
  if(url.pathname==='/api/feedback'){
   if(d.action==='write'){
    const body=text(d.body,600)
    if(!body||owner!==d.account)return fail('invalid')
    const res=await q("INSERT INTO pte_feedback SELECT ?,?,?,NULL,'new',? WHERE (SELECT count(*) FROM pte_feedback WHERE owner=? AND created>?)<5",crypto.randomUUID(),owner,body,now(),owner,now()-86400).run()
    if(!res.meta.changes)return fail('limit',429)
   }else if(d.action!=='list')return fail('invalid')
   return json({rows:(await q('SELECT body,reply,created,state FROM pte_feedback WHERE owner=? ORDER BY created DESC LIMIT 20',owner).all()).results})
  }
  const who=await q("SELECT u.email FROM users u JOIN identities i ON i.user_id=u.id WHERE i.provider='google' AND u.verified_at IS NOT NULL AND u.id=?",owner).first()
  if(!await operator(who?.email,env))return fail('forbidden',403)
  if(d.action==='dashboard')return await dashboard(db,d,env)
  if(d.action==='detail')return await detail(q,d)
  return await mutate(db,d,env,owner,local)
 }catch{return fail('unavailable',503)}
}
