// Additive migrations, initialized by the same D1 binding as the payment ledger.
export const operationsSchema=[
 'CREATE TABLE IF NOT EXISTS pte_ops_log(id TEXT PRIMARY KEY, actor TEXT NOT NULL,kind TEXT NOT NULL,target TEXT NOT NULL,note TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS pte_controls(name TEXT PRIMARY KEY, value INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS pte_flags(owner TEXT PRIMARY KEY, state TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS pte_feedback(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,body TEXT NOT NULL,reply TEXT,state TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS pte_admin_debits(source TEXT NOT NULL,action TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),created INTEGER NOT NULL,PRIMARY KEY(source,action))',
 'CREATE TABLE IF NOT EXISTS pte_renewals(sid TEXT PRIMARY KEY,cancel INTEGER NOT NULL,ends INTEGER)',
 'CREATE TABLE IF NOT EXISTS pte_vision_results(id TEXT PRIMARY KEY,ok INTEGER NOT NULL,ms INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS pte_visits(day INTEGER NOT NULL,visitor TEXT NOT NULL,source TEXT NOT NULL,region TEXT NOT NULL,upload INTEGER DEFAULT 0,scan INTEGER DEFAULT 0,generate INTEGER DEFAULT 0,PRIMARY KEY(day,visitor))',
 'CREATE TABLE IF NOT EXISTS pte_refund_actions(request TEXT PRIMARY KEY,payment TEXT UNIQUE NOT NULL,created INTEGER NOT NULL)'
]
export async function operator(email,env){
 if(!email||!env.PTE_OPERATOR_SHA256)return false
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase()))
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')===env.PTE_OPERATOR_SHA256
}
export async function suspended(env,owner){
 if(!owner||!env.PTE_OPERATOR_SHA256)return false
 return !!await env.DB.prepare("SELECT 1 FROM pte_flags WHERE owner=? AND state='blocked'").bind(owner).first()
}
