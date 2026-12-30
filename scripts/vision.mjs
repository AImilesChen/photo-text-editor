import {createVisionOCR} from './google-vision-ocr.mjs'

const origin='https://phototexteditor.net'
const endpoint='https://vision.googleapis.com/v1/images:annotate'
const reply=(status,code)=>Response.json(typeof code==='string'?{error:code}:code,
 {status,headers:{'cache-control':'private, no-store','x-robots-tag':'noindex','x-content-type-options':'nosniff'}})
const configured=env=>env.VISION_ENABLED==='true'&&!!env.DB&&!!env.GOOGLE_VISION_API_KEY?.trim()

// A new month needs its own verified allowance. Leave a margin across the
// UTC / US Pacific month boundary, including requests in flight.
function period(now){
 const utc=new Date(now).toISOString().slice(0,7)
 return [now-9*3600000,now+600000].every(t=>new Date(t).toISOString().startsWith(utc))?utc:null
}
const allowance="SELECT month FROM vision_grants WHERE month=? AND (SELECT count(*) FROM vision_requests WHERE month=vision_grants.month)<min(allowance,1000)"
async function paused(env){
 return env.PTE_OPERATOR_SHA256&&await env.DB.prepare("SELECT 1 FROM pte_controls WHERE name='cloud' AND value=0").first()
}
export async function visionAvailable(env){
 if(!configured(env))return false
 try{
  const month=period(Date.now())
  return !!month&&!await paused(env)&&!!await env.DB.prepare(allowance).bind(month).first()
 }catch{return false}
}

// One write decides global capacity, identity, short-term limits and replay.
// There is no provider retry, refund or image cache, even on ambiguous failure.
const reserve='INSERT INTO vision_requests(request_id,created_at,user_id,month) SELECT ?,?,?,month FROM ('+allowance+` )
 WHERE NOT EXISTS (SELECT 1 FROM vision_requests WHERE user_id=? AND created_at>?)
 AND (SELECT count(*) FROM vision_requests WHERE user_id=? AND created_at>?)<10
 ON CONFLICT(request_id) DO NOTHING`

function jpegSize(bytes){
 if(bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return
 const short=i=>bytes[i]*256+bytes[i+1]
 for(let i=2;i+9<bytes.length;){
  if(bytes[i]!==255)return
  const tag=bytes[i+1],length=short(i+2)
  if(length<2||i+length+2>bytes.length||tag===218)return
  if(tag===192||tag===194){
   const height=short(i+5),width=short(i+7)
   if(length>=11&&width&&height&&Math.max(width,height)<=2048)return {width,height}
   return
  }
  i+=2+length
 }
}
function encode(bytes){
 let raw=''
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(raw)
}
export async function vision(request,env,authenticate){
 if(request.method!=='POST')return reply(405,'method')
 if(!configured(env))return reply(503,'disabled')
 const h=request.headers
 if(new URL(request.url).origin!==origin||h.get('Origin')!==origin||
   h.get('Sec-Fetch-Site')!=='same-origin'||h.get('X-PTE-Consent')!=='google-vision-v1')return reply(403,'consent_required')
 const id=h.get('X-PTE-Request')
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id||''))return reply(400,'request_id')
 if(h.get('Content-Type')!=='image/jpeg'||h.has('Content-Encoding'))return reply(415,'image_type')
 const length=Number(h.get('Content-Length'))
 if(!Number.isInteger(length)||length<1||length>4194304)return reply(413,'image_size')
 try{
  const owner=await authenticate(request,env)
  if(!owner)return reply(401,'sign_in')
  if(await paused(env))return reply(503,'disabled')
  const bytes=new Uint8Array(await request.arrayBuffer())
  const size=jpegSize(bytes)
  if(!size||bytes.length!==length)return reply(400,'invalid_image')
  const content=encode(bytes)
  const now=Date.now(),month=period(now)
  if(!month)return reply(429,'limit')
  const stored=await env.DB.prepare(reserve).bind(id,now,owner,month,owner,now-10000,owner,now-86400000).run()
  if(!stored.success||stored.meta?.changes!==1)return reply(429,'limit')
  if(period(Date.now())!==month||request.signal.aborted)return reply(409,'stopped')
  const scan=createVisionOCR({enabled:true,annotate:async body=>{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',
    'X-Goog-Api-Key':env.GOOGLE_VISION_API_KEY},body:JSON.stringify(body),
    signal:AbortSignal.timeout(15000),redirect:'manual'})
   if(!response.ok)throw Error('OCR unavailable')
   return response.json()
  }})
  let ok=0
  try{
   const words=await scan({...size,content,consent:true})
   ok=1
   return reply(200,{...size,words})
  }finally{
   if(env.PTE_OPERATOR_SHA256)await env.DB.prepare('INSERT OR IGNORE INTO pte_vision_results VALUES(?,?,?)').bind(id,ok,Date.now()-now).run().catch(()=>{})
  }
 }catch{return reply(503,'unavailable')}
}
