// Keep local OCR backends and test accounts out of the public Worker assets.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {policies,legalPage,footerLinks} from './legal-pages.mjs'
import {browserModels} from './browser-models.mjs'
import {directory,specialty,tools} from './tool-catalog.mjs'
import {additions,toolPage,optimize,directoryPage,thumbnails} from './tool-pages.mjs'
import {navigation} from './navigation.mjs'
import {planView} from '../src/pricing.mjs'
import {editImagePage} from './edit-image.mjs'
import {home} from './homepage.mjs'
import {configureTool} from './tool-modes.mjs'
const out='.release/web/',root='https://phototexteditor.net'
const pages=JSON.parse(fs.readFileSync('design-handoff/source/pages.json')).slice(0,9)
const get=name=>fs.readFileSync('dist/'+name,'utf8')
const files={}
function put(name,data){
 if(name.endsWith('.html')&&name!=='admin.html')data=navigation(data,files,name)
 if(name.endsWith('.html')&&data.includes('href="/tools"'))data=data.replace('</head>','<link rel="stylesheet" href="/assets/tool-directory.css?v='+files['assets/tool-directory.css'].slice(0,12)+'"></head>')
 if(name.endsWith('.html'))data=data.toString().replaceAll('No sign-up required','Sign in to download').replaceAll('Edit and download your image without an account or payment.','Edit for free. Sign in to download.').replace(/\/assets\/(google|home)\.(mjs|css)"/g,(_,asset,ext)=>'/assets/'+asset+'.'+ext+'?v='+files['assets/'+asset+'.'+ext].slice(0,12)+'"')
 if(!/^[\w./-]+$/.test(name)||name.includes('..'))throw Error(name)
 if(/\.(?:html|m?js|css|json)$/i.test(name)&&/\/api\/(?:local|repair|ocr|fal)\b|\bfal\.run\b|FAL_KEY|FAL_EDIT_ENABLED|offline-fixture/i.test(data.toString()))
  throw Error('Private integration in public asset '+name)
 fs.mkdirSync(path.dirname(out+name),{recursive:true})
 fs.writeFileSync(out+name,data)
 files[name]=createHash('sha256').update(data).digest('hex')
}
const copy=name=>put(name,fs.readFileSync('dist/'+name))
const enhanced=browserModels(put)
copy('assets/quick-lines.mjs')
copy('assets/results.mjs')
copy('assets/display-type.mjs')
copy('assets/auto-ocr.mjs')
copy('assets/cloud-ocr.mjs')
if(!enhanced)copy('assets/photo-lines.mjs')
for(const name of ['favicon.ico','og-image.png'])copy(name)
for(const d of ['ocr','assets/fonts','assets']){
 for(const f of fs.readdirSync('dist/'+d).sort()){
  if(d==='assets'&&!/^(?:(?:app|design|lettering|tailwind|tasks|workbench)\.css|(?:edit-state|engine|font-match|read-line|repair-worker|typography)\.mjs|(?:lucide|tailwind)-LICENSE\.txt|(?:input|output)-\d+\.png|(?:icon|book|cat|coffee|interface|logo|market|peach)\.svg|(?:favicon-\d+|apple-touch-icon|grain|og-image|sample-after)\.png)$/.test(f))continue
  if(d==='assets/fonts'&&!/^[a-z0-9-]+(?:\.woff2|-LICENSE\.txt)$/.test(f))continue
  if(d==='ocr'&&!/^(?:[a-z_]+\.traineddata\.gz|LICENSE(?:\.md)?|(?:tesseract|worker)\.min\.js(?:\.LICENSE\.txt)?|tesseract-core[-a-z]+\.wasm\.js)$/.test(f))continue
  copy(d+'/'+f)
 }
}
// Remove the previous build's generated callback asset before checking the allowlist.
const obsolete=out+'assets/auth-result.mjs'
if(fs.existsSync(obsolete))fs.unlinkSync(obsolete)
for(const asset of ['navigation.css','navigation.mjs','google.css','billing-client.mjs','member.css','tool-directory.css'])put('assets/'+asset,fs.readFileSync('src/'+asset))
const accountDialog=fs.readFileSync('src/google.html','utf8')
put('assets/legal.css',fs.readFileSync('src/legal.css'))
const legalLinks='<a href="/terms-of-service" target="_blank" rel="noopener">Terms of Service</a> and <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>'
const fontModule="'./font-match.mjs?v="+files['assets/font-match.mjs'].slice(0,12)+"'"
put('assets/typography.mjs',get('assets/typography.mjs').replace("'./font-match.mjs'",fontModule)
 .replace("'./display-type.mjs'","'./display-type.mjs?v="+files['assets/display-type.mjs'].slice(0,12)+"'"))
const engineModule="'./engine.mjs?v="+files['assets/engine.mjs'].slice(0,12)+"'"
put('assets/repair-worker.mjs',get('assets/repair-worker.mjs').replace("'./engine.mjs'",engineModule))
const versioned=s=>s.replace("'./billing-client.mjs'","'./billing-client.mjs?v="+files['assets/billing-client.mjs'].slice(0,12)+"'")
const readSource=name=>fs.readFileSync('src/'+name,'utf8')
const mod=name=>"'./"+name+".mjs?v="+files['assets/'+name+'.mjs'].slice(0,12)+"'"
put('assets/library.mjs',readSource('library.mjs').replace("'./font-match.mjs'",fontModule).replace("'./typography.mjs'",mod('typography')))
for(const name of ['google','member'])put('assets/'+name+'.mjs',versioned(readSource(name+'.mjs'))
 .replace("'./library.mjs'",mod('library')).replace("'./results.mjs'",mod('results')))
const pricing=readSource('pricing.html')
const symbols=pricing.match(/<g id="clouds"[^]*?<\/g>/)[0]+['balloon','parcel','coin'].map(id=>pricing.match(new RegExp('<symbol id="'+id+'"[^]*?</symbol>'))[0]).join('')
for(const [route,title] of [['account','My account'],['history','History & results']]){
 const fields={title,symbols,css:files['assets/member.css'].slice(0,12),js:files['assets/member.mjs'].slice(0,12),login:accountDialog}
 put(route+'.html',readSource('member.html').replace(/{{(\w+)}}/g,(_,key)=>fields[key]))
}
let app=versioned(get('assets/app.mjs'))
 .replace("'./engine.mjs'",engineModule)
 .replace("'./edit-state.mjs'","'./edit-state.mjs?v="+files['assets/edit-state.mjs'].slice(0,12)+"'")
 .replace("'/assets/repair-worker.mjs'","'/assets/repair-worker.mjs?v="+files['assets/repair-worker.mjs'].slice(0,12)+"'")
 .replace("'./font-match.mjs'",fontModule)
 .replace("'./typography.mjs'","'./typography.mjs?v="+files['assets/typography.mjs'].slice(0,12)+"'")
 .replace("'./cloud-ocr.mjs'","'./cloud-ocr.mjs?v="+files['assets/cloud-ocr.mjs'].slice(0,12)+"'")
 .replace("'./auto-ocr.mjs'","'./auto-ocr.mjs?v="+files['assets/auto-ocr.mjs'].slice(0,12)+"'")
 .replace("'./results.mjs'",`'./results.mjs?v=${files['assets/results.mjs'].slice(0,12)}'`)
 .replace("'./quick-lines.mjs'",`'./quick-lines.mjs?v=${files['assets/quick-lines.mjs'].slice(0,12)}'`)
 .replace("id('dialogbody').append(p)",`id('dialogbody').append(p)
 if(title==='Image privacy'||title==='Use your own images')id('dialogbody').insertAdjacentHTML('beforeend','<p class="notice-links">${legalLinks}</p>')`)
 .replace(/ privacy:\[.*\n/," privacy:['Image privacy','Cloud scanning asks first. If allowed, uploads on this page send a copy to Google Cloud Vision for text recognition. Choose Keep images local to scan on your device instead. Editing and export stay in your browser. Your browser requests the website and language files from Cloudflare. Clear the image or close this tab to discard the draft. If you enable device history, remove saved copies in History.'],\n")
 .replace(/ refund:\[.*\n/,'\n')
 .replace(/const capabilities=fetch[\s\S]*?(?=const message=)/,'')
 .replace(/if\(backend==='local'\)\{[\s\S]*?\}else\{\n if\(!window.Tesseract/,'{\n if(!window.Tesseract')
 .replace("createWorker('eng',1","createWorker(backend,1")
 .replace('Nothing leaves this computer.','Local editing')
 .replace('Finding text on this computer…','Finding text in your browser…')
 .replace(/ const controller=new AbortController\(\);setBusy\(controller\)\n const mask=new ImageData[\s\S]*?(?=\n\}\nfunction review)/," throw Error('Unknown repair mode')")
if(/\/api\/|LaMa|local server|development build|backend='local'/.test(app))throw Error('Local dependency in public script')
if(enhanced){
 app="import {inference} from './browser-inference.mjs'\n"+app
  .replace("const photoScan=null","const photoScan=inference")
  .replace("let boxes\n {\n if(!window.Tesseract",`let boxes
 if(backend==='photo'){
  try{
   boxes=await inference(new ImageData(original.data.slice(),c.width,c.height),null,setBusy,message)
  }catch{
   if(job===seq)message('Photo OCR unavailable. Try a language scan or draw a box.')
   return
  }
 }else{
 if(!window.Tesseract`)
  .replace("throw Error('Unknown repair mode')","return inference(image,changes,setBusy,message)")
  .replace('},60000)','},backend===\'photo\'?180000:60000)')
  .replace("},90000)","},id('repair').value==='lama'?240000:90000)")
 if(!app.includes('const photoScan=inference')||!app.includes('boxes=await inference')||!app.includes('return inference(image'))throw Error('Missing browser engine')
}
app=app.replace('.slice(0,100-items.length)','.slice(0,Math.max(0,96-items.length))')
put('assets/app.mjs',app)
put('assets/app.css',get('assets/app.css')+'\n#dialogbody .notice-links{font-size:14px;color:#435169}#dialogbody .notice-links a{color:#1743c9;text-decoration:underline;text-underline-offset:2px}dialog{max-height:92dvh;overflow:auto}\n')
const languages=get('index.html').match(/id="lang">([^]*?)<\/select>/)[1]
const photoMode=enhanced?'<option value="photo">Photo OCR · multilingual (71 MB)</option>':''
const scanModes=languages+photoMode+'<option value="manual">Manual</option>'
let shell
for(const [i,page] of pages.entries()){
 const file=i?page.path.slice(1)+'.html':'index.html'
 let s=get(file)
 .replace(/<dialog id="identity"[\s\S]*?<\/dialog>/,'')
 .replace(/<link rel="stylesheet" href="\/assets\/account.css"><script[^>]*><\/script>/,'')
 .replace(/<button class="signin" id="sign-in"[\s\S]*?(?=<button class="hamb")/,'<button class="signin" data-info="privacy">Image privacy</button><button class="btn ink" id="login-open" aria-haspopup="dialog">Sign in</button>')
 .replace('noindex,nofollow','index,follow')
 .replaceAll('/pricing#credits','/pricing')
 .replace(/<label>Background repair<select id="repair">.*?<\/select><\/label>/,enhanced?'<label>Background repair<select id="repair"><option value="fast">Quick · browser</option><option id="deep" value="lama">LaMa · detailed (209 MB)</option></select></label><p class="hint">For textured surfaces, try LaMa. First use downloads 209 MB, plus the browser engine if needed. Best on desktop.</p>':'<input id="repair" type="hidden" value="fast">')
 .replace('Local test · No credits or payment','Free browser edition')
 .replace(/(<select id="detector"[^>]*>)[^]*?<\/select>/,(_,open)=>open+scanModes+'</select>')
 .replace('Local development · No credits used','No sign-up required')
 .replace('/assets/app.mjs"',`/assets/app.mjs?v=${files['assets/app.mjs'].slice(0,12)}"`)
 .replace('/assets/app.css"',`/assets/app.css?v=${files['assets/app.css'].slice(0,12)}"`)
 .replace('Local development · No cloud processing or payments','© Photo Text Editor · Browser edition')
 .replace('Images stay on this computer.','Free to edit')
 .replace('<b>Local mode</b><button data-info="privacy">Image privacy</button><button data-info="usage">Permitted use</button>','<b>Privacy &amp; use</b>'+footerLinks+'<button data-info="usage">Permitted use</button>')
 .replace('In this build, recognition and editing run on your computer.','Recognition and editing run in your browser.')
 .replace('Local testing is free. No account, credits or payment are required.','Edit and download your image without an account or payment.')
 .replace('Local testing uses no credits.','This is free in the browser edition.')
 .replace(/Compare plans|See credit costs/g,'How free editing works')
 .replace(/, review the cost, and/g,' and').replace(/(?:Check|Review) the cost and generate/g,'Select Generate')
 .replaceAll('Review the cost, then select Generate.','Select Generate.')
 .replaceAll('Review the cost before you select Generate.','Check your selection before you select Generate.')
 .replaceAll('Review both changes and the cost.','Review both changes.')
 .replaceAll('Check the cost before generating again.','Check the mask before generating again.')
 .replace('Check the new cost before you generate again. Downloading the same result again doesn’t cost another credit.','Check the new result before unlocking it.')
 .replace('Check the download preview, including any watermark.','Check the preview before downloading.')
 .replaceAll('A standard edit covers both changes','You can make both changes together')
 .replaceAll('one standard edit','one edit')
 // The policies still use the editor's shared navigation and footer.
 if(i===1)s=s.replace(/<main[\s\S]*?<\/main>/,'<main></main>')
 .replace(/Photo Text Editor Pricing \| Credit Packs (?:&amp;|&) Subscriptions/g,'Photo Text Editor Pricing | Free Browser Edition')
 .replaceAll('Compare one-time credit packs, monthly plans, and annual subscriptions. See what one edit costs, when credits arrive, and how renewal works.','Edit text in images for free with browser-based recognition, font controls and PNG or JPG downloads.')
 if(/\/api\/|account\.mjs|Local development|noindex|data-plan|LaMa · this computer|id="identity"|Local test|credit packs|the cost|one credit/i.test(s))throw Error('Unresolved local copy '+file)
 if(!s.includes(footerLinks))throw Error('Missing policies in '+file)
 s=s.replace('</head>','<link rel="stylesheet" href="/assets/google.css"><script type="module" src="/assets/google.mjs"></script></head>').replace('</body>',accountDialog+'</body>')
 if(!s.includes('id="login-open"')||!s.includes('id="login-box"'))throw Error('Missing login')
 if(i===1){
  shell=s
  for(const ext of ['css','mjs'])put('assets/pricing.'+ext,versioned(fs.readFileSync('src/pricing.'+ext,'utf8')))
  const data={...planView(1),packs:planView(0).cards,accountDialog,css:files['assets/pricing.css'].slice(0,12),js:files['assets/pricing.mjs'].slice(0,12)}
  s=fs.readFileSync('src/pricing.html','utf8').replace(/{{(\w+)}}/g,(_,key)=>{
   if(!Object.hasOwn(data,key))throw Error('Unexpected pricing field '+key)
   return data[key]
  })
  if(/noindex| on\w+=|data:image|{{/.test(s)||!s.includes('id="login-box"'))throw Error('Invalid public pricing page')
 }
 if(i===2)put('tools.html',optimize(directoryPage(s),directory.path))
 if(i===2)for(const extra of [...additions,...specialty]){
  const scene=await toolPage(s,extra,put)
  put(extra.path.slice(1)+'.html',configureTool(editImagePage(optimize(scene,extra.path),put,files,true),extra.path))
 }
 const html=optimize(i===0?home(s,put):s,page.path)
 put(file,tools.some(t=>t.path===page.path)?configureTool(editImagePage(html,put,files,page.path!=='/edit-text-in-image'),page.path):html)
}
await thumbnails(put)
for(const ext of ['css','mjs'])put('assets/admin.'+ext,readSource('admin.'+ext))
put('admin.html',readSource('admin.html').replace(/admin\.(css|mjs)"/g,(_,ext)=>'admin.'+ext+'?v='+files['assets/admin.'+ext].slice(0,12)+'"'))
pages.push(...additions,...specialty,directory)
for(const page of policies)put(page.path.slice(1)+'.html',legalPage(page,shell,root))
put('robots.txt','User-agent: *\nAllow: /\nSitemap: '+root+'/sitemap.xml\n')
put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...pages,...policies].map(p=>'<url><loc>'+root+p.path+'</loc></url>').join('')+'</urlset>')
put('_headers',`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'self' blob: data:; font-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:
/ocr/*
  Cache-Control: public, max-age=86400
/models/*
  Cache-Control: public, max-age=86400
/models/index.json
  Cache-Control: no-cache
`)
for(const f of fs.readdirSync(out,{recursive:true}))if(fs.statSync(out+f).isFile()&&!Object.hasOwn(files,f.replaceAll('\\','/')))throw Error('Unexpected public file '+f)
const json=JSON.stringify(files,null,2)
fs.writeFileSync('.release/hashes.json',json)
console.log('Public files',Object.keys(files).length,'SHA256',createHash('sha256').update(json).digest('hex'))
