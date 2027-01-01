import {launch} from '../lab/fixtures.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:8798'
const folder='evidence/public/'+new URL(base).hostname+'/'
fs.mkdirSync(folder,{recursive:true})
const browser=await launch(),errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce'})
 p.setDefaultTimeout(24000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(base+'/')?r.continue():r.abort())
 const response=await p.goto(base+'/')
 assert.equal(response.status(),200)
 const source=await response.text()
 assert.doesNotMatch(source,/Offline design preview|noindex|quick-samples|data-art="/)
 assert.equal(await p.locator('#editor.empty #detector:visible').count(),0)
 assert.equal(await p.locator('#begin').count(),0)
 assert.equal(await p.locator('h1').count(),1)
 assert.equal(await p.innerText('#editor > .caption h1'),'Photo Text Editor')
 assert.equal(await p.innerText('#editor > .caption p'),'Change the text in a photo and keep the original style.')
 assert.equal(await p.locator('#editor .rail #try').count(),1)
 assert.equal(await p.locator('#editor .demo-bar button').count(),4)
 assert.equal(await p.locator('#editor .strip,#editor #trial-note,#editor .tool-links').count(),0)
 assert.equal(await p.locator('#pv-uses .tool-links a').count(),3)
 assert.equal(await p.locator('#pv-end #trial-note').count(),1)
 const count=await p.evaluate(async()=>{
  await document.fonts.ready
  await Promise.all([...document.querySelectorAll('#pv img')].map(i=>{i.loading='eager';return i.decode()}))
  return [...document.querySelectorAll('#pv p')].map(e=>e.textContent).join(' ').match(/[A-Za-z]+(?:['’\-][a-zA-Z]+)*/g).length
 })
 assert.ok(count>=1900,count+' words')
 const questions=await p.locator('#faq summary').allTextContents()
 assert.equal(questions.length,16)
 assert.equal(new Set(questions).size,questions.length)
 const copy=await p.evaluate(()=>{
  const text=root=>{
   const nodes=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),parts=[]
   while(nodes.nextNode())parts.push(nodes.currentNode.nodeValue)
   return parts.join(' ')
  }
  const body=text(document.body)
  const words=body.match(/[A-Za-z]+(?:['’\-][a-zA-Z]+)*/g).length
  const mentions=body.match(/\bphoto\s+text\s+editor\b/gi)?.length||0
  const sections=['examples','features','how-it-works','pv-uses','pv-advice','faq']
  return {words,mentions,density:(100*mentions/words).toFixed(2)+'%',
   missing:sections.filter(id=>!text(document.getElementById(id)).includes('Photo Text Editor'))}
 })
 assert.deepEqual(copy.missing,[])
 console.log('Homepage copy including collapsed sections',copy)
 assert.equal(await p.locator('#pv input[type=range]').count(),11)
 assert.equal(await p.locator('[data-case]').count(),6)
 assert.equal(await p.locator('#pv img').count(),25)
 console.log('Editor template, word count, sliders and FAQ verified',count)
 for(const width of [1366,390,320,768,1024]){
  await p.setViewportSize({width,height:850})
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  assert.ok(await p.evaluate(()=>{
    const box=sel=>document.querySelector(sel).getBoundingClientRect()
    const title=box('#editor > .caption h1'),subtitle=box('#editor > .caption p')
    const gap=box('#editor .workspace').top-subtitle.bottom
    return title.height>30 && subtitle.height>0 && title.top<=box('header').bottom+60 &&
      title.bottom<=subtitle.top && gap>=0 && gap<=30 &&
      getComputedStyle(document.querySelector('h1')).textAlign==='center' &&
      box('#editor .zone').width>=box('#editor .workspace').width*.82 &&
      box('#editor .zone .btn').bottom<=innerHeight &&
      !box('.rail strong').width && box('.rail').top>=box('#editor .zone').bottom-1 &&
      !box('#edit').width && !box('.rail .tools').width && box('#try').width>0
  }),'Single upload surface at '+width)
  if(width===1366||width===390)await p.screenshot({path:folder+'front-'+width+'.png'})
  if(width===1366){
   for(const sel of ['.rail','#try','.zone.upload','#login-open'])assert.ok(await p.locator(sel).first().isVisible(),sel)
   await p.locator('#examples').screenshot({path:folder+'examples.png'})
  }
  if(width===1366||width===390){
   for(const d of await p.locator('#pv input[type=range]').all()){
    await d.scrollIntoViewIfNeeded()
    const b=await d.boundingBox()
    const move=x=>p.mouse.move(b.x+b.width*x,b.y+b.height*.5)
    await move(.5);await p.mouse.down();await move(.16)
    assert.ok(Math.abs(16-Number(await d.inputValue()))<=1)
    await move(.85);await p.mouse.up()
    assert.ok(Math.abs(85-Number(await d.inputValue()))<=1)
   }
  }
 }
 const urls=new Set(await p.locator('.pv-pair img').evaluateAll(el=>el.map(n=>n.src)))
 for(const tab of await p.locator('[data-case]').all()){
  await tab.click()
  for(const id of ['#pv-old','#pv-new'])urls.add(await p.locator(id).evaluate(async n=>{await n.decode();return n.src}))
  await p.click('#pv-a');assert.equal(await p.inputValue('#pv-drag'),'100')
  await p.click('#pv-b');assert.equal(await p.inputValue('#pv-drag'),'0')
  await p.click('.pv-both')
  await p.click('#pv-zoom');assert.equal(await p.getAttribute('#pv-zoom','aria-pressed'),'true')
  await p.click('#pv-zoom')
 }
 assert.equal(urls.size,32)
 await p.click('[data-case="4"]')
 const sample=p.waitForResponse(base+'/assets/home/button-before.webp')
 await p.click('.pv-load')
 assert.equal((await sample).status(),200)
 await p.waitForSelector('#viewport:visible')
 for(const area of ['#editor > .caption h1','#pv','#faq','#site-foot'])assert.ok(await p.isVisible(area),area)
 await p.waitForFunction(()=>document.querySelector('#cancel').hidden)
 assert.equal(await p.locator('#image').evaluate(e=>e.width),1800)
 await p.click('#clear')
 await p.waitForSelector('#editor.empty > .caption p:visible')
 assert.deepEqual(errors,[])
 console.log('16 distinct comparisons, drag at 2 sizes, zoom, 5 layouts and sample load OK')
}finally{await browser.close()}
