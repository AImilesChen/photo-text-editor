import {launch} from '../lab/fixtures.mjs'
import {account} from '../scripts/google-auth.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

// Everything is intercepted in a fresh browser context. No real identity or network.
const site='https://phototexteditor.net',browser=await launch()
const dialog=fs.readFileSync('src/google.html','utf8')
const fixture=`<!doctype html><button id="login-open">Sign in</button><textarea id="draft"></textarea>${dialog}<script type="module" src="/assets/google.mjs"></script>`
const env={DB:{prepare(){return {bind(){return {first:async()=>null}}}},batch:async()=>[{meta:{changes:1}}]},GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture'}
async function exercise(width,cancelled){
 const ctx=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block'})
 const page=await ctx.newPage()
 page.setDefaultTimeout(5000)
 const paths=[],errors=[]
 let signedIn=false,reads=0
 ctx.on('page',p=>p.on('pageerror',()=>errors.push('script error')))
 await ctx.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname
  paths.push(path)
  if(url.origin!==site)return route.abort()
  if(path==='/')return route.fulfill({contentType:'text/html',body:fixture})
  if(path==='/assets/google.mjs')return route.fulfill({contentType:'text/javascript',path:'src/google.mjs'})
  if(path==='/api/account/session'){
   reads++
   return route.fulfill({json:{user:signedIn?{email:'fixture@example.invalid'}:null}})
  }
  if(path==='/api/account/google/start'){
   // Interception runs before the network stack adds Fetch Metadata headers.
   const start=await account(new Request(url,{headers:{'sec-fetch-site':'same-origin'}}),env)
   if(start.status!==303){errors.push('start rejected');return route.abort()}
   const state=new URL(start.headers.get('location')).searchParams.get('state')
   const completion=new URL('/api/account/google/callback',site)
   completion.searchParams.set('state',state)
   completion.searchParams.set(cancelled?'error':'code',cancelled?'access_denied':'synthetic')
   const response=await account(new Request(completion,{headers:{cookie:start.headers.get('set-cookie').split(';')[0]}}),env,async()=>({subject:'fixture',email:'fixture@example.invalid'}))
   signedIn=response.headers.getSetCookie().some(c=>c.startsWith('__Host-pte_session='))
   const headers=Object.fromEntries(response.headers)
   delete headers['set-cookie']
   return route.fulfill({status:response.status,headers,body:await response.text()})
  }
  return route.fulfill({status:204})
 })
 try{
  await page.goto(site)
  await page.fill('#draft','Unsaved text')
  await page.click('#login-open')
  const opened=ctx.waitForEvent('page',{timeout:5000})
  await page.click('#google-link')
  const popup=await opened
  if(!popup.isClosed())await popup.waitForEvent('close',{timeout:5000})
  if(cancelled)await page.locator('#login-message').filter({hasText:'cancelled'}).waitFor()
  else await page.locator('#login-open').filter({hasText:'Account'}).waitFor()
  await page.bringToFront()
  await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,350)))
  assert.equal(await page.inputValue('#draft'),'Unsaved text')
  assert.equal(await page.locator('#login-box').isVisible(),cancelled)
  assert.equal(paths.filter(p=>p==='/').length,1)
  assert.equal(paths.filter(p=>p.includes('/result')||p.includes('auth-result')).length,0)
  assert.equal(reads,cancelled?1:2)
  assert.deepEqual(errors,[])
  console.log({width,cancelled,additionalSessionReads:reads-1,draftPreserved:true,popupClosed:true})
 }finally{await ctx.close()}
}
try{
 for(const width of [1366,390])for(const cancel of [false,true])await exercise(width,cancel)
}finally{await browser.close()}
