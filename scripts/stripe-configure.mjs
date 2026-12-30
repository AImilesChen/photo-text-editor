import {plans,project,root} from './stripe-api.mjs'
import {events} from './stripe-events.mjs'
const metadata={site:project,catalog:'pte_v1'}
const belongs=x=>x.metadata?.site===project&&x.metadata.catalog==='pte_v1'
const opts=k=>({idempotencyKey:'pte-v1-'+k})
export async function configure(client,live){
 const prices={},products=new Map()
 for(const p of Object.values(plans)){
  const id='pte_net_v1_'+p.tier.toLowerCase()
  if(!products.has(id)){
   let product
   try{product=await client.products.retrieve(id)}catch(e){if(e.code!=='resource_missing')throw e}
   if(!product)product=await client.products.create({id,name:'Photo Text Editor · '+p.tier,metadata,url:root+'/pricing'},opts(id))
   if(!belongs(product)||!product.active||product.livemode!==live)throw Error('Unexpected product')
   products.set(id,product)
  }
  const lookup_key='pte_net_v1_'+p.sku
  let price=(await client.prices.list({lookup_keys:[lookup_key],limit:1})).data[0]
  if(!price)price=await client.prices.create({product:id,lookup_key,currency:'usd',unit_amount:p.amount,
   metadata:{...metadata,sku:p.sku},nickname:p.sku,...(p.interval?{recurring:{interval:p.interval}}:{})},opts(lookup_key))
  if(!belongs(price)||!price.active||price.livemode!==live||price.product!==id||price.unit_amount!==p.amount||
    price.currency!=='usd'||(price.recurring?.interval||'')!==p.interval)throw Error('Unexpected price')
  prices[p.sku]=price.id
 }
 let portal=(await client.billingPortal.configurations.list({limit:100})).data.find(belongs)
 if(!portal)portal=await client.billingPortal.configurations.create({
  metadata,default_return_url:root+'/pricing',
  business_profile:{headline:'Manage Photo Text Editor billing',privacy_policy_url:root+'/privacy-policy',terms_of_service_url:root+'/terms-of-service'},
  features:{customer_update:{enabled:false},invoice_history:{enabled:true},payment_method_update:{enabled:true},
   subscription_cancel:{enabled:true,mode:'at_period_end'},subscription_update:{enabled:false}}
 },opts('portal'))
 if(portal.livemode!==live||!portal.active||portal.features.subscription_update.enabled||
  portal.features.subscription_cancel.mode!=='at_period_end'||!portal.features.subscription_cancel.enabled)throw Error('Portal configuration mismatch')
 return {site:project,live,prices,portal:portal.id}
}
export async function createEndpoint(client,live){
 const url=root+'/api/billing/webhook'
 const existing=(await client.webhookEndpoints.list({limit:100})).data.find(e=>e.url===url)
 if(existing)throw Error('Existing endpoint. Use its stored signing secret.')
 const hook=await client.webhookEndpoints.create({url,description:'Photo Text Editor payments',enabled_events:events,
  api_version:'2026-11-18.endive',metadata},opts('hook-endive-nov'))
 if(hook.livemode!==live||!hook.secret)throw Error('Webhook configuration mismatch')
 return {signing:hook.secret,endpoint:hook.id}
}
