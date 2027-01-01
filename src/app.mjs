import {downloadAccess,stamp} from './billing-client.mjs'
import {scanWithGoogle} from './cloud-ocr.mjs'
import {needsPhoto,combineScans,joinFragments,missedLines,refineRow,separateRows} from './auto-ocr.mjs'
import {layouts,bundle,saveFile,rasterKey,alternateInk,resultName as versionName} from './results.mjs'
import {changed,repairKey,overlapping,resizeBox,checkArea,reviewRepair} from './edit-state.mjs'
import {clamp,validSize,rectangle,sample,lines,maskFor,lightInk} from './engine.mjs'
import {suggest,detected,direction,layout,typeset} from './typography.mjs'
import {prepareFonts} from './font-match.mjs'
import {rankReadings,readingPasses} from './read-line.mjs'
import {quickLines,signCandidates,signStrip} from './quick-lines.mjs'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const id=k=>document.getElementById(k)
const action=(key,fn)=>{id(key).onclick=fn}
const on=(s,fn)=>all(s).forEach(el=>el.onclick=()=>fn(el))
const dialog=$('dialog')
function say(title,message){
 id('dialogtitle').textContent=title
 id('dialogbody').replaceChildren()
 const p=document.createElement('p');p.textContent=message;id('dialogbody').append(p)
 if(!dialog.open)dialog.showModal()
}
$('.close').onclick=()=>dialog.close()
if(!document.getElementById('site-head')){
 $('.hamb').onclick=e=>e.currentTarget.setAttribute('aria-expanded',id('nav').classList.toggle('open'))
 on('nav a',()=>{id('nav').classList.remove('open');$('.hamb').setAttribute('aria-expanded',false)})
}
on('[data-info]',n=>say(...({
 privacy:['Local processing','The browser displays your image. Text detection runs in your browser or on the local server on this computer. Optional LaMa repair runs on the same computer. The app keeps images in memory only. Clear the image or close the tab to discard the draft. No third-party requests or analytics.'],
 usage:['Use your own images','Edit only images you have permission to use. Remove sensitive details. Do not alter identity documents, financial records, medical certificates or proof of payment.'],
 refund:['No live orders','Checkout is disabled in this development build. No subscription or payment is created.']
})[n.dataset.info]))
on('[data-tab]',n=>{
 all('[data-tab]').forEach(b=>{b.classList.toggle('chosen',n===b);b.setAttribute('aria-pressed',n===b)})
 all('[data-tier]').forEach(b=>b.hidden=b.dataset.tier!==n.dataset.tab)
})
const pair=$('.pair input')
if(pair){
 const slide=v=>{pair.value=v;$('.pair').style.setProperty('--pos',v+'%');all('.example [data-show]').forEach(n=>n.classList.toggle('chosen',Number(n.dataset.show)===(v===0?1:v===100?0:-1)))}
 slide(50);pair.oninput=()=>slide(+pair.value)
 on('.example [data-show]',n=>slide(+n.dataset.show?0:100))
}
// Keep the comparison UI out of the exported pixels.
function reveal(parent,move){
 const el=document.createElement('div')
 el.className='photo-reveal'
 el.innerHTML='<span>Before</span><span>After</span><i aria-hidden="true"></i><input type="range" min="0" max="100" aria-label="Reveal original image from the left">'
 parent.append(el)
 const slider=el.querySelector('input')
 slider.oninput=()=>move(+slider.value)
 return (n,hide=false)=>{
  el.hidden=hide
  slider.value=n
  slider.setAttribute('aria-valuetext',n+'% original, '+(100-n)+'% edited')
  el.style.setProperty('--split',n+'%')
  el.querySelectorAll('span').forEach((s,i)=>s.hidden=i?n>83:n<17)
 }
}
const example=id('compare-art')
if(example&&example.tagName==='IMG'&&id('try')){
 const frame=document.createElement('div')
 frame.className='sample-frame'
 example.replaceWith(frame);frame.append(example)
 const before=new Image()
 before.alt='';before.src=id('try').dataset.sampleSrc||'/assets/input-'+id('try').dataset.scene+'.png'
 frame.append(before)
 const display=n=>{
  before.style.clipPath='inset(0 '+(100-n)+'% 0 0)'
  set(n)
  all('[data-view]').forEach(b=>{
   const active=n===(+b.dataset.view?0:100)
   b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))
  })
 }
 const set=reveal(frame,display)
 on('[data-view]',b=>display(+b.dataset.view?0:100))
 display(50)
}
if(id('editor')) init()
function init(){
const editor=id('editor'),canvas=id('image'),overlay=id('overlay'),ctx=canvas.getContext('2d',{willReadFrequently:true}),pen=overlay.getContext('2d')
let original,output,background,resize,items=[],active=-1,zoom=1,mode='select',history=[],future=[],busy=null,drag=null,epoch=0,backend=id('detector').value,job=0,scanning=false
const capabilities=fetch('/api/local').then(r=>r.json()).catch(()=>({}))
capabilities.then(info=>{id('deep').hidden=!info.lama})
const message=text=>{
 id('message').textContent=text
 id('message').classList.toggle('added',text.startsWith('Change added'))
}
const notice=text=>id('notice').textContent=text
const current=()=>items[active]
const tool=editor.dataset.tool,removing=tool==='remove'
const selectPrompt=editor.dataset.prompt||'Select a line to edit.'
const selectionPrompt=removing?'Tap again to deselect, or select more text.':tool==='price'?'Enter the new price, including currency.':tool==='font'?'Compare the font samples below.':tool?id('replace').placeholder+'.':'Enter the new wording.'
const colorLabels=Array.from(id('color').closest('.row').querySelectorAll('label'))
const quick=document.createElement('div')
quick.className='row tool-quick'
if(editor.dataset.quick){
 // Move the real controls so preview, undo, and export always read the same values.
 for(const key of editor.dataset.quick.split(' '))quick.append(id(key).closest('label'))
 $('.edit-actions').before(quick)
}
if(tool==='font'){
 $('.edit-fields').before(id('variants'))
 quick.append(id('rematch'))
}
const repeat=document.createElement('input')
repeat.type='checkbox'
const sameLines=b=>items.filter(it=>it!==b&&!it.queued&&!changed(it)&&b.text.trim()&&it.text.trim()===b.text.trim())
if(tool==='replace'){
 const label=document.createElement('label')
 label.className='tool-repeat'
 label.append(repeat,document.createElement('span'))
 $('.edit-fields').after(label)
}
if(removing){
 $('.edit-fields').hidden=id('erase-text').hidden=id('language').hidden=true
 id('remove').closest('.row').hidden=true
 id('deselect').textContent='Deselect area'
 id('controls').querySelector('.panelhead').append(id('clear-changes'),id('generate'))
}
const revisions=[]
const manual=$('[data-action=manual]')
const rail=$('.rail')
$('.change').setAttribute('aria-label','Change image')
id('zoom').title='Fit image'
const recent=document.createElement('button')
recent.id='recent';recent.className='recent-button'
recent.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-5v6l4 2"/></svg> <span>Drafts</span>'
recent.setAttribute('aria-label','Drafts for this image')
rail.append(recent)
rail.prepend(id('again'))
const editScan=id('edit-scan')
function showScan(open){
 id('scan-options').hidden=!open
 editScan.setAttribute('aria-expanded',String(open))
}
action('edit-scan',()=>{
 showScan(id('scan-options').hidden)
 if(!id('scan-options').hidden)id('scan-options').scrollIntoView({block:'nearest'})
})
function settings(open){
 id('advanced').hidden=!open
 id('settings').setAttribute('aria-expanded',String(open))
 if(!open||removing)id('mask').open=open
}
action('settings',()=>settings(id('advanced').hidden))
function describe(b){
 return (b.text.trim()||'Manual selection')+' → '+(b.erase?'Erase':b.value)
}
// Only changes explicitly added by the user belong to the generation queue.
const submitted=()=>items.map(b=>b.queued||{...b,value:'',erase:false})
function queueSnapshot(b){
 const {queued,...draft}=b
 b.queued=structuredClone(draft)
}
function toggleRemoval(index,save=true){
 if(save)record()
 const b=items[index]
 if(b.queued){
  clearChange(b)
  if(active<0)active=items.findLastIndex(it=>it.queued)
 }else{
  active=index
  b.erase=true
  b.value=''
  queueSnapshot(b)
 }
 setMode('select');showScan(false);sync()
 message(items.some(it=>it.queued)?selectionPrompt:selectPrompt)
}
function renderChanges(){
 const pending=items.filter(b=>b.queued)
 id('controls').hidden=editor.className!=='editing'||scanning||(!removing&&!current()&&!pending.length)
 id('edit').hidden=editor.className==='editing'&&id('controls').hidden
 if(removing){
  id('change-list').hidden=true
  id('generate').disabled=!pending.length
  id('generate').textContent='Remove Text'+(pending.length?' ('+pending.length+')':'')
  id('clear-changes').hidden=!pending.length
  $('.scan-tips strong').textContent=pending.length?pending.length+(pending.length===1?' area selected':' areas selected'):'Remove text'
  $('.scan-tips p').textContent=pending.length?'Select more text or tap a marked area to deselect it.':'Select a highlighted line or use Manual select to draw a box.'
  return
 }
 id('change-list').hidden=!pending.length||!!current()
 id('add').disabled=!current()||!changed(current())
 id('add').textContent=current()?.queued?'Update':'Add ＋'
 $('#change-list strong').textContent='Pending changes ('+pending.length+')'
 id('change-rows').replaceChildren(...pending.map(b=>{
  const row=document.createElement('div')
  const edit=document.createElement('button'),remove=document.createElement('button')
  const source=document.createElement('s'),target=document.createElement('span')
  source.textContent=b.queued.text||'Manual selection'
  target.textContent='→ '+(b.queued.erase?'Erase':b.queued.value)
  edit.append(source,target);edit.title=describe(b.queued)
  edit.onclick=()=>{active=items.indexOf(b);setMode('select');sync();editSelected()}
  remove.textContent='×';remove.setAttribute('aria-label','Remove change for '+(b.queued.text||'selection'))
  remove.onclick=()=>{record();clearChange(b);sync()}
  row.append(edit,remove);return row
 }))
 id('generate').disabled=!pending.length
 id('generate').textContent=pending.length>1?'Generate image · '+pending.length+' changes':'Generate image'
}
function clearChange(b){
 delete b.queued;b.value='';b.erase=false
 if(b===current())active=-1
}
action('clear-changes',()=>{
 record()
 for(const b of items)if(b.queued)clearChange(b)
 sync()
 if(removing)message(selectPrompt)
})
// Keep a small history of editable drafts for this image only. Never store pixels.
recent.onclick=()=>{
 say('Image drafts','Generated edits for this image. Restore a draft to edit it again. Changing or clearing the image removes these drafts.')
 const body=id('dialogbody')
 if(!revisions.length){body.querySelector('p').textContent='No results yet. Generate an edit to save a draft here.';return}
 for(const draft of revisions){
  const el=document.createElement('button')
  el.className='review-area'
  el.textContent=draft.items.filter(b=>b.queued).map(b=>b.queued).map(describe).join(' · ')
  el.onclick=()=>{
   dialog.close()
   if(output)id('again').click()
   record();({items,active,otherLines}=structuredClone(draft))
   setMode('select');sync();editSelected()
  }
  body.append(el)
 }
}

const cloudReady=()=>document.documentElement.dataset.cloudScan==='true'
let localOnly=false,pickerCloud=false
try{localOnly=sessionStorage.getItem('pte-local-only')==='1'}catch{}
const cloudAllowed=()=>cloudReady()&&!localOnly
let scanConsent=null
function chooseScanPrivacy(){
 const owner=window.pteUser?.id
 if(!owner||!cloudReady())return Promise.resolve(false)
 if(scanConsent===owner)return Promise.resolve(true)
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog')
  dialog.className='scan-choice'
  dialog.setAttribute('aria-labelledby','scan-choice-title')
  dialog.innerHTML='<h2 id="scan-choice-title">Where should we read the text?</h2>'+
   '<p>Cloud scanning sends a JPEG of the whole image, including any personal details, through Cloudflare to Google Cloud Vision. Processing may happen outside your country. Use local scanning for sensitive images.</p>'+
   '<p>This choice applies to new uploads on this page. You can change it before the next upload. <a href="/privacy-policy#images" target="_blank" rel="noopener">Image privacy</a></p>'+
   '<button type="button" class="btn primary">Allow cloud scanning</button><button type="button" class="btn outlinebtn" autofocus>Keep images local</button>'
  const [cloud,local]=dialog.querySelectorAll('button')
  cloud.onclick=()=>dialog.close('cloud')
  local.onclick=()=>dialog.close('local')
  dialog.onclose=()=>{
   const allowed=dialog.returnValue==='cloud'&&owner===window.pteUser?.id&&cloudReady()
   scanConsent=allowed?owner:null
   localOnly=!allowed
   try{sessionStorage.setItem('pte-local-only',allowed?'0':'1')}catch{}
   dialog.remove()
   updateScanNotice()
   resolve(allowed)
  }
  document.body.append(dialog)
  dialog.showModal()
 })
}
const notices=[]
function addScanNotice(after){
 const bar=document.createElement('div'),text=document.createElement('span'),toggle=document.createElement('button')
 bar.className='scan-notice';toggle.type='button'
 bar.id='scan-notice-'+notices.length
 bar.append(text,toggle);after.after(bar)
 notices.push({bar,text,toggle})
 toggle.onclick=async()=>{
  if(localOnly)return chooseScanPrivacy()
  localOnly=true
  scanConsent=null
  try{sessionStorage.setItem('pte-local-only','1')}catch{}
  updateScanNotice()
 }
 return bar
}
const scanNote=addScanNotice(rail)
for(const button of all('.upload')){
 const bar=editor.contains(button)?scanNote:addScanNotice(button)
 button.setAttribute('aria-describedby',bar.id)
}
function updateScanNotice(){
 for(const {bar,text,toggle} of notices){
  bar.hidden=!cloudReady()
  text.textContent=localOnly?'Images stay on this device.':
   scanConsent&&scanConsent===window.pteUser?.id?'Uploads go to Google Cloud Vision for text recognition.':'Cloud scanning asks first.'
  toggle.textContent=localOnly?'Use cloud scanning':'Keep images local'
  toggle.disabled=!!busy
 }
}
window.addEventListener('pte-scan-availability',updateScanNotice)
window.addEventListener('pte-session',()=>{
 if(scanConsent!==window.pteUser?.id)scanConsent=null
 updateScanNotice()
})
updateScanNotice()
function disclosed(bar){
 const rect=bar?.getBoundingClientRect()
 return cloudAllowed()&&!!rect?.height&&rect.top>=0&&rect.bottom<=innerHeight
}

