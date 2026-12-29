// Local design preview. No network requests, credentials or transactions.
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const on=(sel,event,fn)=>all(sel).forEach(n=>n.addEventListener(event,fn))
const act=(name,fn)=>on('[data-action="'+name+'"]','click',fn)
const dialog=$('dialog')
const goSample='<a class="btn primary" href="landing.html#editor">Open the photo editor</a>'
function show(t,msg){
 $('#dialogtitle').textContent=t; $('#message').innerHTML=msg
 if(!dialog.open)dialog.showModal()
}
on('.close','click',()=>dialog.close())
on('.hamb','click',e=>e.currentTarget.setAttribute('aria-expanded',$('nav').classList.toggle('open')))
on('[data-note]','click',e=>{
const title=e.currentTarget.dataset.note
const text={
'How we handle images':'This preview works offline. Images you select stay in this browser. The planned service uses fal.ai for AI processing.',
'Privacy':'The preview sends no files or analytics. Production storage and deletion settings are still under review.',
'Terms of use':'Use only images you have permission to edit. The full terms are not available in this design preview.',
'Refunds and cancellations':'Canceling a renewal and requesting a refund are separate actions. No payments are taken here.',
'Contact support':'Support is not connected in this design preview.',
'Cookie settings':'This offline preview does not use analytics cookies.'}
show(title,'<p>'+(text[title]||'Accounts are not connected in this offline preview. Try editing a sample poster instead.')+'</p>'+goSample)
})
on('[data-tab]','click',e=>{
let j=e.currentTarget.dataset.tab
all('[data-tab]').forEach(n=>{n.classList.toggle('chosen',n.dataset.tab===j);n.setAttribute('aria-pressed',n.dataset.tab===j)})
all('[data-tier]').forEach(n=>n.hidden=n.dataset.tier!==j)
})
on('[data-plan]','click',e=>{
let card=e.currentTarget.parentNode
let [j,i]=e.currentTarget.dataset.plan.split('-')
show('Review your order',`<div class="receipt"><p>${['One-time pack','Monthly subscription','Annual subscription'][j]} · ${card.querySelector('h3').textContent}</p><h2>${card.querySelector('.amount').textContent}</h2><p>${card.querySelector('b').textContent}${j==='2'?' for 12 months. You pay for the year up front.':''}</p><p>${j==='0'?'One payment. No renewal.':'Renews automatically until canceled. Unused credits roll over for one more billing month while your plan is active.'}</p></div><p>USD before tax. Design preview only. No payment will be taken.</p><button class="btn primary" id="return">Back to plans</button>`)
$('#return').onclick=()=>dialog.close()
})
let fileUrl
function choose(file){
 if(!file)return
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){show('Choose another image','<p>For this preview, choose a JPG, PNG, or WebP file up to 8 MB.</p>'+goSample);return}
 if(fileUrl)URL.revokeObjectURL(fileUrl)
 fileUrl=URL.createObjectURL(file)
 show('Ready to upload?',`<img src="${fileUrl}" alt="Selected image"><p>Only upload images you have permission to edit. Remove personal details you don’t need to share.</p><label><input type="checkbox">I’m at least 18 and legally an adult where I live.</label><label><input type="checkbox">I agree to the Terms of Use.</label><p class="hint">Preview only. Your file stays in this browser. Continue with the built-in example instead.</p><button class="btn primary" disabled id="next">Continue with example</button>`)
 on('dialog input','change',()=>$('#next').disabled=!all('dialog input').every(n=>n.checked))
 $('#next').onclick=()=>{if(window.openScene){dialog.close();window.openScene()}else location.href='editor.html'}
 $('dialog img').onerror=()=>show('We couldn’t open this image.','<p>Try another file.</p>'+goSample)
}
on('dialog','close',()=>{if(fileUrl){URL.revokeObjectURL(fileUrl);fileUrl=null}$('#file').replaceWith($('#file').cloneNode());bindFile();$('#message').replaceChildren()})
function bindFile(){$('#file').onchange=e=>choose(e.target.files[0])}
bindFile()
on('.upload','click',()=>$('#file').click())
if($('.uploader')){
 document.addEventListener('dragover',e=>{e.preventDefault();$('.uploader').classList.add('over')})
 document.addEventListener('dragleave',()=>$('.uploader').classList.remove('over'))
 document.addEventListener('drop',e=>{e.preventDefault();$('.uploader').classList.remove('over');choose(e.dataTransfer.files[0])})
 document.addEventListener('paste',e=>choose(e.clipboardData.files[0]))
}
const range=$('.pair input')
if(range){
 const slide=v=>{range.value=v;$('.pair').style.setProperty('--pos',v+'%');all('[data-show]').forEach(a=>a.classList.toggle('chosen',v===(a.dataset.show==='0'?100:0)))}
 slide(50);range.oninput=()=>slide(+range.value)
 on('[data-show]','click',e=>slide(e.currentTarget.dataset.show==='0'?100:0))
}
if($('.stage')){
const source=['Saturday','4–8 PM'],draft=['Sunday','3–7 PM'],font=[100,100],color=['#102955','#102955'],original=[...source]
const target=[$('.stage .day span'),$('.stage .hours')],feedback=$('.feedback')
let active=0,zoom=100,ready=false
function message(msg,error=false){feedback.textContent=msg;feedback.classList.toggle('error',error)}
function draw(after){
 target.forEach((n,i)=>{
 n.textContent=after?draft[i]:source[i];n.classList.toggle('selection',!ready&&active===i)
 if(!ready&&i===active)n.insertAdjacentHTML('beforeend','<i></i>'.repeat(4))
 n.style.color=after?color[i]:'#102955';n.style.fontSize=(i?6.6:10)*(after?font[i]/100:1)+'cqw'
 })
 all('#ready [data-show]').forEach(b=>b.classList.toggle('chosen',Boolean(+b.dataset.show)===after))
}
function select(i){
 if(ready)return
 active=i;message('');$('#replace').value=draft[i];$('#original').value=original[i]
 $('#color').value=color[i];$('#size').textContent=font[i]+'%'
 all('[data-area]').forEach(n=>n.classList.toggle('chosen',+n.dataset.area===i))
 draw(false)
}
target.forEach((n,i)=>n.onclick=()=>select(i))
on('[data-area]','click',e=>select(+e.currentTarget.dataset.area))
act('add',()=>{select(1);message('Both sample areas are selected. Edit the hours here.')})
act('manual',()=>message('Select the day or hours on this example. Freehand selection is not available in the preview.'))
for(let [name,k] of [['minus',-10],['plus',10],['fit',0]])act(name,()=>{zoom=k?Math.min(120,Math.max(70,zoom+k)):100;$('.stage').style.setProperty('--z',zoom/100);$('#zoom').textContent=zoom+'%'})
for(let [name,k] of [['smaller',-5],['larger',5]])act(name,()=>{font[active]=Math.max(65,Math.min(font[active]+k,105));$('#size').textContent=font[active]+'%'})
$('#replace').oninput=e=>{draft[active]=e.target.value;message(draft[active].length>10?'This line may run past the edge. Try a shorter phrase.':'')}
$('#original').oninput=e=>original[active]=e.target.value
$('#color').oninput=e=>color[active]=e.target.value
function result(){
 ready=true;$('#editform').hidden=true;$('#ready').hidden=false;draw(true)
 if(innerWidth<=940)$('.canvas').scrollIntoView()
}
act('generate',()=>{
 let bad=draft.findIndex(a=>!a.trim()||a.length>10)
 if(bad!==-1){select(bad);message('Enter 1 to 10 characters for this example.',true);return}
 let b=$('[data-action=generate]'); b.disabled=true;message('Editing your example…')
 setTimeout(()=>{b.disabled=false;message('');result()},450)
})
on('#ready [data-show]','click',e=>draw(!!+e.currentTarget.dataset.show))
act('edit',()=>{ready=false;$('#ready').hidden=true;$('#editform').hidden=false;select(active)})
act('download',async()=>{
 const c=document.createElement('canvas');c.width=1000;c.height=1240
 const ctx=c.getContext('2d');ctx.scale(2,2);const im=new Image();im.src='assets/market.svg'
 try{await im.decode();ctx.drawImage(im,0,0,500,620);ctx.textAlign='center';ctx.fillStyle='#102955'
 for(const [msg,y,f] of [['Night',87,'italic 610 115px Fraunces'],['MARKET',205,'800 140px Barlow']]){ctx.font=f;ctx.fillText(msg,250,y,460)}
 draft.forEach((m,i)=>{ctx.fillStyle=color[i];ctx.font='800 '+(i?33:50)*font[i]/100+'px "DM Sans"';ctx.fillText(m,250,i?588:540,348)})
 ctx.fillStyle='#102955';ctx.fillRect(112,446,276,30);ctx.fillStyle='white';ctx.font='bold 15px "DM Sans"';ctx.fillText('Photo Text Editor · Example',250,467)
 let a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='night-market-example.png';a.click()
 }catch{show('Download example','<p>Your browser blocked local canvas export. The sample PNG is available below.</p><a download class="btn primary" href="assets/sample-after.png">Download preset example</a>')}
})
let mode=location.hash
if(mode==='#result')result()
if(mode==='#warning')message('Check this wording against the image before you continue.')
if(mode==='#failed')message('We couldn’t finish this edit. No credits were used. Review your selection and try again.',true)
if(mode==='#busy'){message('Rebuilding the background…');$('[data-action=generate]').disabled=true}
if(mode==='#credits'){message('This edit needs 1 credit. Your balance is 0 credits.');$('[data-action=generate]').outerHTML='<a class="btn primary w-full" href="pricing-page.html">View credit options</a>'}
}
