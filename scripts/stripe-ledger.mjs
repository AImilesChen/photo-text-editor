// Application-owned D1 tables. Deliberately separate from the local Python demo.
import {operationsSchema} from './ops-schema.mjs'
export const schema=[
 ...operationsSchema,
 `CREATE TABLE IF NOT EXISTS pte_customers(
  owner TEXT PRIMARY KEY, customer TEXT NOT NULL UNIQUE, created INTEGER NOT NULL
 )`,
 `CREATE TABLE IF NOT EXISTS pte_orders(
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, sku TEXT NOT NULL, price TEXT NOT NULL,
  session TEXT UNIQUE, subscription TEXT UNIQUE, state TEXT NOT NULL, created INTEGER NOT NULL,
  expires INTEGER NOT NULL, retry_at INTEGER NOT NULL DEFAULT 0
 )`,
 `CREATE UNIQUE INDEX IF NOT EXISTS pte_one_subscription ON pte_orders(owner)
  WHERE sku NOT LIKE 'pack_%' AND state IN ('open','processing','active','past_due')`,
 `CREATE UNIQUE INDEX IF NOT EXISTS pte_one_checkout ON pte_orders(owner,sku)
  WHERE state IN ('open','processing')`,
 `CREATE TABLE IF NOT EXISTS pte_grants(
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, origin TEXT NOT NULL, payment TEXT,
  starts INTEGER NOT NULL, expires INTEGER NOT NULL, credits INTEGER NOT NULL CHECK(credits>0),
  blocked INTEGER NOT NULL DEFAULT 0
 )`,
 'CREATE INDEX IF NOT EXISTS pte_balance ON pte_grants(owner,expires)',
 'CREATE INDEX IF NOT EXISTS pte_payment ON pte_grants(payment)',
 `CREATE TABLE IF NOT EXISTS pte_unlocks(
  owner TEXT NOT NULL, batch TEXT NOT NULL, source TEXT NOT NULL REFERENCES pte_grants(id),
  created INTEGER NOT NULL, PRIMARY KEY(owner,batch)
 )`,
 'CREATE INDEX IF NOT EXISTS pte_usage ON pte_unlocks(source)',
 `CREATE TABLE IF NOT EXISTS pte_events(
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, received INTEGER NOT NULL, ref TEXT NOT NULL
 )`,
 `CREATE TABLE IF NOT EXISTS pte_holds(
  payment TEXT PRIMARY KEY, reason TEXT NOT NULL, created INTEGER NOT NULL
 )`,
 `CREATE TABLE IF NOT EXISTS pte_review(
  payment TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, amount INTEGER NOT NULL,
  refunded INTEGER NOT NULL, reason TEXT, updated INTEGER NOT NULL
 )`,
 `CREATE TABLE IF NOT EXISTS pte_reductions(
  grant_id TEXT PRIMARY KEY REFERENCES pte_grants(id), removed INTEGER NOT NULL CHECK(removed>=0), created INTEGER NOT NULL
 )`,
 `CREATE TABLE IF NOT EXISTS pte_requests(
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES pte_orders(id), period INTEGER NOT NULL,
  kind TEXT NOT NULL, created INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'received',
  UNIQUE(order_id,period,kind)
 )`
]
const ready=new WeakMap()
export async function ensure(db){
 if(!ready.has(db)){
  const init=(async()=>{
   // Validate the application binding. No destructive statements or admin route.
   await db.prepare('SELECT id FROM users LIMIT 0').all()
   const names=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'pte_*'").all()
   const existing=new Set(names.results.map(r=>r.name))
   if(schema.some(sql=>sql.startsWith('CREATE TABLE')&&!existing.has(sql.match(/pte_\w+/)[0])))
    await db.batch(schema.map(s=>db.prepare(s)))
  })()
  ready.set(db,init)
  init.catch(()=>ready.delete(db))
 }
 return ready.get(db)
}
export const now=()=>Math.floor(Date.now()/1000)
export const query=db=>(sql,...args)=>db.prepare(sql).bind(...args)
export const forever=253402300799
const freeSQL="INSERT OR IGNORE INTO pte_grants(id,owner,origin,starts,expires,credits) VALUES (?,?,'trial',0,?,3)"
export const reduction='coalesce((SELECT removed FROM pte_reductions WHERE grant_id=g.id),0)'
export const remaining='max(0,g.credits-'+reduction+'-(SELECT count(*) FROM pte_unlocks WHERE source=g.id)-coalesce((SELECT sum(amount) FROM pte_admin_debits WHERE source=g.id),0))'
const valid='g.owner=? AND g.starts<=? AND g.expires>? AND g.blocked=0'
export async function balance(db,owner,batch,spend=false,at=now(),trialKey=owner){
 const q=query(db)
 const statements=[q(freeSQL,'trial:'+trialKey,owner,forever)]
 // Select and consume in the same SQLite statement, even on concurrent downloads.
 if(spend)statements.push(q(`INSERT OR IGNORE INTO pte_unlocks(owner,batch,source,created)
  SELECT owner,?,id,? FROM pte_grants g WHERE ${valid} AND (${remaining})>0 AND (origin='trial')=?
  ORDER BY (origin='trial') DESC, expires, id LIMIT 1`,batch,at,owner,at,at,spend==='free'?1:0))
 statements.push(
  q(`SELECT origin,sum(${remaining}) AS left FROM pte_grants g WHERE ${valid} GROUP BY origin`,owner,at,at),
  q('SELECT 1 AS used FROM pte_unlocks u JOIN pte_grants g ON g.id=u.source WHERE u.owner=? AND u.batch=? AND g.blocked=0',owner,batch||''),
  q("SELECT sku,state FROM pte_orders WHERE owner=? AND sku NOT LIKE 'pack_%' AND state IN ('open','processing','active','past_due') LIMIT 1",owner),
  q('SELECT 1 FROM pte_customers WHERE owner=?',owner)
 )
 const [grants,unlocks,subs,customers]=(await db.batch(statements)).slice(-4).map(r=>r.results)
 return {account:owner,trial:grants.find(g=>g.origin==='trial')?.left||0,
  credits:grants.reduce((a,g)=>a+g.left,0),unlocked:!!unlocks.length,subscription:subs[0]||null,customer:!!customers.length}
}
// Keep the original billing day across short months and leap years.
export function month(start,n){
 const d=new Date(start*1000),day=d.getUTCDate()
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n+1,0)
 d.setUTCDate(Math.min(day,d.getUTCDate()))
 return d.getTime()/1000
}
