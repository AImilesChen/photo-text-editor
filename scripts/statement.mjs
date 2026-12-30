import {query,now,forever,remaining} from './stripe-ledger.mjs'

// No Stripe reads, emails, payment IDs or cross-site records. Only verified local data.
export async function statement(db,owner,kind,data={},at=now()){
 const q=query(db)
 const origin="CASE WHEN g.origin='trial' THEN 'trial' WHEN g.id LIKE 'manual:%' THEN 'bonus' WHEN g.origin='pack' THEN 'pack' ELSE 'subscription' END"
 const left=remaining
 if(kind==='summary'){
  const [credits,batches]=await db.batch([
   q(`SELECT CASE WHEN g.id LIKE 'manual:%' THEN 'pack' ELSE ${origin} END AS kind, sum(CASE WHEN g.starts<=? THEN ${left} ELSE 0 END) AS amount,
      min(CASE WHEN g.starts<=? AND g.expires<? AND ${left}>0 THEN g.expires END) AS expiry,
      min(CASE WHEN g.starts>? THEN g.starts END) AS next
      FROM pte_grants g WHERE owner=? AND blocked=0 AND expires>? GROUP BY kind`,at,at,forever,at,owner,at),
   q(`SELECT u.batch FROM pte_unlocks u JOIN pte_grants g ON u.source=g.id
     WHERE u.owner=? AND g.owner=? AND g.blocked=0 AND u.created>=?`,owner,owner,at-8*86400)
  ])
  return {sources:credits.results,unlocks:batches.results.map(r=>r.batch)}
 }
 const offset=data.offset||0
 if(kind==='orders'){
  const rows=await q(`SELECT o.id,o.sku,o.created,o.state,substr(o.id,-8) AS reference,
    EXISTS(SELECT 1 FROM pte_grants g JOIN pte_review r ON r.payment=g.payment WHERE g.owner=o.owner AND
      (g.origin=o.subscription OR g.id=o.session||':0') AND r.refunded>0) AS adjusted,
    (SELECT count(DISTINCT g.payment) FROM pte_grants g WHERE g.owner=o.owner AND
      (g.origin=o.subscription OR g.id=o.session||':0') AND g.blocked=0) AS payments,
    EXISTS(SELECT 1 FROM pte_grants g WHERE g.owner=o.owner AND
      (g.origin=o.subscription OR g.id=o.session||':0') AND g.blocked=1) AS held
    FROM pte_orders o WHERE o.owner=? AND o.state NOT IN ('expired','failed')
    AND (o.state!='open' OR o.expires>?) ORDER BY o.created DESC,o.id DESC LIMIT 21 OFFSET ?`,owner,at,offset).all()
  return page(rows)
 }
 const filter=data.filter==='added'?'delta>0':data.filter==='used'?'delta<0':'1'
 const rows=await q(`WITH entries AS (
   SELECT g.starts AS stamp,${origin} AS kind,g.credits AS delta,NULL AS batch,g.id AS token FROM pte_grants g
    WHERE g.owner=? AND g.starts<=? AND g.starts<g.expires
   UNION ALL SELECT max(g.starts,r.created),'refund',-r.removed,NULL,g.id FROM pte_grants g
    JOIN pte_reductions r ON r.grant_id=g.id WHERE g.owner=? AND g.starts<=? AND g.starts<g.expires
   UNION ALL SELECT u.created,'unlock',-1,u.batch,u.batch FROM pte_unlocks u WHERE u.owner=?
   UNION ALL SELECT d.created,'adjust',-d.amount,NULL,d.action FROM pte_admin_debits d
    JOIN pte_grants g ON g.id=d.source WHERE g.owner=?
   UNION ALL SELECT g.expires,'expired',-(${left}),NULL,g.id FROM pte_grants g
    WHERE g.owner=? AND g.starts<g.expires AND g.expires<=? AND g.blocked=0
   UNION ALL SELECT max(h.created,g.starts),CASE WHEN h.reason='refunded' THEN 'refund' ELSE 'hold' END,-(${left}),NULL,g.id FROM pte_grants g JOIN pte_holds h ON g.payment=h.payment
    WHERE g.owner=? AND g.starts<=? AND g.blocked=1 AND max(h.created,g.starts)<g.expires
  ) SELECT stamp,kind,delta,batch FROM entries WHERE delta!=0 AND ${filter}
   ORDER BY stamp DESC,token DESC,kind LIMIT 21 OFFSET ?`,owner,at,owner,at,owner,owner,owner,at,owner,at,offset).all()
 return page(rows)
}
const page=({results})=>({rows:results.slice(0,20),more:results.length>20})