async function deviceReader(lang,seq){
 if(!window.Tesseract)await new Promise((ok,fail)=>{const tag=document.createElement('script');tag.src='/ocr/tesseract.min.js';tag.onload=ok;tag.onerror=fail;document.head.append(tag)})
 if(job!==seq)return
 return Tesseract.createWorker(lang,1,{workerPath:location.origin+'/ocr/worker.min.js',workerBlobURL:false,langPath:location.origin+'/ocr',corePath:location.origin+'/ocr',cacheMethod:'none'})
}

// A nonempty response can be incomplete. Verify only uncovered bands, never
// resend the image, and leave usable detections intact on failure or timeout.
async function fillMissed(boxes,seq,existing){
 const candidates=missedLines(original,boxes)
 if(!candidates.length)return []
 const extra=[]
 // Preserve a strong location even if the local reader is unavailable,
 // times out or cannot transcribe a connected script.
 const located=()=>extra.concat(candidates.filter(c=>c.title&&!extra.some(b=>b.x===c.rect.x&&b.y===c.rect.y))
  .map(({rect})=>({...rect,text:'',conf:0,unread:true,supplement:true})))
 if(!existing&&navigator.connection?.saveData)return located()
 let worker=existing,timer,expired=false
 try{
  if(!worker){
   const limit=new Promise(resolve=>{
    const finish=()=>{expired=true;resolve()}
    timer=setTimeout(finish,12000)
    setBusy({quick:true,abort:finish})
   })
   const run=async()=>{
    worker=await deviceReader('eng',seq)
    if(expired||seq!==job){worker?.terminate();return}
    await read()
   }
   await Promise.race([limit,run()])
  }else await read()
 }catch{
  // The primary scan remains available even if local assets are offline.
 }finally{
  clearTimeout(timer)
  if(!existing)worker?.terminate()
 }
 return located()

 async function read(){
  const source=layer()
  await worker.setParameters({tessedit_pageseg_mode:'7',user_defined_dpi:'300'})
  for(const {rect,cx,cy,width,height,light,independent} of candidates){
   const reads=[]
   const scale=Math.min(height<36?2:1,1100/(width+height*.44),200/height)
   for(const margin of [.18,.12,.22]){
    if(expired||seq!==job)return
    const strip=document.createElement('canvas')
    strip.width=Math.round((width+height*margin*2)*scale)
    strip.height=Math.round(height*(1+margin*2)*scale)
    const pen=strip.getContext('2d')
    pen.fillStyle='white';pen.fillRect(0,0,strip.width,strip.height)
    if(light)pen.filter='invert(1)'
    pen.translate(strip.width/2,strip.height/2)
    // Pad with white, not adjacent labels. Clip in the deskewed
    // frame before rotating the source so descenders survive.
    if(!independent){
     const dx=Math.ceil(width*scale/2)+1,dy=Math.ceil(height*scale/2)+1
     pen.beginPath();pen.rect(-dx,-dy,2*dx,2*dy);pen.clip()
    }
    pen.scale(scale,scale);pen.rotate(-rect.angle*Math.PI/180)
    pen.drawImage(source,-cx,-cy)
    const {data}=await worker.recognize(strip)
    if(expired||seq!==job)return
    const text=data.text.trim().replace(/\s+/g,' ').replace(/(N[°º]\s*)O(?=\d+\b)/gi,(_,prefix)=>prefix+'0')
    if(!/^[\p{Script=Latin}\d][\p{Script=Latin}\d °º&.,/'%:-]{2,60}$/u.test(text))continue
    reads.push({text,confidence:data.confidence})
    if(data.confidence>=90||reads.length>=2&&reads[0].text===text)break
   }
   const [best]=rankReadings(reads,'eng')
   if(independent&&(!best||best.confidence<88&&(best.confidence<72||best.count<2)))continue
   if(best&&(best.confidence>=75||best.count>=2&&best.confidence>=40))
    extra.push({...rect,text:best.text,conf:best.confidence,supplement:true})
  }
 }
}

// Only new images supplied from the disclosed upload interface may leave
// this device. Samples, edits, language changes and rescans stay local.
async function initialScan(allowCloud){
 if(!allowCloud||!cloudAllowed())return scan()
 const seq=++job,controller=new AbortController()
 scanning=true
 controller.cloud=true
 setBusy(controller)
 message('Scanning text…')
 const timeout=setTimeout(()=>controller.abort(),22000)
 let next
 try{
  const {status,boxes}=await scanWithGoogle(layer(),controller.signal)
  if(seq!==job)return
  if([401,429,503].includes(status)){
   delete document.documentElement.dataset.cloudScan
   updateScanNotice()
  }
  if(boxes?.length){
   clearTimeout(timeout)
   const lines=joinFragments(boxes).map(b=>{
    if(b.joined||b.h<55||b.w<150)return b
    const angle=(b.angle||0)*Math.PI/180
    const height=b.h-Math.abs(Math.sin(angle))*b.w
    if(height<b.h*.46)return b
    const detector={cx:b.x+b.w/2,cy:b.y+b.h/2,w:b.w,h:height,angle,score:1}
    const refined=refineRow(original,{...b,detector})
    return refined.refined&&refined.w>=b.w*.75&&refined.h>=b.h*.65?refined:b
   })
   const extra=await fillMissed(lines,seq)
   if(seq===job)next=scannedItems([...lines,...extra])
  }
 }catch{
  // Do not replay an ambiguous request. The local scan uses no quota.
 }finally{
  clearTimeout(timeout)
  if(seq===job)setBusy(null)
 }
 if(seq!==job)return
 if(!next)return scan()
 items=next
 active=-1;setMode('select');sync();showScan(false)
 message(selectPrompt)
}
// Reuse the small bundled language readers only on high-evidence
// unresolved text regions. A low confidence result stays unlabelled.
async function verifyScript(candidates,seq){
 if(navigator.connection?.saveData)return
 const todo=candidates.filter(b=>b.reviewRegion&&b.localScript&&b.conf<50).slice(0,2)
 if(!todo.length)return
 const source=layer()
 for(const b of todo){
  if(seq!==job)return
  let worker
  try{
   worker=await deviceReader(b.localScript,seq)
   if(!worker||seq!==job)return
   setBusy(worker)
   const reads=[]
   for(const [strip,psm] of readingPasses(source,b,b.localScript).slice(0,2)){
    if(seq!==job)return
    await worker.setParameters({tessedit_pageseg_mode:psm,user_defined_dpi:'300'})
    const {data}=await worker.recognize(strip)
    reads.push({text:data.text,confidence:data.confidence})
   }
   const [best]=rankReadings(reads,b.localScript)
   const pattern=b.localScript==='ara'?/[ء-ي]{2}/:/[가-힣]{2}/
   if(best&&pattern.test(best.text.replace(/\s/g,''))&&(best.confidence>=86||best.count>1&&best.confidence>=65)){
    b.text=best.text;b.conf=Math.max(75,best.confidence);b.reviewRegion=false
   }
  }catch{}finally{worker?.terminate()}
 }
}
const photoScan=null
let otherLines=[]
const snapshot=()=>structuredClone({items,active,otherLines})
function record(){
 history.push(snapshot());if(history.length>20)history.shift();future=[]
 id('undo').disabled=false;id('redo').disabled=true
}
function revert(from,to){
 if(!from.length)return
 to.push(snapshot())
 ;({items,active,otherLines}=from.pop())
 setMode('select');sync()
}
action('undo',()=>revert(history,future));action('redo',()=>revert(future,history))
function phase(name){
 editor.className=name
 id('edit').hidden=false
 if(name==='empty')$('.tools').append(manual)
 else{
  $('.change').after(editScan)
  id('message').after(manual)
 }
 showScan(false)
 editScan.hidden=name!=='editing'
 if(name!=='finished'){setReveal(0,true);splitPixel=null}
 id('idle').hidden=name!=='empty'
 id('viewport').hidden=id('canvasbar').hidden=name==='empty'
 id('controls').hidden=name!=='editing'
 id('result').hidden=name!=='finished'
 id('detector').hidden=name!=='editing'
 id('retry').hidden=name!=='editing'||!!busy
 id('jump').textContent=name==='finished'?'Compare & download ↓':removing?'Remove text ↓':'Edit text ↓'
 all('.tools button').forEach(n=>n.disabled=name==='empty')
 id('name').textContent=name==='finished'?'Result':'Image'
}
function setBusy(task){
 if(!task)scanning=false
 busy=task;updateScanNotice();positionHandles()
 editor.toggleAttribute('data-scanning',scanning)
 const processing=!!task&&!scanning&&!current()&&items.some(b=>b.queued)
 editor.toggleAttribute('data-processing',processing)
 if(processing||(!task&&!output))paint()
 editScan.hidden=!!task||editor.className!=='editing'
 if(task){
  showScan(false)
  if(scanning){id('controls').hidden=id('edit').hidden=true}
 }
 recent.disabled=!!task
 id('scan-state').hidden=!task
 $('#scan-state b').textContent=scanning?'Scanning text…':'Processing…'
 id('detector').disabled=!!task&&!scanning
 id('cancel').textContent=task?.quick?'Use quick scan':'Cancel'
 id('cancel').hidden=!task
 id('retry').hidden=!!task||editor.className!=='editing'
 id('controls').inert=!!task
 all('.change').forEach(n=>n.disabled=!!task)
 manual.disabled=!!task
 id('jump').hidden=!!task
}
function stop(){
 job++
 if(busy){busy.abort?.();busy.terminate?.()}
 setBusy(null)
}
function reset(){
 savedDraft=null;saveError='';editingOwner=null;resume=null;renderSave()
 leaveResults()
 revisions.length=0;settings(false);stop();epoch++;original=output=background=resize=null
 setPair(false)
 id('type').open=false
 id('dialogbody').replaceChildren()
 id('original').value=id('replace').value=''
 id('variants').replaceChildren()
 items=[];otherLines=[];active=-1;history=[];future=[];drag=null
 canvas.width=overlay.width=1;canvas.height=overlay.height=1
 id('file').value='';id('mask').open=false;id('language').open=false
 phase('empty');sync();message('');notice('')
}
action('clear',reset);action('finish',reset)
function fit(){
 if(!original)return
 const box=id('viewport')
 const paired=id('sheet').classList.contains('paired')
 const ratio=Math.min((box.clientWidth-(paired?46:36))/(canvas.width*(paired?2:1)),(box.clientHeight-38)/canvas.height)
 id('sheet').style.width=Math.max(1,Math.round(canvas.width*ratio*zoom*(paired?2:1)+(paired?10:0)))+'px'
 id('sheet').style.height=Math.max(1,Math.round(canvas.height*ratio*zoom))+'px'
 id('zoom').textContent=Math.round(zoom*100)+'%'
 paint()
}
new ResizeObserver(fit).observe(id('viewport'))
for(const [name,delta] of [['plus',.25],['minus',-.25],['fit',0]])on('[data-action='+name+']',()=>{zoom=delta?clamp(zoom+delta,.5,5):1;fit()})
function setMode(value){
 mode=value
 resize=null
 positionHandles()
 overlay.style.cursor=mode==='select'?'pointer':'crosshair'
 overlay.style.touchAction=mode==='select'?'auto':'none'
 all('[data-mode]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.mode===mode))
 $('[data-action=manual]').setAttribute('aria-pressed',mode==='box')
}
function add(){
 if(!original||busy)return
 if(mode==='box'){setMode('select');message('Select a highlighted line.');return}
 showScan(false);setMode('box');message('Drag a box around the letters, or press Enter to add a centered box.')
 overlay.focus({preventScroll:true})
 id('viewport').scrollIntoView({block:'nearest'})
}
function queueChange(){
 const b=current()
 if(!b||!changed(b)||busy)return
 record()
 if(tool==='replace'&&repeat.checked&&!b.erase){
  for(const it of sameLines(b)){
   if(!it.styled){suggest(it,original);it.styled=true}
   it.value=b.value
   queueSnapshot(it)
  }
 }
 queueSnapshot(b)
 active=-1;settings(false);setMode('select');sync()
 message('Change added. Select another line or generate your image.')
 id('generate').scrollIntoView({block:'nearest'})
 id('generate').focus({preventScroll:true})
}
action('add',queueChange)
action('deselect',()=>{
 const b=current()
 if(!b)return
 if(removing)return toggleRemoval(active)
 record()
 if(b.queued)items[active]={...structuredClone(b.queued),queued:b.queued}
 else clearChange(b)
 active=-1;setMode('select');sync();message('Select a line on the image.')
})
on('[data-action=manual]',add)
on('[data-mode]',n=>{setMode(n.dataset.mode);message(mode==='select'?'Select text on the image.':'Drag over the highlighted area to adjust the mask.');id('viewport').scrollIntoView({block:'nearest'})})
id('mask').ontoggle=()=>{if(!id('mask').open&&mode!=='box')setMode('select');preview();paint()}
// Pointer targets keep their touch behavior separate from the scrollable canvas.
const handles=['nw','ne','sw','se'].map(corner=>{
 const el=document.createElement('span')
 el.className='corner';el.dataset.corner=corner;el.hidden=true
 el.style.cursor=corner+'-resize'
 el.setAttribute('aria-hidden','true')
 id('sheet').append(el)
 el.onpointerdown=e=>{
  if(!e.isPrimary||busy||drag||resize||e.button!==0)return
  e.preventDefault()
  el.setPointerCapture(e.pointerId)
  resize={b:current(),start:point(e),pointer:e.pointerId,corner}
 }
 const moved=e=>{
  const p=point(e),{b,start}=resize
  return resizeBox(b,corner,p.x-start.x,p.y-start.y,canvas.width,canvas.height)
 }
 el.onpointermove=e=>{
  if(resize?.pointer!==e.pointerId)return
  resize.box=moved(e);paint()
 }
 el.onpointerup=e=>{
  if(resize?.pointer!==e.pointerId)return
  const b=resize.b,box=moved(e);resize=null
  if(!busy&&current()===b&&Object.keys(box).some(k=>box[k]!==b[k])){
   record();Object.assign(b,box);sync();message('Box adjusted. Check the mask before generating.')
  }else paint()
 }
 el.onlostpointercapture=e=>{if(resize?.pointer===e.pointerId){resize=null;paint()}}
 return el
})
function positionHandles(){
 const b=resize?.box||current()
 for(const el of handles){
  el.hidden=!b||mode!=='select'||editor.className!=='editing'||!!busy
  if(el.hidden)continue
  el.style.left=100*(b.x+(el.dataset.corner.includes('e')?b.w:0))/canvas.width+'%'
  el.style.top=100*(b.y+(el.dataset.corner.includes('s')?b.h:0))/canvas.height+'%'
 }
}
function paint(){
 positionHandles()
 if(output&&id('sheet').classList.contains('paired')){
  pen.putImageData(output,0,0);return
 }
 pen.clearRect(0,0,overlay.width,overlay.height)
 if(!original||editor.className!=='editing')return
 if(editor.hasAttribute('data-processing')){
  pen.fillStyle='#ffffffe0';pen.fillRect(0,0,canvas.width,canvas.height)
  for(const b of items)if(b.queued){
   const {x,y,w,h}=b.queued
   pen.clearRect(x,y,w,h)
  }
  return
 }
 const scale=canvas.width/(overlay.clientWidth||canvas.width)
 if(current()&&id('mask').open){
 const {x,y,w,h,m}=maskFor(original,current()),patch=pen.createImageData(w,h)
 for(let k=0;k<m.length;k++)if(m[k]){patch.data[k*4+1]=100;patch.data[k*4+2]=255;patch.data[k*4+3]=155}
 pen.putImageData(patch,x,y)
 }
 function box(b,selected){
 const {x,y,w,h}=b
 const marked=!!b.queued
 pen.fillStyle=selected?'#ff33874a':marked?'#00cb8938':'#00d8ec29'
 pen.fillRect(x,y,w,h)
 pen.lineWidth=(selected?2:1.2)*scale
 pen.strokeStyle=selected?'#ff459b':marked?'#00c78a':'#12bbd6'
 pen.strokeRect(x,y,w,h)
 }
 items.forEach((b,i)=>box(resize?.box&&i===active?resize.box:b,i===active))
 if(drag?.end){const r=rectangle(drag.start,drag.end,canvas.width,canvas.height);if(r)box(r,true)}
}
function scannedItems(rows){
 if(rows.length)window.pteVisit?.('scan')
 const colored=rows.map(b=>b.color?b:{...b,color:sample(original,b).color})
 return separateRows(original,colored).map(item)
}
function item(b){
 if(b.runs)b.sourceColor=b.color
 return {...b,sourceAngle:b.angle||0,scannedText:b.text||'',text:b.text||'',value:'',font:'DM Sans',opacity:100,shadow:0,outline:0,edge:'#000000',tracking:0,size:b.runs?96:100,color:b.color||sample(original,b).color,weight:'700',align:'center',dx:0,dy:0,angle:b.angle||0,grow:b.grow??(b.runs?(b.texture>38&&!b.surface&&b.effect==='plain'?Math.min(4,Math.floor(b.h*.025)):0):1),brush:[],solid:b.runs?2:0,bounds:[b.x,b.y,b.w,b.h],flow:'auto',effect:b.effect||'plain'}
}
function focusBox(b){
 if(!b){message('Draw a slightly larger box.');return}
 if(items.length>=100){message('Delete a region before adding another.');return}
 record();items.push(item(b))
 if(removing)return toggleRemoval(items.length-1,false)
 active=items.length-1;setMode('select');sync();message(selectionPrompt)
}
const point=e=>{const r=overlay.getBoundingClientRect();return {x:clamp(Math.round((e.clientX-r.left)*canvas.width/r.width),0,canvas.width),y:clamp(Math.round((e.clientY-r.top)*canvas.height/r.height),0,canvas.height)}}
function brush(p){
 const b=current()
 if(!b||b.brush.length>=3000)return
 const radius=clamp(Math.round(+id('radius').value),1,60)
 const prev=drag.last||p,steps=Math.max(1,Math.ceil(Math.hypot(p.x-prev.x,p.y-prev.y)/radius*2))
 for(let k=1;k<=steps&&b.brush.length<3000;k++){
 const px=Math.round(prev.x+(p.x-prev.x)*k/steps),py=Math.round(prev.y+(p.y-prev.y)*k/steps)
 if(px>=b.x-10&&px<=b.x+b.w+10&&py>=b.y-10&&py<=b.y+b.h+10)b.brush.push({px,py,radius,erase:mode==='erase'})
 }
 drag.last=p;paint()
}
function editSelected(){
 if(!current())return
 showScan(false)
 if(removing)return
 const field=id(current().erase?'erase-text':tool==='font'?'font':'replace')
 field.focus({preventScroll:true})
 field.scrollIntoView({block:'nearest'})
 id('selection').scrollIntoView({block:'nearest'})
}
overlay.onpointerdown=e=>{
 if(!original||busy||resize||editor.className!=='editing'||!e.isPrimary||e.button!==0)return
 const p=point(e)
 if(mode==='select'){
 overlay.setPointerCapture(e.pointerId)
 drag={start:p,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
 return
 }
 overlay.setPointerCapture(e.pointerId);drag={start:p}
 if(mode!=='box'){record();brush(p)}
}
overlay.onpointermove=e=>{
 if(!drag||!e.isPrimary)return
 if(mode==='select'){
  if(!drag.touch&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){drag.end=point(e);paint()}
  return
 }
 if(mode==='box'){drag.end=point(e);paint()}else brush(point(e))
}
overlay.onpointerup=e=>{
 if(!drag||!e.isPrimary)return
 const {start,end,touch}=drag;drag=null
 if(mode==='select'){
  const box=end&&rectangle(start,point(e),canvas.width,canvas.height)
  if(box){focusBox(box);editSelected();return}
  const idx=items.findLastIndex(b=>start.x>=b.x&&start.x<=b.x+b.w&&start.y>=b.y&&start.y<=b.y+b.h)
  if(idx>=0){
   if(removing)return toggleRemoval(idx)
   active=idx;sync();message(selectionPrompt)
   editSelected()
  }else{paint();message(touch?'Tap Manual select to draw a box.':'Drag over the words to select them.')}
  return
 }
 if(mode==='box'){
  const box=rectangle(start,point(e),canvas.width,canvas.height)
  focusBox(box);if(box)editSelected()
 }
}
overlay.onpointercancel=()=>{drag=null;paint()}
overlay.onkeydown=e=>{
 if(busy)return
 if(e.key==='Enter'&&mode==='select'){showScan(true);id('areas').focus();return}
 if(e.key==='Escape'){drag=null;setMode('select');paint()}
 if(e.key==='Enter'&&mode==='box'){
 const W=canvas.width,H=canvas.height
 focusBox(rectangle({x:W*.25,y:H*.4},{x:W*.75,y:H*.6},W,H))
 }
}
const fields=['text','value','font','size','color','weight','align','dx','dy','angle','grow','solid','x','y','w','h','effect','flow','tracking','opacity','shadow','outline','edge']
const field=k=>id(k==='text'?'original':k==='value'?'replace':k)
const title=(b,i)=>(b.erase?'Remove · ':b.value.trim()?'✓ ':'')+(i+1)+' · '+(b.text.trim()||(b.conf===undefined?'Manual selection':'Unread text')).slice(0,54)
function preview(){
 if(!original||!background||editor.className!=='editing')return
 const changes=items.filter(b=>b===current()?changed(b):b.queued).map(b=>b===current()?b:b.queued)
 const ready=!id('mask').open&&repairKey(id('repair').value,changes)===background.key
 ctx.putImageData(ready?background.image:original,0,0)
 if(ready)for(const b of changes)if(!b.erase)typeset(ctx,b)
 id('name').textContent=ready?'Preview':'Image'
}
id('repair').onchange=preview
function fitHint(b){
 if(b.erase||!b.value.trim())return ''
 // Use the same measured font sizes as the renderer. A slanted line's
 // selection can be much taller than the lettering it contains.
 const {size,fit}=layout(ctx,b)
 if(size>fit*1.01)return 'Text may extend outside the selection. Reduce the size or enlarge the box.'
 // Avoid warning about small print that was already small in the source.
 if(size<8&&(!b.text.trim()||size<layout(ctx,{...b,value:b.text}).size*.9))
  return 'The text may be hard to read at this size. Try a larger selection.'
 return ''
}
function feedback(){
 preview()
 const b=current()
 if(!b)return
 id('flow-note').textContent=({rtl:'Right to left',ltr:'Left to right',vertical:'Vertical lettering',reverse:'Right-first Han lettering'})[direction(b)]+'. Check the preview. Fonts depend on this device.'
 id('solid').options[0].disabled=!detected(b)
 if(b.solid===2&&!detected(b)){b.solid=0;id('solid').value='0'}
 id('fit').textContent=fitHint(b)
 id('areas').options[active].textContent=title(b,active)
 renderChanges()
 if(tool==='font'){
  id('variants').hidden=!!b.erase
  for(const btn of all('#variants button')){
   btn.setAttribute('aria-pressed',String(btn.dataset.font===b.font))
   btn.querySelector('span').textContent=b.value.trim()||b.text.trim()||'Aa Bb 123'
  }
 }
 const count=Array.from(b.value).length
 id('letter-count').textContent=count&&!b.erase?count+(count===1?' char':' chars'):''
 if(tool==='replace'){
  const matches=sameLines(b).length
  repeat.parentElement.hidden=b.erase||!matches
  repeat.nextElementSibling.textContent='Also replace '+matches+' identical '+(matches===1?'line':'lines')
 }
 notice(removing?'':b.erase?'The editor will fill the marked area with the surrounding background. Check the mask first.':checkArea(b))
}
function resetSuggestions(){
 id('accept').hidden=true;id('choices').hidden=true
 id('choices').replaceChildren();delete id('accept').dataset.words
 id('reading').textContent='Runs on this device. Check the spelling before applying.'
}
let lastSelection
function sync(){
 const b=current()
 if(b!==lastSelection)repeat.checked=false
 lastSelection=b
 resetSuggestions()
 id('selection').hidden=id('area-settings').hidden=!b
 if(!b){
  settings(false)
  id('original').value=id('replace').value=''
  renderChanges()
 }
 id('areas').replaceChildren(...(items.length?items.map((it,i)=>new Option(title(it,i),i)): [new Option('Draw a box to begin','')]))
 if(otherLines.length)id('areas').add(new Option('Show '+otherLines.length+' uncertain readings','more'))
 if(!b&&(items.length||otherLines.length)){
  const prompt=new Option('Choose a text area','',true,true);prompt.disabled=true;id('areas').prepend(prompt);id('areas').value=''
 }
 id('areas').disabled=!items.length&&!otherLines.length
 id('undo').disabled=!history.length;id('redo').disabled=!future.length

 if(b){
 if(!b.styled){
  suggest(b,original);b.styled=true
  if(tool==='price'&&/^[\p{Sc}\d\s.,'’+-]+$/u.test(b.text)&&/\d/.test(b.text))b.align='right'
 }
 if(b.readings?.length>1&&b.bounds.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])){
  const options=b.readings.filter(r=>r.text!==b.text)
  id('choices').replaceChildren(...options.map(r=>new Option(r.text,r.text)))
  id('choices').hidden=id('accept').hidden=false
  id('accept').dataset.words=id('choices').value
  id('reading').textContent='Other local readings. Review before applying.'
 }
 id('variants').replaceChildren(...(b.variants||[]).map(v=>{
  const btn=document.createElement('button')
  const face='"'+v.font+'",sans-serif'
  if(tool==='font'){
   const sample=document.createElement('span')
   sample.style.fontFamily=face
   sample.style.fontWeight=v.weight
   sample.dir='auto'
   btn.dataset.font=v.font
   btn.append(sample,v.font)
  }else{btn.textContent=v.font;btn.style.fontFamily=face}
  btn.title='Apply '+v.font+' and suggested spacing'
  btn.onclick=()=>{if(!busy){record();Object.assign(b,{font:v.font,weight:v.weight,tracking:v.tracking,userFont:true});sync()}}
  return btn
 }))
 id('areas').value=String(active)
 fields.forEach(k=>field(k).value=b[k])
 id('erase-text').setAttribute('aria-pressed',String(!!b.erase))
 id('erase-text').textContent=b.erase?'Undo erase':'Erase'
 $('.new-line').hidden=!!b.erase
 for(const key of ['wording','fit','type'])id(key).hidden=!!b.erase
 quick.hidden=!!b.erase
 colorLabels.forEach(n=>n.hidden=!!b.erase)
 $('#selection label span').hidden=b.conf===undefined
 id('confidence').textContent=b.conf===undefined?'Manual':!b.text?'Enter original':b.conf<80?'Check spelling':'Detected'
 feedback()
 }else {preview();notice('')}
 paint()
}
id('areas').onchange=()=>{
 if(id('areas').value==='more'){
  record()
  items.push(...otherLines.slice(0,100-items.length).map(item))
  otherLines=[]

  message('Showing uncertain readings. Undo to hide them again.')
  setMode('select');sync();return
 }
 if(removing&&id('areas').value!=='')return toggleRemoval(+id('areas').value)
 active=+id('areas').value
 setMode('select');sync();editSelected()
}
action('rematch',()=>{if(!current()||busy)return;record();suggest(current(),original,true);sync();if(!current().variants.length)message('Check the original text or choose a font manually.')})
action('remove',()=>{record();items.splice(active,1);active=-1;setMode('select');sync()})
action('erase-text',()=>{
 const b=current();if(!b||busy)return
 record();b.erase=!b.erase;sync()
 message(b.erase?'Removal marked. Check the edges in Selection & mask, then generate.':'Removal cancelled. Your previous wording is restored.')
})
action('widen',()=>{
 const b=current();if(!b||busy)return
 record()
 const pad=Math.max(3,Math.round(b.h*.4)),right=Math.min(canvas.width,b.x+b.w+pad)
 b.x=Math.max(0,b.x-pad);b.w=right-b.x
 b.solid=0;sync()
 message('Selection widened in Contrast mode. Check the blue mask. Use Undo to restore the previous selection.')
})
for(const k of fields){
 const el=field(k)
 el.onfocus=()=>{el.dataset.edited=''}
 el.oninput=()=>{
 const b=current();if(!b)return
 if(!el.dataset.edited){record();el.dataset.edited='1'}
 if(el.type==='number'){
 if(el.value==='')return
 b[k]=clamp(Math.round(+el.value),+el.min,+el.max||8192)
 b.x=Math.min(b.x,canvas.width-5);b.y=Math.min(b.y,canvas.height-5);b.w=Math.min(b.w,canvas.width-b.x);b.h=Math.min(b.h,canvas.height-b.y)
 }else b[k]=k==='solid'?+el.value:el.value
 if(k==='font')b.userFont=true
 if(k==='color')b.userColor=true
 if(k==='value'&&!b.userFont&&!b.text&&!b.runs&&b.h>b.w*1.5&&/\p{Script=Han}/u.test(b.value)){
  b.font='KaiTi';field('font').value=b.font
 }
 feedback()
 if(k==='value')paint()
 if(['grow','solid','x','y','w','h'].includes(k)){paint();resetSuggestions()}
 if(k==='text')resetSuggestions()
 }
 el.onchange=()=>{
  el.dataset.edited=''
  const b=current()
  if(k==='text'&&b&&b.text.trim()&&(b.unread||b.text!==b.scannedText)){
   b.unread=false;b.scannedText=b.text
   if(!b.userFont)suggest(b,original,true)
   sync()
  }
  if(el.type==='number'&&b)fields.filter(f=>field(f).type==='number').forEach(f=>field(f).value=b[f])
 }
}
const blob=(c,type='image/png',q)=>new Promise((resolve,reject)=>c.toBlob(v=>v?resolve(v):reject(Error('encode')),type,q))
function layer(image=original){
 const c=document.createElement('canvas')
 c.width=image.width;c.height=image.height;c.getContext('2d').putImageData(image,0,0)
 return c
}
function setPair(enabled){
 if(id('sheet').classList.contains('paired')===enabled)return
 id('sheet').classList.toggle('paired',enabled)
 id('side').setAttribute('aria-pressed',String(enabled))
 if(enabled){
  id('compare-view').classList.remove('chosen')
  for(const key of ['before','after','compare-view','clean'])id(key).setAttribute('aria-pressed','false')
 }
 id('side').textContent=enabled?'Back to single view':'View side by side'
 if(enabled){
  setReveal(0,true);splitPixel=null
  ctx.putImageData(original,0,0)
  id('name').textContent='Compare'
  message('Original on the left. Edited image on the right.')
  for(const key of ['before','clean','after'])id(key).classList.remove('chosen')
 }
 fit()
}
action('side',()=>id('sheet').classList.contains('paired')?paintResult(100):setPair(true))
let splitPixel=null
const setReveal=reveal(id('sheet'),originalPercent=>paintResult(100-originalPercent,false,true))
function paintResult(v,clean=false,dragging=false){
 setPair(false)
 if(!output)return
 const boundary=Math.round(canvas.width*(100-v)/100)
 if(clean){
  ctx.putImageData(background.image,0,0);splitPixel=null
 }else{
  if(splitPixel===null){ctx.putImageData(output,0,0);splitPixel=0}
  if(boundary!==splitPixel)ctx.putImageData(boundary>splitPixel?original:output,0,0,Math.min(boundary,splitPixel),0,Math.abs(boundary-splitPixel),canvas.height)
  splitPixel=boundary
 }
 setReveal(100-v,clean||(!dragging&&(v===100||v===0)))
 for(const key of ['before','after','compare-view','clean'])id(key).setAttribute('aria-pressed',String(key===(clean?'clean':v===0?'before':v===100?'after':'compare-view')))
 id('compare').value=v
 id('compare-view').classList.toggle('chosen',!clean&&v>0&&v<100)
 id('clean').classList.toggle('chosen',clean)
 id('name').textContent=clean?'Background':v===0?'Original':'Result'
 message(clean?'Check for leftover strokes. Downloads use the After view.':'Downloads use the After view.')
 id('before').classList.toggle('chosen',!clean&&v===0);id('after').classList.toggle('chosen',v===100)
}
const useImage=async (file,allowCloud=false)=>{
 if(!file||busy||editor.dataset.results)return
 if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>8388608){say('Choose another image','Choose a JPG, PNG or WebP file up to 8 MB.');return}
 prepareFonts()
 const seq=++epoch
 try{
 const hdr=new Uint8Array(await file.slice(0,12).arrayBuffer())
 if(!((hdr[0]===255&&hdr[1]===216&&hdr[2]===255)||(hdr[0]===137&&hdr[1]===80&&hdr[2]===78&&hdr[3]===71)||(String.fromCharCode(...hdr.slice(0,4))==='RIFF'&&String.fromCharCode(...hdr.slice(8))==='WEBP')))throw Error()
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})
 if(seq!==epoch){bitmap.close();return}
 if(!validSize(bitmap.width,bitmap.height)||Math.min(bitmap.width,bitmap.height)<12){
 bitmap.close();say('Choose another size','Use an image up to 12 megapixels, with each side between 12 and 8,192 pixels.');return
 }
 reset()
 canvas.width=overlay.width=bitmap.width;canvas.height=overlay.height=bitmap.height
 ctx.drawImage(bitmap,0,0);bitmap.close();original=ctx.getImageData(0,0,canvas.width,canvas.height)
 const detector=id('detector')
 detector.selectedIndex=0
 backend=detector.value
 id('lang').selectedIndex=0
 zoom=1;phase('editing');setMode('select');fit()
 $('.workspace').scrollIntoView({block:'start'})
 const opened=epoch
 const consent=allowCloud&&cloudAllowed()&&await chooseScanPrivacy()
 if(opened===epoch)await initialScan(consent&&!!scanConsent&&scanConsent===window.pteUser?.id)
 }catch{say('Unable to open this image','Export a new JPG, PNG or WebP and try again.')}
}
function choose(files,allowCloud){
 if(!files.length)return
 if(files.length!==1)return say('Choose one image','You can edit several areas in the same image.')
 window.pteVisit?.('upload')
 useImage(files[0],allowCloud)
}
id('file').onchange=e=>{
 const allowCloud=pickerCloud
 pickerCloud=false
 choose(e.target.files,allowCloud);e.target.value=''
}
id('file').oncancel=()=>{pickerCloud=false}
on('.upload',button=>{
 if(busy)return
 pickerCloud=disclosed(id(button.getAttribute('aria-describedby')))
 id('file').click()
})
document.addEventListener('paste',e=>{
 if($('dialog[open]')||!e.clipboardData.files.length||e.target.closest?.('input,textarea,[contenteditable]'))return
 e.preventDefault()
 choose(e.clipboardData.files,disclosed(scanNote))
})
document.addEventListener('dragover',e=>{e.preventDefault();$('.uploader').classList.add('over')})
document.addEventListener('dragleave',()=>$('.uploader').classList.remove('over'))
document.addEventListener('drop',e=>{e.preventDefault();$('.uploader').classList.remove('over');if(!$('dialog[open]'))choose(e.dataTransfer.files,editor.contains(e.target)&&disclosed(scanNote))})
on('#try,[data-sample]',async button=>{
 if(busy||button.disabled)return
 const name=button.dataset.artwork
 if(name&&!/^[a-z-]+$/.test(name))return
 if(original&&!confirm('Replace the image in the editor with this sample?'))return
 const src=button.dataset.sampleSrc||(name?'/assets/home/'+name+'-before.webp':'/assets/input-'+button.dataset.scene+'.png')
 const version=epoch
 button.disabled=true
 try{
  const r=await fetch(src)
  if(!r.ok)throw Error()
  const blob=await r.blob()
  if(version!==epoch||busy)return
  await useImage(blob)
  if(name)$('.workspace').scrollIntoView({block:'start'})
 }catch{say('Sample unavailable','Choose a file from your device.')}
 finally{button.disabled=false}
})
async function scan(){
 if(busy)return
 if(backend==='manual'){active=-1;sync();if(mode!=='box')add();return}
 active=-1;drag=null;setMode('select');paint()
 scanning=true
 const seq=++job,controller=new AbortController()
 setBusy(controller);message('Finding text on this computer…')
 const timer=setTimeout(()=>{if(job===seq){stop();sync();message('Scan timed out. Rescan or draw a box.')}},60000)
 try{
 const c=layer()
 await prepareFonts()
 if(seq!==job)return
 let boxes
 if(backend==='local'){
 const bytes=await blob(c)
 const res=await fetch('/api/ocr',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:bytes,signal:controller.signal})
 if(!res.ok)throw Error('local')
 boxes=(await res.json()).lines
 }else{
 if(!window.Tesseract)await new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src='/ocr/tesseract.min.js';tag.onload=resolve;tag.onerror=reject;document.head.append(tag)})
 if(seq!==job)return
 const worker=await Tesseract.createWorker('eng',1,{workerPath:location.origin+'/ocr/worker.min.js',workerBlobURL:false,langPath:location.origin+'/ocr',corePath:location.origin+'/ocr',cacheMethod:'none'})
 if(seq!==job){worker.terminate();return}
 setBusy(worker)
 try{
 await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'300'})
 boxes=lines((await worker.recognize(c,{},{blocks:true})).data)
 if(seq===job&&!boxes.some(b=>b.conf>=75)&&c.width*c.height<=3000000){
 message('Checking for light text on dark backgrounds…')
 const contrast=layer(new ImageData(lightInk(original),c.width,c.height))
 const pass=lines((await worker.recognize(contrast,{},{blocks:true})).data)
 if(pass.some(b=>b.conf>=75))boxes=pass
 }
 boxes.sort((a,b)=>b.conf-a.conf)
 if(seq!==job)return
 const grouped=quickLines(boxes,original)
 boxes=grouped.visible
 if(backend==='eng'||backend==='browser')boxes.push(...await fillMissed(boxes,seq,worker))
 // Use cropped, single-line OCR when the full-image scan covers only
 // part of the ink. Keep existing text if a second pass disagrees.
 const candidates=(backend==='eng'||backend==='browser')?signCandidates(original,grouped):[]
 for(const {box:b,title,matches} of candidates){
  if(seq!==job)return
  const {w,h}=b
  const mask=layer(new ImageData(signStrip(original,b,!title&&w<7*h),w,h))
  const [clean]=readingPasses(mask,{x:0,y:0,w,h,color:'#000000',angle:0},backend)[0]
  const [gray]=readingPasses(c,{...b,color:'#eeeeee',angle:0},backend)[0]
  await worker.setParameters({tessedit_pageseg_mode:'7'})
  const reads=[]
  for(const strip of [clean,gray]){
   if(seq!==job)return
   const {data}=await worker.recognize(strip)
   const text=data.text.trim().replace(/\s+/g,' ').replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g,'')
   const count=text.match(/[A-Za-z0-9]/g)?.length||0
   if(count<4||count<text.length*.62||data.confidence<35)continue
   const key=text.toUpperCase().replace(/[^A-Z0-9]/g,'')
   const anchors=matches.flatMap(m=>m.fragments||[m.text]).map(s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'')).filter(s=>s.length>=3)
   if(title&&anchors.length&&!anchors.every(a=>key.includes(a)))continue
   reads.push({text,conf:data.confidence})
  }
  const best=reads.sort((a,b)=>b.conf-a.conf)[0]
  if(!best||(!matches.length&&best.conf<56))continue
  if(title&&matches.length===1&&best.text.length<matches[0].text.length)continue
  const recovered={...b,...best,conf:Math.min(79,best.conf),joined:true}
  boxes=boxes.filter(t=>!matches.includes(t))
  if(title)boxes.unshift(recovered)
  else boxes.push(recovered)
 }

 // Re-read a split title as a single line before making it selectable.
 for(const b of boxes.filter(b=>b.fragments).slice(0,2)){
  if(seq!==job)return
  const [strip]=readingPasses(c,item(b),backend)[0]
  await worker.setParameters({tessedit_pageseg_mode:'7'})
  const {data}=await worker.recognize(strip)
  const text=data.text.trim().replace(/\s+/g,' ')
  if(b.fragments.every(word=>text.toUpperCase().includes(word))&&text.length<=b.text.length+6)b.text=text
 }
 otherLines=grouped.uncertain.filter(b=>!items.some(it=>it.x===b.x&&it.y===b.y)).slice(0,Math.max(0,96-items.length-boxes.length))
 }finally{worker.terminate()}
 if(seq!==job)return
 // A lower-confidence crop must not by itself trigger a full model download.
 if(photoScan&&backend==='eng'&&needsPhoto(original,boxes.filter(b=>!b.supplement),navigator.connection?.saveData)){
  clearTimeout(timer)
  let deadline,limit
  try{
   const pixels=new ImageData(original.data.slice(),c.width,c.height)
   const photo=await photoScan(pixels,null,task=>{
    setBusy({...task,quick:true})
    $('#scan-state b').textContent='Enhancing scan on this device…'
    limit=setTimeout(task.abort,240000)
   },status=>{
    clearTimeout(deadline)
    const task=busy
    deadline=setTimeout(task.abort,120000)
    message(status)
   },true)
   if(seq!==job)return
   const refined=photo.map(b=>refineRow(original,b))
   clearTimeout(deadline)
   clearTimeout(limit)
   const timeout=setTimeout(()=>{if(seq===job){stop();sync();message('Scan timed out. Try a language scan.')}},25000)
   try{await verifyScript(refined,seq)}finally{clearTimeout(timeout)}
   if(seq!==job)return
   boxes=combineScans(boxes,refined)
  }catch{
   // Interrupted, offline or low-memory devices retain the first pass.
  }finally{clearTimeout(deadline);clearTimeout(limit)}
 }
 }
 if(seq!==job)return
 if(backend==='photo')boxes=joinFragments(boxes.map(b=>refineRow(original,b)))
 const added=boxes.filter(b=>!items.some(it=>Math.abs(it.x-b.x)<5&&Math.abs(it.y-b.y)<5)).slice(0,100-items.length)
 if(items.length&&added.length)record()
 items.push(...scannedItems(added))
 message(items.length?selectPrompt:'No text found. Use Edit scan results to draw a box or rescan.')
 }catch{if(seq===job)message('Scan unavailable. Use Manual select or try Rescan.')}
 finally{clearTimeout(timer);if(seq===job){setBusy(null);sync();showScan(!items.length)}}
}
const detector=id('detector')
detector.onchange=()=>{
 if(!original||editor.className!=='editing'||(busy&&!scanning))return
 if(scanning)stop()
 backend=detector.value
 otherLines=[]
 if([...id('lang').options].some(option=>option.value===backend))id('lang').value=backend
 // Replace untouched detections on a language switch, preserving user edits.
 if(!history.length&&!future.length&&items.every(b=>b.conf!==undefined&&!changed(b))){
  items=[];active=-1
 }
 setMode('select');sync();scan()
}
action('retry',()=>{
 if(backend==='manual'){detector.selectedIndex=0;detector.onchange();return}
 scan()
})
id('lang').onchange=resetSuggestions
id('choices').onchange=()=>{id('accept').dataset.words=id('choices').value}
action('accept',()=>{
 const b=current()
 if(!b||busy||id('accept').hidden)return
 record();b.text=id('accept').dataset.words
 suggest(b,original,true)
 sync();id('confidence').textContent='Language suggestion applied. Check the spelling.'
})
action('read-area',async()=>{
 const b=current()
 if(!b||busy)return
 const seq=++job,lang=id('lang').value
 let worker
 setBusy({abort(){worker?.terminate()}})
 resetSuggestions()
 message('Reading this area on your device…')
 const timer=setTimeout(()=>{if(job===seq&&busy){stop();message('Reading timed out. Try a smaller area.')}},45000)
 try{
  const passes=readingPasses(canvas,b,lang)
  worker=await deviceReader(lang,seq)
  if(job!==seq)return
  const reads=b.readings&&b.bounds.every((v,i)=>v===[b.x,b.y,b.w,b.h][i])?b.readings.filter(r=>r.source!=='v4'):[]
  for(const [sample,mode] of passes){
   if(job!==seq)return
   await worker.setParameters({tessedit_pageseg_mode:mode,user_defined_dpi:'300'})
   const {data}=await worker.recognize(sample)
   reads.push({text:data.text,confidence:data.confidence})
   if(data.confidence>=96&&data.text.trim()&&rankReadings([reads.at(-1)],lang).length)break
  }
  if(job!==seq)return
  const choices=rankReadings(reads,lang),words=choices[0]?.text||''
  id('choices').replaceChildren(...choices.map(r=>new Option(r.text,r.text)))
  id('choices').hidden=choices.length<2
  id('reading').textContent=choices.length>1?'Compare the readings below.':words?'Suggestion · '+words:'No reading. Try adjusting the box.'
  id('accept').dataset.words=words;id('accept').hidden=!words
  message('Check the reading before using it.')
 }catch{if(job===seq)message('Reading unavailable. Enter the wording manually.')}
 finally{clearTimeout(timer);worker?.terminate();if(job===seq)setBusy(null)}
})
action('cancel',()=>{if(busy?.quick){busy.abort();return}
 if(busy?.cloud){stop();sync();message('Stopped waiting. An image already sent cannot be recalled.');return}
 const wasScanning=scanning;stop();sync();if(wasScanning)showScan(true);message('Stopped waiting. Your image is unchanged. Background work may finish locally.')})
