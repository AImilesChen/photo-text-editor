import {query,now} from './stripe-ledger.mjs'

// Account-bound, no card data, uploaded content or open-ended text. A request
// records the statement, never calls Stripe or cancels an unrelated renewal.
export async function billingRequest(db,owner,data,submit){
 const q=query(db)
 if(typeof data.order!=='string'||data.order.length>72)return null
 const order=await q(`SELECT id,sku,session,subscription,created FROM pte_orders
   WHERE id=? AND owner=? AND state NOT IN ('failed','expired','open')`,data.order,owner).first()
 if(!order)return null
 const {results:periods}=await q(`SELECT min(g.starts) AS period,
   max(g.blocked) AS held,max(r.reason) AS reason,max(r.refunded) AS refunded
   FROM pte_grants g LEFT JOIN pte_review r ON r.payment=g.payment
   WHERE g.owner=? AND (g.origin=? OR g.id=?) AND g.payment IS NOT NULL
   GROUP BY g.payment ORDER BY period DESC`,owner,order.subscription,order.session+':0').all()
 if(!periods.length)periods.push({period:order.created})
 if(!submit){
  const {results:requests}=await q('SELECT id,period,kind,created,state FROM pte_requests WHERE order_id=? ORDER BY created DESC',order.id).all()
  return {periods,requests}
 }
 if(!['refund','withdrawal','duplicate','missing','technical'].includes(data.kind)||
    !periods.some(p=>p.period===data.period)||data.confirm!==true)return null
 const args=[order.id,data.period,data.kind]
 const result=await db.batch([
  q('INSERT OR IGNORE INTO pte_requests(id,order_id,period,kind,created) VALUES(?,?,?,?,?)',crypto.randomUUID(),...args,now()),
  q('SELECT id,period,kind,created,state FROM pte_requests WHERE order_id=? AND period=? AND kind=?',...args)
 ])
 return {receipt:result[1].results[0]}
}
