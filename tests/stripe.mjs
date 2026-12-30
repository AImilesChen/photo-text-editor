import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {ensure,now,balance,query,month} from '../scripts/stripe-ledger.mjs'
import {plans,startPayment,billing} from '../scripts/stripe-api.mjs'
import {receive} from '../scripts/stripe-events.mjs'
import Stripe from 'stripe'

export function memory(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY)')
 db.exec("CREATE TABLE identities(provider TEXT,user_id TEXT,subject TEXT); INSERT INTO identities VALUES('google','test','test-subject')")
 const prepare=sql=>{
  const s=()=>db.prepare(sql)
  let v=[]
  return {bind(...a){v=a;return this},first:()=>s().get(...v),run:()=>({meta:s().run(...v)}),all:()=>({results:s().all(...v)})}
 }
 return {prepare,batch(statements){
  db.exec('BEGIN')
  try{const r=statements.map(s=>s.all());db.exec('COMMIT');return r}
  catch(e){db.exec('ROLLBACK');throw e}
 }}
}
const db=memory(),owner='test',api='http://localhost',q=query(db)
await ensure(db)
const env={DB:db,PTE_STRIPE_CONFIG:JSON.stringify({site:'phototexteditor.net',live:false,secret:'sk_test_'+'0'.repeat(24),signing:'local-only'})}
const send=(action,input={},uid=owner,origin=api,sig='')=>billing(new Request(api+'/api/billing/'+action,
 {method:'POST',body:JSON.stringify(input),headers:{origin,'x-pte-action':action,'stripe-signature':sig}}),env,()=>uid)
assert.equal((await send('unlock',{},null)).status,401)
assert.equal((await send('checkout',{sku:'free'})).status,400)
assert.equal((await send('status',{},owner,'https://example.org')).status,403)
assert.equal((await send('webhook')).status,400)
const ignored={id:'evt_test',type:'invoice.paid',livemode:false,data:{object:{customer:'other'}}}
const sig=new Stripe('unused').webhooks.generateTestHeaderString({payload:JSON.stringify(ignored),secret:'local-only'})
assert.equal((await send('webhook',ignored,owner,api,sig)).status,200)
assert.equal((await send('webhook',{...ignored,type:'invoice.payment_failed'},owner,api,sig)).status,400)
const batch=crypto.randomUUID()
const spend=()=>send('unlock',{batch,account:owner,source:'free'})
assert.equal((await send('download',{batch},null)).status,401)
assert.equal((await send('unlock',{batch,account:'other',source:'free'})).status,409)
assert.equal((await send('unlock',{batch})).status,400)
assert.equal((await send('download',{batch})).status,200)
await Promise.all([spend(),spend(),spend()])
assert.equal((await (await send('download',{batch})).json()).credits,2)
assert.equal((await balance(db,'other',batch)).unlocked,false)
for(let n=0;n<3;n++)assert.equal((await send('unlock',{account:owner,source:'free',batch:crypto.randomUUID()})).status,n===2?402:200)
const t=now()
const mock={
 customers:{create:()=>({id:'cus_test'})},
 checkout:{sessions:{
  create:args=>({customer:args.customer,id:'cs_test',url:'https://checkout.stripe.com/',currency:'usd',amount_total:899,livemode:false}),
  listLineItems:()=>({data:[{quantity:1,price:{id:'price_test'}}]})
 }},
 paymentIntents:{retrieve:()=>({customer:'cus_test',currency:'usd',amount_received:899,status:'succeeded',latest_charge:{id:'charge'}})}
}
await startPayment(db,mock,{prices:{pack_lite:'price_test'},live:false},owner,plans.pack_lite,api)
const id=q('SELECT id FROM pte_orders').first().id
const session={id:'cs_test',customer:'cus_test',amount_total:899,currency:'usd',mode:'payment',client_reference_id:id,
 metadata:{site:'phototexteditor.net',order:id,sku:'pack_lite'},payment_status:'unpaid',payment_intent:'pi_test'}