async function repair(changes){
 const image=new ImageData(original.data.slice(),canvas.width,canvas.height)
 if(id('repair').value==='fast'){
 const worker=new Worker('/assets/repair-worker.mjs',{type:'module'})
 return new Promise((resolve,reject)=>{
 setBusy({abort(){worker.terminate();reject(Error('cancel'))}})
 worker.onmessage=e=>{worker.terminate();if(e.data.failed)reject(Error('repair'));else resolve(e.data.image)}
 worker.onerror=()=>{worker.terminate();reject(Error('worker'))}
 worker.postMessage({image,items:changes},[image.data.buffer])
 })
 }
 const controller=new AbortController();setBusy(controller)
 const mask=new ImageData(image.width,image.height)
 for(const b of changes){
 const {x,y,w,h,m}=maskFor(original,b)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(m[j*w+i]){
 const idx=((y+j)*image.width+x+i)*4;mask.data.fill(255,idx,idx+4)
 }}
 const im=await blob(layer()),bits=await blob(layer(mask))
 const res=await fetch('/api/repair',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/octet-stream','X-Image-Bytes':String(im.size)},body:new Blob([im,bits])})
 if(!res.ok)throw Error('repair')
 const bitmap=await createImageBitmap(await res.blob())
 const temp=layer(image).getContext('2d')
 temp.drawImage(bitmap,0,0);bitmap.close()
 const out=temp.getImageData(0,0,image.width,image.height)
 for(let i=0;i<mask.data.length;i+=4)if(mask.data[i])image.data.set(out.data.subarray(i,i+3),i)
 return image
}
function review(indexes){
 say('Check the selected text','Selected areas overlap. Adjust the boxes to avoid covering nearby text.')
 const body=id('dialogbody')
 for(const i of indexes){
  const b=items[i].queued,btn=document.createElement('button')
  btn.className='review-area'
  btn.textContent='Edit area '+(i+1)+' · '+(b.text.trim()||'Unread text')+' → '+(b.erase?'Remove text':b.value.trim())
  btn.onclick=()=>{dialog.close();active=i;setMode('select');sync();id(removing?'settings':'original').focus()}
  body.append(btn)
 }
 const ok=document.createElement('button')
 ok.id='review-confirm';ok.className='btn primary w-full';ok.textContent='Confirm and generate'
 ok.onclick=()=>{dialog.close();generate(true)}
 body.append(ok)
}
// A separate view in this tab keeps the user's photo out of URLs and storage.
let resultBatch,versions=[],selectedVersion=0,returnURL='',exporting=false
const resultPage=id('results-page'),cards=id('result-cards')

let savedDraft=null,editingOwner=null,saving=null,saveError=''
let resume=location.hash.match(/^#resume=([0-9a-f-]{36})$/)?.[1]
const historyBar=document.createElement('div')
historyBar.className='pte-history-bar'
historyBar.innerHTML='<span></span><button>Save this and future edits locally · 7 days</button><a href="/history">View history</a>'
let exportedBatch
function hasUnsavedEdits(){
 if(!original)return false
 if(output)return !savedDraft?.saved&&exportedBatch!==resultBatch
 const edits=items.filter(b=>b.queued||changed(b))
 if(!edits.length)return false
 if(!savedDraft||(!savedDraft.saved&&savedDraft.batch!==exportedBatch))return true
 return id('repair').value!==savedDraft.repair||
  JSON.stringify(edits)!==JSON.stringify(savedDraft.selection.items.filter(b=>b.queued||changed(b)))
}
editor.addEventListener('pte-before-leave',event=>{
 if(!hasUnsavedEdits())return
 event.preventDefault()
 say('Leave this edit?',output?'Save or download your result before leaving.':'Your unsaved changes will be lost if you leave.')
 const actions=document.createElement('div')
 actions.className='leave-actions'
 const stay=document.createElement('button'),leave=document.createElement('button')
 stay.type=leave.type='button'
 stay.className='btn primary'
 leave.className='btn'
 stay.textContent='Keep editing'
 leave.textContent='Leave page'
 stay.onclick=()=>dialog.close()
 leave.onclick=()=>location.assign(event.detail.href)
 actions.append(stay,leave)
 id('dialogbody').append(actions)
 stay.focus()
})
const saveToggle=historyBar.querySelector('button')
id('result').append(historyBar)
function renderSave(){
 const rec=savedDraft
 const visible=!!rec&&!!window.pteLibrary&&!!window.pteUser?.id&&!!output
 historyBar.hidden=!visible
 if(!visible)return
 const pending=saving===rec
 saveToggle.hidden=!!rec.saved||pending
 saveToggle.disabled=pending
 historyBar.firstChild.textContent=saveError||(rec.saved?'Saved on this device · Up to 7 days':pending?'Saving…':'')
}
async function persist(enable=false){
 const rec=savedDraft,owner=window.pteUser?.id
 if(!rec||!owner||!window.pteLibrary||saving===rec||rec.saved||rec.owner&&rec.owner!==owner)return renderSave()
 rec.owner=editingOwner=owner
 saveError='';saving=rec;renderSave()
 try{
  const lib=await window.pteLibrary()
  if(window.pteUser?.id===owner)rec.saved=await lib.saveGroup(owner,rec,enable)
 }catch(e){
  if(savedDraft===rec)saveError=e.message.startsWith('History full')?e.message:'Could not save locally. Download your edit now.'
 }finally{if(saving===rec)saving=null;renderSave()}
}
saveToggle.onclick=()=>persist(true)
renderSave()
async function sessionChanged(){
 const owner=window.pteUser?.id
 if(editingOwner&&editingOwner!==owner){dialog.close();reset()}
 if(resume&&owner){
  const batch=resume,seq=epoch
  resume=null
  window.history.replaceState(null,'',location.pathname)
  try{
   const entry=await (await window.pteLibrary()).restore(owner,batch)
   if(epoch!==seq||window.pteUser?.id!==owner)return
   reset()
   editingOwner=owner;original=entry.original
   canvas.width=overlay.width=entry.width;canvas.height=overlay.height=entry.height
   ctx.putImageData(original,0,0)
   id('repair').value=entry.repair
   ;({items,active,otherLines}=structuredClone(entry.selection))
   savedDraft={...entry,saved:true}
   background={key:repairKey(entry.repair,submitted().filter(changed)),image:entry.image}
   revisions.push(snapshot())
   zoom=1;phase('editing');setMode('select');sync();fit()
   $('.workspace').scrollIntoView({block:'start'})
   if(current())editSelected()
  }catch{if(epoch===seq)say('Edit unavailable','This edit has expired, or its fonts or files are unavailable in this browser.')}
 }else if(resume&&window.pteUser===null)id('login-open')?.click()
 else if(owner&&savedDraft)persist()
}
window.addEventListener('pte-session',sessionChanged)
if(window.pteUser!==undefined)queueMicrotask(sessionChanged)

const suffix=i=>'ABCD'[i]
const resultName=i=>versionName(versions,i)
const originalTitle=document.title
const nextPaint=()=>new Promise(resolve=>{
 if(document.hidden)return resolve()
 const timer=setTimeout(resolve,120)
 requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))
})
function leaveResults(){
 if(!editor.dataset.results)return
 delete editor.dataset.results
 resultPage.hidden=true
 document.title=originalTitle
 if(location.hash==='#results')window.history.replaceState(null,'',returnURL||location.pathname+location.search)
 cards.replaceChildren();versions=[];selectedVersion=0
}
function resultView(view){
 editor.dataset.results=view
 const running=view==='progress'
 resultPage.hidden=!running
 id('gallery').hidden=running||versions.length<=1
 document.title=(running?'Generating…':'Results')+' | Photo Text Editor'
 if(running)id('results-heading').focus({preventScroll:true})
 window.scrollTo({top:0,behavior:'instant'})
}
function progress(label,done,total){
 id('render-label').textContent=label
 const bar=id('render-progress')
 bar.max=total
 bar.parentElement.toggleAttribute('data-waiting',done===0)
 if(done===0)bar.removeAttribute('value')
 else bar.value=done
 id('render-count').textContent=done?done+' / '+total:''
}
function backToEditor(){
 if(editor.dataset.results==='progress'){
  stop();leaveResults();sync();message('Generation cancelled.')
  id('generate').focus()
 }else if(output)id('again').click()
}
action('cancel-render',backToEditor)
action('start-over',reset)
window.addEventListener('popstate',()=>{
 if(editor.dataset.results&&location.hash!=='#results')backToEditor()
 else if(!editor.dataset.results&&location.hash==='#results')window.history.replaceState(null,'',location.pathname+location.search)
})
if(location.hash==='#results')window.history.replaceState(null,'',location.pathname+location.search)
function drawVersion(context,i){
 context.putImageData(background.image,0,0)
 for(const b of versions[i])if(!b.erase)typeset(context,b)
}
function selectVersion(i){
 const paired=id('sheet').classList.contains('paired')
 const clean=id('clean').classList.contains('chosen')
 const split=+id('compare').value
 selectedVersion=i
 if(savedDraft){
  savedDraft.selected=i
  if(savedDraft.saved){
   const {owner,batch}=savedDraft
   window.pteLibrary().then(lib=>lib.select(owner,batch,i)).catch(()=>{})
  }
 }
 drawVersion(ctx,i)
 output=ctx.getImageData(0,0,canvas.width,canvas.height)
 splitPixel=null
 if(paired){ctx.putImageData(original,0,0);paint()}
 else paintResult(split,clean)
 updateSelection()
}
function updateSelection(){
 for(const [i,btn] of cards.querySelectorAll('.result-thumb').entries()){
  btn.setAttribute('aria-pressed',String(i===selectedVersion))
  if(i===selectedVersion&&cards.scrollWidth>cards.clientWidth){
   const item=btn.getBoundingClientRect(),row=cards.getBoundingClientRect()
   if(item.left<row.left||item.right>row.right)cards.scrollLeft+=item.left-row.left-(row.width-item.width)/2
  }
 }
}
function addCard(i){
 const open=document.createElement('button')
 const preview=document.createElement('canvas'),tag=document.createElement('span')
 const scale=Math.min(1,780/Math.max(canvas.width,canvas.height))
 preview.width=Math.max(1,Math.round(canvas.width*scale))
 preview.height=Math.max(1,Math.round(canvas.height*scale))
 preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height)
 tag.textContent=resultName(i)
 open.className='result-thumb'
 open.title=versions[i].filter(b=>!b.erase).map(b=>b.value+' · '+b.font+' '+b.weight).join(' / ')
 open.setAttribute('aria-label',resultName(i))
 const crop=document.createElement('div')
 crop.className='thumb-image'
 // Center the most useful detail in the thumbnail without changing the full-size bitmap.
 const edits=versions[i].filter(b=>!b.erase)
 if(edits.length===1){
  const {x,y,w,h}=edits[0]
  const width=Math.min(canvas.width,Math.max(w*1.2,canvas.width/4))
  const height=Math.min(canvas.height,Math.max(h*1.45,canvas.height/4))
  const center=(start,size,extent,limit)=>clamp(start+size/2,extent/2,limit-extent/2)/limit
  preview.style.width='min('+100*canvas.width/width+'cqw,'+100*canvas.width/height+'cqh)'
  preview.style.transform='translate(-'+100*center(x,w,width,canvas.width)+'%,-'+100*center(y,h,height,canvas.height)+'%)'
  if(width/height>2.4)crop.classList.add('wide')
 }
 crop.append(preview)
 open.append(crop,tag)
 open.onclick=()=>selectVersion(i)
 cards.append(open)
}
action('download-all',()=>exportCards(versions.map((_,i)=>i),id('download-all')))
async function exportCards(indices,button,jpeg=id('format').value==='jpeg'){
 if(exporting||!versions.length)return
 const target=versions
 exporting=true
 const label=[...button.childNodes]
 const files=[]
 try{
  const access=await downloadAccess(resultBatch,editingOwner||undefined)
  if(!access||versions!==target)return
  for(const i of indices){
   if(versions!==target)return
   button.textContent=indices.length>1?'Saving '+(i+1)+' / '+indices.length:'Saving…'
   // Use the preview canvas for identical font metrics. toBlob snapshots
   // immediately, so restore any comparison divider before yielding.
   const visible=editor.dataset.results==='detail'?ctx.getImageData(0,0,canvas.width,canvas.height):null
   let png
   try{
    drawVersion(ctx,i)
    if(jpeg){
     ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white'
     ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore()
    }
    if(access.marked)stamp(canvas)
    png=jpeg?blob(canvas,'image/jpeg',clamp(+id('quality').value,10,100)/100):blob(canvas)
   }
   finally{if(visible)ctx.putImageData(visible,0,0)}
   files.push({name:'edited-'+suffix(i)+(jpeg?'.jpg':'.png'),file:await png})
  }
  const zipped=indices.length>1,file=zipped?await bundle(files):files[0].file
  if(versions!==target||!file?.size||!await access.confirm())return
  if(versions===target){
   saveFile(file,zipped?'photo-text-results.zip':files[0].name)
   exportedBatch=resultBatch
  }
 }catch(e){say('Download unavailable',e.status===402||e.status===409?'Your balance or account changed. Click Download to see your options.':'Check your connection and sign in again. Retrying the same results won’t cost another unlock.')}
 finally{button.replaceChildren(...label);exporting=false}
}
action('generate',()=>generate(false))
async function generate(confirmed){
 if(busy)return
 // An eraser selection stays live while its handles and brush are being adjusted.
 if(removing)for(const b of items)if(b.queued)queueSnapshot(b)
 const batch=submitted(),changes=batch.filter(changed)
 if(!changes.length){notice('Enter new text or choose Remove text in this area.');id('erase-text').focus();return}
 const overlap=overlapping(batch)
 if(!confirmed&&overlap.length)return review(overlap)
 if(savedDraft&&savedDraft.repair===id('repair').value&&
  JSON.stringify(changes)===JSON.stringify(savedDraft.selection.items.filter(b=>b.queued).map(b=>b.queued))){
  versions=savedDraft.versions;resultBatch=savedDraft.batch;selectedVersion=savedDraft.selected||0
  background={image:savedDraft.image,key:repairKey(savedDraft.repair,changes)}
  returnURL=location.pathname+location.search+location.hash
  window.history.pushState(null,'','#results')
  cards.replaceChildren()
  versions.forEach((_,i)=>{drawVersion(ctx,i);addCard(i)})
  id('download-all').hidden=versions.length===1
  id('download-all').textContent='Download all ('+versions.length+')'
  id('result-changes').textContent=changes.map(describe).join(' · ')
  id('dimensions').textContent=canvas.width+' × '+canvas.height+' px'
  drawVersion(ctx,selectedVersion);output=ctx.getImageData(0,0,canvas.width,canvas.height)
  splitPixel=null;phase('finished');paint();paintResult(100);showOutput();renderSave()
  return
 }
 const key=repairKey(id('repair').value,changes)
 const cached=key===background?.key
 const seq=++job
 const timer=setTimeout(()=>{
  if(seq===job&&busy){stop();leaveResults();sync();message('Repair timed out. Try Quick repair.')}
 },90000)
 try{
 returnURL=location.pathname+location.search+location.hash
 window.history.pushState(null,'','#results')
 const count=changes.every(b=>b.erase)?1:4
 setBusy({})
 resultView('progress')
 progress(cached?'Preparing previews…':'Repairing background…',0,count)
 await nextPaint()
 if(seq!==job)return
 const repaired=cached?background.image:await repair(changes)
 if(seq!==job)return
 background={key,image:repaired}
 setBusy({})
 await prepareFonts()
 if(seq!==job)return
 const options=layouts(changes,b=>layout(ctx,b)),seen=new Set()
 versions=[]
 resultBatch=crypto.randomUUID()
 cards.replaceChildren()
 for(const [index,rows] of options.entries()){
  const label=versionName(options,index)
  progress('Rendering '+label+'…',index,options.length)
  await nextPaint()
  if(seq!==job)return
  const i=versions.length
  versions.push(rows)
  drawVersion(ctx,i)
  let key=rasterKey(ctx)
  if(seen.has(key)&&index===1){
   versions[i]=alternateInk(rows,b=>layout(ctx,b))
   versions[i].label='Stroke weight'
   drawVersion(ctx,i)
   key=rasterKey(ctx)
  }
  if(seen.has(key)){versions.pop();continue}
  seen.add(key)
  versions[i].label??=label.split(' · ').at(-1)
  addCard(i)
  progress('Rendering previews…',index+1,options.length)
 }
 cards.querySelectorAll('.result-thumb').forEach((btn,i)=>{
  btn.querySelector('span').textContent=resultName(i)
  btn.setAttribute('aria-label',resultName(i))
 })
 id('download-all').hidden=versions.length===1
 id('download-all').textContent='Download all ('+versions.length+')'
 selectedVersion=0
 drawVersion(ctx,0)
 output=ctx.getImageData(0,0,canvas.width,canvas.height)
 items=batch.map((b,i)=>items[i].queued?{...structuredClone(b),queued:b}:items[i])
 active=items.findIndex(b=>b.queued)
 revisions.unshift(snapshot());if(revisions.length>4)revisions.pop()
 id('result-changes').textContent=changes.map(describe).join(' · ')
 phase('finished');paint();paintResult(100)
 id('dimensions').textContent=canvas.width+' × '+canvas.height+' px'
 const hint=reviewRepair(changes,original,repaired,id('repair').value)
 window.pteVisit?.('generate')
 savedDraft={original,image:repaired,batch:resultBatch,versions,repair:id('repair').value,selection:snapshot(),created:Date.now(),owner:window.pteUser?.id}
 persist()
 message(hint?'Result ready. '+hint:cached?'Background reused.':'Result ready.')
 showOutput()
 }catch{
  if(seq===job){
   leaveResults();output=null;phase('editing');sync()
   ctx.putImageData(original,0,0)
   message('Could not finish the edit. Check your selection or try Quick repair.')
   id('generate').focus()
  }
 }
 finally{clearTimeout(timer);if(seq===job)setBusy(null)}
}
function showOutput(){
 resultView('detail')
 zoom=1;setPair(false);fit()
 updateSelection()
 const heading=$('#result h2')
 heading.textContent=removing?'Text removed':versions.length===1?'Your result':'Choose a version'
 heading.tabIndex=-1
 heading.focus({preventScroll:true})
}
action('compare-view',()=>paintResult(50))
action('clean',()=>paintResult(0,true))
action('again',()=>{leaveResults();setPair(false);ctx.putImageData(original,0,0);phase('editing');output=null;sync();fit();message(removing?selectionPrompt:'Edit a line or adjust its mask.');$('.workspace').scrollIntoView({block:'start'})})
action('before',()=>paintResult(0));action('after',()=>paintResult(100))
id('compare').oninput=e=>paintResult(+e.target.value)
id('format').onchange=e=>{id('quality-row').hidden=e.target.value!=='jpeg';id('download').textContent=e.target.value==='jpeg'?'Download JPG':'Download PNG'}
if(editor.dataset.export==='jpeg'){
 id('format').value='jpeg'
 id('format').dispatchEvent(new Event('change'))
}
action('download',()=>output&&exportCards([selectedVersion],id('download')))
phase('empty')
if(location.hash==='#sample')id('try').click()
}
