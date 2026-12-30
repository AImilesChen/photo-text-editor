import {query} from './stripe-ledger.mjs'

const ref=x=>typeof x==='string'?x:x?.id
function verify(value){if(!value)throw Error('Unverified payment adjustment')}

async function list(resource,payment){
 const rows=[]
 let after
 for(;;){
  const page=await resource.list({payment_intent:payment,limit:100,...(after?{starting_after:after}:{})})
  for(const row of page.data){
   verify(ref(row.payment_intent)===payment)
   rows.push(row)
  }
  if(!page.has_more)return rows
  const next=page.data.at(-1)?.id
  verify(next&&after!==next)
  after=next
 }
}

// Use current provider state, never a delta from a potentially stale webhook.
// Only a payment already assigned to this site's customer can trigger Stripe reads.
export async function reconcile(db,client,payment,event,at){
 const q=query(db)
 const local=await q(`SELECT c.customer,r.token,h.reason FROM pte_grants g
   JOIN pte_customers c ON c.owner=g.owner LEFT JOIN pte_review r ON r.payment=g.payment
   LEFT JOIN pte_holds h ON h.payment=g.payment WHERE g.payment=? LIMIT 1`,payment).first()
 if(!local)return
 const pi=await client.paymentIntents.retrieve(payment,{expand:['latest_charge']})
 const charge=pi.latest_charge,amount=pi.amount_received
 verify(pi.id===payment&&ref(pi.customer)===local.customer&&pi.status==='succeeded'&&pi.currency==='usd'&&
  Number.isSafeInteger(amount)&&amount>0&&charge?.id)
 const [refunds,disputes]=await Promise.all([list(client.refunds,payment),list(client.disputes,payment)])
 const refunded=refunds.filter(r=>r.status==='succeeded').reduce((total,r)=>{
  verify(r.currency==='usd'&&Number.isSafeInteger(r.amount)&&r.amount>0)
  return total+r.amount
 },0)
 verify(refunded<=amount)
 const disputed=disputes.some(d=>!['won','warning_closed'].includes(d.status))
 const risk=event.type==='radar.early_fraud_warning.created'||charge.fraud_details?.stripe_report==='fraudulent'||
  ['risk','radar.early_fraud_warning.created'].includes(local.reason)
 const reason=risk?'risk':disputed?'dispute':refunded===amount?'refunded':null
 const token=crypto.randomUUID()
 // Compare-and-swap and all financial mutations run in a single D1 transaction.
 // A concurrent newer snapshot causes a retry, never a stale write.
 const guard='EXISTS(SELECT 1 FROM pte_review WHERE payment=? AND token=?)'
 const guarded=(sql,...args)=>q(sql.replace('@guard',guard),...args,payment,token)
 const ops=[
  q(`INSERT INTO pte_review(payment,token,amount,refunded,reason,updated) VALUES(?,?,?,?,?,?)
     ON CONFLICT(payment) DO UPDATE SET token=excluded.token,amount=excluded.amount,
       refunded=excluded.refunded,reason=excluded.reason,updated=excluded.updated
     WHERE pte_review.token IS ?`,payment,token,amount,refunded,reason,at,local.token??null),
  guarded('DELETE FROM pte_holds WHERE payment=? AND @guard',payment),
  guarded('UPDATE pte_grants SET blocked=? WHERE payment=? AND @guard',reason?1:0,payment),
  guarded('DELETE FROM pte_reductions WHERE grant_id IN (SELECT id FROM pte_grants WHERE payment=?) AND @guard',payment)
 ]
 if(reason)ops.push(guarded('INSERT INTO pte_holds SELECT ?,?,? WHERE @guard',payment,reason,at))
 // Rounding down favours the customer. Reduce later instalments first. Never
 // charge back another payment, a trial, expired credits or an existing unlock.
 if(refunded>0&&refunded<amount)ops.push(guarded(`WITH parts AS (
  SELECT id,credits,starts,max(0,credits-(SELECT count(*) FROM pte_unlocks WHERE source=g.id)-coalesce((SELECT sum(amount) FROM pte_admin_debits WHERE source=g.id),0)) AS available
  FROM pte_grants g WHERE payment=?
 ), allocations AS (
  SELECT id,min(available,max(0,CAST(sum(credits) OVER () * ? / ? AS INTEGER)-
   coalesce(sum(available) OVER (ORDER BY starts DESC,id DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0))) AS deduction
  FROM parts
 ) INSERT INTO pte_reductions SELECT id,deduction,? FROM allocations
 WHERE deduction>0 AND id IN (SELECT id FROM pte_grants WHERE expires>?) AND @guard`,
 payment,refunded,amount,at,at))
 if(refunded===amount)ops.push(guarded("UPDATE pte_requests SET state='refunded' WHERE id IN (SELECT request FROM pte_refund_actions WHERE payment=?) AND @guard",payment))
 else if(refunds.some(r=>r.status==='failed'||r.status==='canceled'))ops.push(guarded("UPDATE pte_requests SET state='check_required' WHERE id IN (SELECT request FROM pte_refund_actions WHERE payment=?) AND @guard",payment))
 ops.push(guarded('INSERT OR IGNORE INTO pte_events SELECT ?,?,?,? WHERE @guard',event.id,event.type,at,payment),
  q('SELECT token FROM pte_review WHERE payment=?',payment))
 const result=await db.batch(ops)
 verify(result.at(-1).results[0]?.token===token)
}