const emit=(type,o)=>receive(db,mock,{id:crypto.randomUUID(),type,data:{object:o}},plans)
await emit('checkout.session.completed',session)
assert.equal((await (await send('status')).json()).credits,0)
session.payment_status='paid'
await assert.rejects(emit('checkout.session.completed',{...session,amount_total:1}))
await emit('checkout.session.async_payment_succeeded',session)
await emit('checkout.session.completed',session)
assert.equal((await (await send('status')).json()).credits,30)
assert.equal((await send('unlock',{account:owner,source:'free',batch:crypto.randomUUID()})).status,402)
assert.equal((await send('unlock',{account:owner,source:'paid',batch:crypto.randomUUID()})).status,200)
assert.equal((await (await send('status')).json()).credits,29)
const summary=await (await send('status',{summary:true})).json()
assert.equal(summary.sources.find(s=>s.kind==='pack').amount,29)
assert.equal(summary.unlocks.length,4)
assert.equal((await (await send('orders')).json()).rows[0].payments,1)
const lookup={account:owner,order:id}
const firstPeriod=(await (await send('periods',lookup)).json()).periods[0].period
const request={...lookup,period:firstPeriod,kind:'withdrawal',confirm:true}
assert.equal((await send('request',request,null)).status,401)
assert.equal((await send('request',{...request,account:'other'},'other')).status,400)
assert.equal((await send('request',{...request,period:0})).status,400)
assert.equal((await send('request',{...request,confirm:false})).status,400)
assert.equal((await send('request',{...request,kind:'charge'})).status,400)
const receipts=await Promise.all([1,2].map(async()=> (await (await send('request',request)).json()).receipt))
assert.ok(receipts[0]?.id)
assert.deepEqual(receipts[0],receipts[1])
assert.deepEqual((await (await send('periods',lookup)).json()).requests,[receipts[0]])
assert.equal((await send('request',{...request,kind:'refund'})).status,200)
assert.equal((await (await send('status')).json()).credits,29)
assert.equal((await (await send('activity',{filter:'used'})).json()).rows.length,4)
assert.equal((await (await send('activity',{filter:'added'})).json()).rows.length,2)
assert.equal((await send('activity',{account:'someone-else'})).status,409)
assert.deepEqual((await (await send('activity',{},'other')).json()).rows.map(x=>x.kind),['trial'])
assert.equal((await (await send('orders',{},'other')).json()).rows.length,0)
let refunds=[],disputes=[]
mock.refunds={list:()=>({data:refunds})}
mock.disputes={list:()=>({data:disputes})}
const readPi=mock.paymentIntents.retrieve
mock.paymentIntents.retrieve=id=>({id,...readPi()})
const adjustment={payment_intent:'pi_test'}
const status=async()=> (await (await send('status')).json()).credits
refunds=[{...adjustment,status:'succeeded',currency:'usd',amount:300}]
await emit('charge.refunded',{payment_intent:'pi_unrelated'})
assert.equal(await status(),29)
await emit('charge.refunded',adjustment)
assert.equal(await status(),19)
await emit('refund.updated',adjustment)
assert.equal(await status(),19)
assert.equal((await (await send('status',{summary:true})).json()).sources.find(g=>g.kind==='pack').amount,19)
assert.equal((await (await send('activity')).json()).rows.find(r=>r.kind==='refund').delta,-10)
disputes=[{...adjustment,status:'needs_response'}]
await emit('charge.dispute.created',adjustment)
assert.equal(await status(),0)
disputes[0].status='won'
await emit('charge.dispute.closed',adjustment)
assert.equal(await status(),19)
refunds[0].status='failed'
await emit('refund.failed',adjustment)
assert.equal(await status(),29)
refunds=[{...adjustment,status:'succeeded',currency:'usd',amount:899}]
await emit('charge.refunded',adjustment)
assert.equal((await (await send('status')).json()).credits,0)
const start=Date.UTC(2028,0,31)/1000,end=month(start,12)
assert.equal(month(start,1),Date.UTC(2028,1,29)/1000)
q("INSERT INTO pte_orders(id,owner,sku,price,state,created,expires) VALUES('annual',?,'annual_lite','price2','open',?,?)",owner,t,t+600).run()
const sub={id:'sub',customer:'cus_test',status:'active',metadata:{site:'phototexteditor.net',sku:'annual_lite',order:'annual'},items:{data:[{price:{id:'price2'},quantity:1}]}}
mock.subscriptions={retrieve:()=>sub}
mock.invoicePayments={list:()=>({data:[{payment:{payment_intent:'pi2'}}]})}
mock.paymentIntents.retrieve=()=>({customer:'cus_test',currency:'usd',amount_received:9999,status:'succeeded',latest_charge:{id:'charge2'}})
const invoice={id:'inv',customer:'cus_test',status:'paid',currency:'usd',total:9999,amount_paid:9999,
 parent:{subscription_details:{subscription:'sub'}},lines:{data:[{quantity:1,pricing:{price_details:{price:'price2'}},period:{start,end}}]}}
for(let i=0;i<2;i++)await emit('invoice.paid',invoice)
assert.equal((await send('unlock',{account:owner,source:'free',batch:crypto.randomUUID()})).status,402)
const at=async n=>(await balance(db,owner,'',false,month(start,n),q("SELECT substr(id,7) AS value FROM pte_grants WHERE origin='trial' AND owner=?",owner).first().value)).credits
assert.equal(await at(0),60)
assert.equal(await at(1),120)
assert.equal(await at(7),120)
const annualRead=mock.paymentIntents.retrieve
mock.paymentIntents.retrieve=id=>({id,...annualRead()})
disputes=[]
refunds=[{payment_intent:'pi2',status:'succeeded',currency:'usd',amount:5000}]
await emit('charge.refunded',refunds[0])
assert.equal(await at(0),60)
assert.equal(await at(7),0)
assert.equal(q('SELECT sum(removed) AS n FROM pte_reductions').first().n,360)
assert.equal((await (await send('periods',{account:owner,order:'annual'})).json()).periods.length,1)
assert.equal((await (await send('periods',lookup)).json()).periods[0].reason,'refunded')
sub.status='canceled';sub.ended_at=end
await emit('customer.subscription.deleted',sub)
assert.equal(await at(12),0)
console.log('Passed: access, signatures, trial, duplicate unlock, shared customer isolation, payment checks, retry, refund, annual rollover, cancellation')
