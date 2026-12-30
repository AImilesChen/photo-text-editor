import {operations} from './operations.mjs'
import {ensure} from './stripe-ledger.mjs'
import {billing} from './stripe-api.mjs'
import {vision} from './vision.mjs'
import {account,sessionOwner} from './google-auth.mjs'
import manifest from '../.release/hashes.json' with {type:'json'}
const paths=new Set(Object.keys(manifest).filter(name=>!name.startsWith('_')).map(name=>'/'+name))
for(const file of paths)if(file.endsWith('.html'))paths.add(file==='/index.html'?'/':file.slice(0,-5))
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.hostname==='www.phototexteditor.net'||(url.hostname==='phototexteditor.net'&&url.protocol==='http:')){
   url.hostname='phototexteditor.net';url.protocol='https:';url.port=''
   return Response.redirect(url.toString(),301)
  }
  if(['/api/admin','/api/feedback','/api/visit'].includes(url.pathname))return operations(request,env,sessionOwner)
  if(url.pathname.startsWith('/api/billing/'))return billing(request,env,sessionOwner)
  if(url.pathname==='/api/vision')return vision(request,env,sessionOwner)
  if(url.pathname.startsWith('/api/account/'))return account(request,env)
  if(!['HEAD','GET'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}})
  const clean=url.pathname.replace(/\/index\.html$/,'/').replace(/\.html$/,'').replace(/\/$/,'')||'/'
  if(clean!==url.pathname&&paths.has(clean)&&(clean==='/'||paths.has(clean+'.html'))){
   url.pathname=clean
   return Response.redirect(url.toString(),301)
  }
  if(!paths.has(url.pathname)&&!paths.has(url.pathname.replace(/\/$/,'')))return new Response('Page not found',{status:404,headers:{'X-Robots-Tag':'noindex'}})
  if(clean==='/admin'&&env.PTE_OPERATOR_SHA256){
   try{await ensure(env.DB)}catch{return new Response('Service unavailable',{status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})}
  }
  const result=await env.ASSETS.fetch(request)
  if(result.headers.get('Content-Type')?.includes('text/html')){
   const page=new Response(result.body,result)
   const privatePage=['/account','/history','/admin'].includes(clean)
   page.headers.set('Cache-Control',privatePage?'private, no-store, no-transform':'public, no-transform, max-age=0, must-revalidate')
   if(privatePage||url.hostname!=='phototexteditor.net')page.headers.set('X-Robots-Tag','noindex')
   return page
  }
  if(url.hostname==='phototexteditor.net')return result
  const response=new Response(result.body,result)
  response.headers.set('X-Robots-Tag','noindex')
  return response
 }
}
