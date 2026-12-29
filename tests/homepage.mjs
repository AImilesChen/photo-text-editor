import {launch} from '../lab/fixtures.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:8798'
const folder='evidence/public/'+new URL(base).hostname+'/'
fs.mkdirSync(folder,{recursive:true})
const browser=await launch()
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:850}})
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(base+'/')?r.continue():r.abort())
 const measure=async()=>p.evaluate(()=>{
  const root=document.querySelector('main').cloneNode(true)
  root.querySelectorAll('#editor,svg,button,script,style,select,textarea,input').forEach(n=>n.remove())
  return root.textContent.match(/[A-Za-z]+(?:[’'-][A-Za-z]+)*/g)?.length
 })
 if(fs.existsSync('.cache/home-previous.html')){
  await p.setContent(fs.readFileSync('.cache/home-previous.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,''))
  console.log('Previous',await measure())
 }
 await p.goto(base+'/')
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.real-photo img')].map(i=>{i.loading='eager';return i.decode()}))})
 console.log('Current',await measure(),'FAQ',await p.locator('#faq details').count())
 assert.equal(await p.locator('[data-photo]').count(),7)
 for(const width of [1366,390,320,768,1024]){
  await p.setViewportSize({width,height:850})
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  if(width===1366||width===390)await p.screenshot({path:folder+'front-'+width+'.png'})
  if(width===1366)await p.locator('#examples').screenshot({path:folder+'examples.png'})
 }
 for(const figure of await p.locator('[data-photo]').all()){
  const slider=figure.locator('input')
  for(const n of [100,0,50]){
   await figure.locator('[data-pos="'+n+'"]').click()
   assert.equal(await slider.inputValue(),String(n))
  }
 }
 await p.locator('[data-sample][data-scene="4"]').click()
 await p.waitForSelector('#viewport:visible')
 assert.deepEqual(errors,[])
 console.log('Comparison controls, example launch and responsive layout verified')
}finally{await browser.close()}
