import {query,now,month,forever} from './stripe-ledger.mjs'
export const events=['checkout.session.completed','checkout.session.async_payment_succeeded',
 'checkout.session.async_payment_failed','checkout.session.expired','invoice.paid','invoice.payment_failed',
 'customer.subscription.created','customer.subscription.updated','customer.subscription.deleted',
 'charge.refunded','charge.dispute.created','radar.early_fraud_warning.created']
const site='phototexteditor.net'
const ref=o=>typeof o==='string'?o:o?.id
function check(x){if(!x)throw Error('Unverified Stripe resource')}
export async function receive(db,client,event,plans){
 const type=event.type,o=event.data.object,q=query(db),at=now()
 if(!events.includes(type)||await q('SELECT 1 FROM pte_events WHERE id=?',event.id).first())return
 const receipt=id=>q('INSERT OR IGNORE INTO pte_events VALUES (?,?,?,?)',event.id,type,at,id)
 if(type.startsWith('charge.')||type.startsWith('radar.')){
  const pi=ref(o.payment_intent)
  if(!pi||!await q('SELECT 1 FROM pte_grants WHERE payment=?',pi).first())return
  await db.batch([q('INSERT OR IGNORE INTO pte_holds VALUES(?,?,?)',pi,type,at),q('UPDATE pte_grants SET blocked=1 WHERE payment=?',pi),receipt(pi)])
  return
 }
 // Shared Stripe account. Never match an order by email, and ignore other customers.
 const customer=ref(o.customer)
 if(!customer)return
 const account=await q('SELECT owner FROM pte_customers WHERE customer=?',customer).first()
 if(!account)return
 const owner=account.owner
 const checkout=type.startsWith('checkout.'),invoice=type.startsWith('invoice.')
 let sub=null,orderId
 if(checkout){
  if(o.metadata?.site!==site)return
  orderId=o.client_reference_id
 }else{
  const sid=invoice?ref(o.parent?.subscription_details?.subscription):o.id
  if(!sid)return
  sub=await client.subscriptions.retrieve(sid)
  if(sub.metadata?.site!==site||ref(sub.customer)!==customer)return
  orderId=sub.metadata.order
 }
 if(!orderId)return
 const order=await q('SELECT * FROM pte_orders WHERE id=? AND owner=?',orderId,owner).first()
 if(!order)return
 const plan=plans[order.sku],ops=[]
 check(plan)
 let payment,source,start=at,end=forever
 if(checkout){
  check(o.id===order.session&&o.metadata.order===order.id&&o.metadata.sku===order.sku&&o.mode===(plan.interval?'subscription':'payment'))
  if(type==='checkout.session.expired'||type==='checkout.session.async_payment_failed'){
   ops.push(q("UPDATE pte_orders SET state=? WHERE id=? AND state IN ('open','processing')",type.endsWith('expired')?'expired':'failed',order.id))
  }else{
   check(o.currency==='usd'&&o.amount_total===plan.amount)
   if(o.payment_status!=='paid'||plan.interval){
    ops.push(q("UPDATE pte_orders SET state='processing' WHERE id=? AND state='open'",order.id))
   }else{
    const items=await client.checkout.sessions.listLineItems(o.id,{limit:2})
    check(items.data.length===1&&items.data[0].quantity===1&&items.data[0].price?.id===order.price)
    payment=ref(o.payment_intent)
    check(payment)
    source=o.id
    ops.push(q("UPDATE pte_orders SET state='paid' WHERE id=?",order.id))
   }
  }
 }else{
  check(plan.interval&&sub.metadata.sku===order.sku&&(!order.subscription||order.subscription===sub.id))
  const item=sub.items.data[0]
  check(sub.items.data.length===1&&item?.price?.id===order.price&&item.quantity===1)
  const ended=['canceled','incomplete_expired'].includes(sub.status)
  const state=ended?'ended':sub.status==='active'?'active':sub.status==='incomplete'?'processing':'past_due'
  ops.push(q('UPDATE pte_orders SET subscription=?,state=? WHERE id=? AND state NOT IN (\'ended\',\'expired\')',sub.id,state,order.id))
  if(ended)ops.push(q('UPDATE pte_grants SET expires=min(expires,?) WHERE origin=?',Math.min(at,sub.ended_at||at),sub.id))
  if(type==='invoice.paid'&&!ended&&order.state!=='ended'){
   check(o.status==='paid'&&o.currency==='usd'&&o.amount_paid===plan.amount&&o.total===plan.amount)
   const line=o.lines.data[0]
   check(o.lines.data.length===1&&line.pricing?.price_details?.price===order.price&&line.quantity===1)
   const paid=await client.invoicePayments.list({invoice:o.id,status:'paid',limit:2})
   check(paid.data.length===1)
   payment=ref(paid.data[0].payment.payment_intent)
   check(payment)
   source=o.id
   start=line.period.start;end=line.period.end
   check(end>start)
  }
 }
 if(payment){
  const pi=await client.paymentIntents.retrieve(payment,{expand:['latest_charge']})
  check(ref(pi.customer)===customer&&pi.status==='succeeded'&&pi.currency==='usd'&&pi.amount_received===plan.amount)
  const charge=pi.latest_charge
  check(charge?.id)
  if(charge.amount_refunded||charge.disputed||charge.fraud_details?.stripe_report==='fraudulent')
   ops.push(q('INSERT OR IGNORE INTO pte_holds VALUES(?,?,?)',payment,'refund_or_risk',at))
  const batches=plan.interval==='year'?12:1
  for(let i=0;i<batches;i++){
   // Availability is date-gated in D1. Annual purchases never grant all credits up front.
   const from=i?month(start,i):start
   const until=sub?(i+2<=batches?Math.min(month(start,i+2),end):month(end,1)):forever
   ops.push(q(`INSERT OR IGNORE INTO pte_grants(id,owner,origin,payment,starts,expires,credits,blocked)
    VALUES(?,?,?,?,?,?,?,EXISTS(SELECT 1 FROM pte_holds WHERE payment=?))`,
   source+':'+i,owner,sub?.id||'pack',payment,from,until,plan.credits,payment))
  }
 }
 // One receipt per event, one grant per invoice or paid session even after a retry.
 await db.batch([...ops,receipt(order.id)])
}
