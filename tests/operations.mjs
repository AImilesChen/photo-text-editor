import assert from 'node:assert/strict'
import {paymentAction} from '../scripts/operations.mjs'
import {plans,project} from '../scripts/stripe-api.mjs'

export async function checkAdmin(mf,db,cookie,admin){
 const origin='https://phototexteditor.net'
 const post=(data,path='admin',auth=cookie,site=origin)=>mf.dispatchFetch(origin+'/api/'+path,{method:'POST',headers:{origin:site,cookie:auth,'content-type':'application/json','X-PTE-Action':'operations'},body:JSON.stringify(data)})
 const call=async(...args)=>{
  const res=await post(...args)
  const out=await res.json()
  assert.equal(res.status,200,JSON.stringify([args[0],out]))
  return out
 }
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 const user=crypto.randomUUID(),oid=crypto.randomUUID(),target=crypto.randomUUID()
 const at=Math.floor(Date.now()/1000)
 const dashboard=page=>call({action:'dashboard',page})
 const write=(action,target,extra={})=>({action,target,...extra,id:crypto.randomUUID(),confirm:true,note:'testing'})
 assert.equal((await post({action:'dashboard'},'admin','')).status,401)
 assert.equal((await post({action:'dashboard'},'admin',cookie,'https://example.org')).status,403)
 await q("INSERT INTO users(id,email,created_at,updated_at,verified_at) VALUES(?,'other@example.invalid',?,?,?)",user,at,at,at).run()
 await q("INSERT INTO identities VALUES('google','other',?,?)",user,at).run()
 await q('UPDATE sessions SET user_id=?',user).run()
 assert.equal((await post({action:'dashboard'})).status,403)
 await q('UPDATE sessions SET user_id=?',admin).run()
 for(const page of ['home','users','feedback','orders','subs','credits','refunds','stats','ocr','logs','settings']){
  const data=await dashboard(page)
  assert.equal(data.days.length,60)
  assert.equal(data.days.at(-1).regs,2)
 }
 const credit=write('credit',user,{balance:0,delta:9})
 await call(credit)
 assert.equal((await post(credit)).status,409)
 await call(write('credit',user,{balance:9,delta:-4}))
 assert.equal((await call({action:'detail',kind:'user',target:user})).user.balance,5)
 assert.equal((await post(write('flag',admin,{state:'blocked'}))).status,400)
 await call(write('flag',user,{state:'risk'}))
 await call(write('setting','threshold',{value:90}))
 const v={allow:true,visitor:crypto.randomUUID(),action:'view'}
 for(const action of ['view','scan','scan'])await call({...v,action},'visit')
 assert.equal((await dashboard('stats')).days.at(-1).scan,1)
 await call({action:'write',account:admin,body:'Editor'},'feedback')
 const row=(await dashboard('feedback')).rows[0]
 await call(write('feedback',row.id,{state:'closed'}))
 assert.equal((await call({action:'list'},'feedback')).rows[0].reply,'testing')
 const sku='pack_lite',payment='pi_fixture',amount=plans[sku].amount
 await q("INSERT INTO pte_customers VALUES(?,'cus_fixture',?)",user,at).run()
 await q("INSERT INTO pte_orders VALUES(?,?,?,'price','session',NULL,'paid',?,?,0)",oid,user,sku,at,at).run()
 await q("INSERT INTO pte_grants VALUES('session:0',?,'pack',?,?,?,10,0)",user,payment,at,at+10000).run()
 await q("INSERT INTO pte_requests VALUES(?,?,?,'refund',?,'received')",target,oid,at,at).run()
 assert.equal((await dashboard('refunds')).rows[0].issued,10)
 assert.equal((await call({action:'detail',kind:'order',target:oid})).payments.length,1)
 await call(write('review',target))
 const d=write('refund',target,{period:at,amount,order:oid})
 let n=0
 const pi={id:payment,customer:'wrong',metadata:{order:oid,site:project},amount_received:amount,currency:'usd',status:'succeeded',latest_charge:{id:'ch_test'}}
 const client={paymentIntents:{retrieve:async()=>pi},refunds:{create:async args=>{assert.equal(args.payment_intent,payment);n++;return {status:'succeeded',id:'re_test'}},list:async()=>({data:[{status:'succeeded',payment_intent:payment,currency:'usd',amount}]})},disputes:{list:async()=>({data:[]})}}
 const attempt=()=>paymentAction(db,d,client,q("INSERT INTO pte_ops_log VALUES(?,?,'refund',?,'test',?)",d.id,admin,target,at))
 assert.equal((await attempt()).status,409)
 assert.equal(n,0)
 pi.customer='cus_fixture'
 assert.equal((await attempt()).status,200)
 assert.equal((await attempt()).status,409)
 assert.equal(n,1)
 assert.equal((await dashboard('refunds')).rows[0].state,'refunded')
 assert.equal((await call({action:'detail',kind:'user',target:user})).user.balance,5)
 console.log('Local D1 admin, access, credits, reports, feedback and simulated Stripe refund passed.')
}
