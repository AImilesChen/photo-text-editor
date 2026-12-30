import {statement} from './statement.mjs'
import {billingRequest} from './billing-requests.mjs'
import Stripe from 'stripe'
import {tiers} from '../src/pricing.mjs'
import {ensure,query,now,balance} from './stripe-ledger.mjs'
import {receive} from './stripe-events.mjs'
export const project='phototexteditor.net'
export const root='https://'+project
export const plans=Object.fromEntries(['pack','monthly','annual'].flatMap((kind,i)=>tiers.map(t=>{
 const sku=kind+'_'+t.name.toLowerCase()
 return [sku,{sku,tier:t.name,amount:Math.round(t.cost[i]*100),credits:i?t.grant:t.pack,
  interval:['','month','year'][i]}]
})))
export function stripeClient(secret){
 return new Stripe(secret,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1,timeout:12000})
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-robots-tag':'noindex'}})
const fail=(error,status=400)=>json({error},status)
const pick=(plans,key)=>typeof key==='string'&&Object.hasOwn(plans,key)?plans[key]:null
export function checkoutParams(order,customer,plan,base){
 const meta={site:project,order:order.id,sku:plan.sku}
 return {
  customer,client_reference_id:order.id,metadata:meta,mode:plan.interval?'subscription':'payment',
  line_items:[{price:order.price,quantity:1}],expires_at:order.expires,
  integration_identifier:'pte_'+order.id.replaceAll('-','').slice(0,8).replace(/[0-9]/g,n=>String.fromCharCode(103+Number(n))),
  adaptive_pricing:{enabled:false},
  success_url:base+'/pricing?paid='+order.id,cancel_url:base+'/pricing?canceled='+order.id,
  ...(plan.interval?{subscription_data:{metadata:meta}}:{payment_intent_data:{metadata:meta}})
 }
}
async function customerFor(db,client,owner){
 const q=query(db)
 const existing=await q('SELECT customer FROM pte_customers WHERE owner=?',owner).first()
 if(existing)return existing.customer
 const c=await client.customers.create({metadata:{site:project}},{idempotencyKey:'pte-customer-'+owner})
 await q('INSERT OR IGNORE INTO pte_customers VALUES(?,?,?)',owner,c.id,now()).run()
 return (await q('SELECT customer FROM pte_customers WHERE owner=?',owner).first()).customer
}
export async function startPayment(db,client,config,owner,plan,base){
 const q=query(db),at=now()
 const price=pick(config.prices,plan.sku)
 if(!price)return fail('unavailable',503)
 const customer=await customerFor(db,client,owner)
 const prior=await q("SELECT * FROM pte_orders WHERE owner=? AND (sku=? OR (?=1 AND sku NOT LIKE 'pack_%')) AND state IN ('open','processing','active','past_due') LIMIT 1",
 owner,plan.sku,plan.interval?1:0).first()
 if(prior){
  if(prior.state!=='open')return fail(prior.state==='processing'?'pending':'subscription_exists',409)
  if(prior.session){
   const old=await client.checkout.sessions.retrieve(prior.session)
   if(old.customer!==customer)throw Error('owner')
   if(old.status==='open'&&prior.sku===plan.sku)return json({url:old.url})
   if(old.status==='open')await client.checkout.sessions.expire(old.id)
   if(old.status==='complete')return fail('pending',409)
   await q("UPDATE pte_orders SET state='expired' WHERE id=? AND state='open'",prior.id).run()
  }else if(prior.expires<at)await q("UPDATE pte_orders SET state='expired' WHERE id=? AND session IS NULL AND state='open'",prior.id).run()
  else if(prior.sku!==plan.sku)return fail('pending',409)
 }
 const order={id:crypto.randomUUID(),price,expires:at+3600}
 await q(`INSERT OR IGNORE INTO pte_orders(id,owner,sku,price,state,created,expires)
  SELECT ?,?,?,?,'open',?,? WHERE (SELECT count(*) FROM pte_orders WHERE owner=? AND created>?)<20`,
  order.id,owner,plan.sku,price,at,order.expires,owner,at-3600).run()
 const current=await q("SELECT * FROM pte_orders WHERE owner=? AND sku=? AND state='open'",owner,plan.sku).first()
 if(!current)return fail('checkout_busy',409)
 const session=await client.checkout.sessions.create(checkoutParams(current,customer,plan,base),{idempotencyKey:'pte-checkout-'+current.id})
 if(!session.url||session.customer!==customer||session.livemode!==config.live||session.currency!=='usd'||session.amount_total!==plan.amount)throw Error('session mismatch')
 await q("UPDATE pte_orders SET session=? WHERE id=? AND state='open'",session.id,current.id).run()
 return json({url:session.url})
}
export async function billing(request,env,sessionOwner){
 const url=new URL(request.url),action=url.pathname.slice('/api/billing/'.length)
 const local=['localhost','127.0.0.1'].includes(url.hostname)
 if(url.origin!==root&&!local)return fail('not_found',404)
 if(!['webhook','status','activity','orders','request','periods','checkout','portal','unlock','download'].includes(action))return fail('not_found',404)
 if(request.method!=='POST')return fail('method',405)
 if(action!=='webhook'&&(request.headers.get('origin')!==url.origin||request.headers.get('x-pte-action')!==action))return fail('forbidden',403)
 try{
  const db=env.DB,config=JSON.parse(env.PTE_STRIPE_CONFIG||'{}')
  if(!config.secret||!config.signing||config.site!==project||config.live===local||
   !config.secret.startsWith(config.live?'sk_live_':'sk_test_')&&!config.secret.startsWith(config.live?'rk_live_':'rk_test_'))return fail('unavailable',503)
  const client=stripeClient(config.secret)
  if(action==='webhook'){
   let event
   try{
    event=await client.webhooks.constructEventAsync(await request.text(),request.headers.get('stripe-signature'),config.signing,300,Stripe.createSubtleCryptoProvider())
   }catch{return fail('signature',400)}
   if(event.livemode!==config.live||event.account)return fail('environment',400)
   await ensure(db)
   await receive(db,client,event,plans)
   return json({received:true})
  }
  const owner=await sessionOwner(request,env)
  if(!owner)return fail('login',401)
  if(+request.headers.get('content-length')>1024)return fail('size',413)
  const data=await request.json().catch(()=>null)
  if(!data||typeof data!=='object')return fail('invalid')
  await ensure(db)
  const q=query(db)
  if(data.account!==undefined&&data.account!==owner)return fail('changed_account',409)
  if(action==='request'||action==='periods'){
   if(data.account!==owner)return fail('changed_account',409)
   const result=await billingRequest(db,owner,data,action==='request')
   return result?json(result):fail('invalid')
  }
  if(action==='activity'||action==='orders'){
   if(!Number.isSafeInteger(data.offset??0)||(data.offset??0)<0)return fail('invalid')
   return json(await statement(db,owner,action,data))
  }
  if(action==='checkout'){
   const plan=pick(plans,data.sku)
   if(!plan)return fail('plan')
   return await startPayment(db,client,config,owner,plan,url.origin)
  }
  if(action==='portal'){
   const c=await q('SELECT customer FROM pte_customers WHERE owner=?',owner).first()
   if(!c)return fail('no_customer',404)
   const session=await client.billingPortal.sessions.create({customer:c.customer,configuration:config.portal,return_url:url.origin+(data.fromAccount?'/account#billing':'/pricing')})
   return json({url:session.url})
  }
  if(action!=='status'&&!/^[a-f0-9-]{36}$/.test(data.batch||''))return fail('invalid')
  if(action==='unlock'&&(data.account!==owner||!['free','paid'].includes(data.source)))return fail('confirmation')
  const identity=await q("SELECT subject FROM identities WHERE provider='google' AND user_id=?",owner).first()
  if(!identity)return fail('login',401)
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pte-trial:'+identity.subject))
  const trialKey=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  const state=await balance(db,owner,data.batch,action==='unlock'?data.source:false,now(),trialKey)
  if(action==='unlock'&&!state.unlocked)return fail('empty',402)
  if(action==='status'&&data.summary){
   const summary=await statement(db,owner,'summary',data)
   Object.assign(state,summary)
  }
  if(action==='status'&&typeof data.order==='string'){
   const order=await q("SELECT state,EXISTS(SELECT 1 FROM pte_grants WHERE owner=? AND (origin=o.subscription OR id=o.session||':0') AND blocked=0) AS granted FROM pte_orders o WHERE owner=? AND id=?",owner,owner,data.order).first()
   state.order=order?.state
   state.granted=!!order?.granted
  }
  return json(state)
 }catch(e){
  console.error('Billing request failed',action,e?.type||e?.name,e?.statusCode)
  return fail('unavailable',503)
 }
}
