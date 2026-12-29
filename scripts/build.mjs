import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {launch} from '../lab/fixtures.mjs'
const read=p=>fs.readFileSync(p,'utf8'),write=(p,d)=>fs.writeFileSync('dist/'+p,d)
const pages=JSON.parse(read('design-handoff/source/pages.json')).slice(0,9)
const root='https://phototexteditor.net'
for(let d of ['dist','dist/assets','dist/ocr'])fs.mkdirSync(d,{recursive:true})
const copy=(src,dest)=>fs.cpSync(src,'dist/'+dest,{recursive:true})
for(let name of fs.readdirSync('design-handoff/assets')){
 if(name==='fonts'||/\.(css|txt|ico|png|svg)$/.test(name))copy('design-handoff/assets/'+name,'assets/'+name)
}
for(const name of ['favicon.ico','og-image.png'])copy('design-handoff/assets/'+name,name)
for(const name of fs.readdirSync('src'))if(/\.(mjs|css)$/.test(name))copy('src/'+name,'assets/'+name)
for(const n of ['tesseract.min.js','worker.min.js','worker.min.js.LICENSE.txt','tesseract.min.js.LICENSE.txt'])copy('node_modules/tesseract.js/dist/'+n,'ocr/'+n)
for(const name of fs.readdirSync('node_modules/tesseract.js-core'))if(name.endsWith('-lstm.wasm.js')||name==='LICENSE')copy('node_modules/tesseract.js-core/'+name,'ocr/'+name)
copy('node_modules/tesseract.js/LICENSE.md','ocr/LICENSE.md')
for(const lang of ['eng','jpn','chi_tra','chi_sim','ara','kor','fra','tur','spa','deu']){
 copy('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz','ocr/'+lang+'.traineddata.gz')
}
let faces=''
for(const family of ['great-vibes','pacifico','bebas-neue','oswald','caveat','lobster','lora','amiri','special-elite']){
 const dir='node_modules/@fontsource/'+family+'/'
 copy(dir+'LICENSE','assets/fonts/'+family+'-LICENSE.txt')
 for(const subset of ['latin-ext','latin','arabic']){
  const file=dir+subset+'-400.css'
  if(!fs.existsSync(file))continue
  faces+=read(file).replaceAll(/\.\/files\/([\w-]+\.woff2)/g,(_,name)=>{
   copy(dir+'files/'+name,'assets/fonts/'+name)
   return '/assets/fonts/'+name
  })+'\n'
 }
}
write('assets/lettering.css',faces)
const browser=await launch()
try{
const p=await browser.newPage({viewport:{width:1366,height:900}})
for(const [i,page] of pages.entries()){
 const source='design-handoff/'+page.file
 let s=read(source)
 if(i!==1){
 const panel=read('src/panel.html'),idle=s.slice(s.indexOf('<div id="idle">'),s.indexOf('<div id="editform"'))
 if(!idle||!s.includes('<div class="uploader">'))throw Error(page.file)
 const a=s.indexOf('</div>',s.indexOf('<button id="try">'))+6,b=s.indexOf('</section>',a)+10
 if(a<10||b<a)throw Error('Invalid editor template')
 s=s.slice(0,a)+panel.replace('<!--IDLE-->',idle)+s.slice(b)
 s=s.replace(/1 credit per standard edit[^<]+/,'Select a region, type your changes and compare before downloading.')
 .replace('id="try"',`id="try" data-scene="${i}"`)
 // Keep the home headline above the workspace. Tool pages use compact rail titles.
 const caption=s.match(/<div class="caption">[\s\S]*?<\/div>/)?.[0]
 const sample=s.match(/<button id="try"[\s\S]*?<\/button>/)?.[0]
 if(!caption||!sample||!s.includes('<div class="rail">'))throw Error('Missing upload controls on '+page.path)
 if(i!==0)s=s.replace(caption,'')
 s=s.replace(sample,'').replace('<div class="rail">',()=>'<div class="rail">'+(i===0?'':caption)+sample)
 s=s.replace('JPG, PNG or WebP</span>','JPG, PNG or WebP · Up to 8 MB</span>')
 if(i===0||i===8){
 if(i===0){
 await p.goto(pathToFileURL(path.resolve('design-handoff/landing.html')).href)
 await p.evaluate(()=>document.fonts.ready)
 await p.locator('.example .pair').evaluate(el=>{el.style.setProperty('--pos','100%');el.querySelector('.split').hidden=true;el.querySelector('.split').remove()})
 await p.locator('.example .old .paper').screenshot({path:'dist/assets/input-0.png'})
 }
 if(i===8)copy('dist/assets/input-0.png','assets/input-8.png')
 }else{
 await p.goto(pathToFileURL(path.resolve(source)).href)
 await p.evaluate(()=>window.sceneReady)
 for(const n of [0,1]){
 await p.click('[data-view="'+n+'"]')
 const url=await p.locator('#compare-art').evaluate(c=>c.toDataURL())
 write('assets/'+(n?'output-':'input-')+i+'.png',Buffer.from(url.split(',')[1],'base64'))
 }
 s=s.replace(/<canvas id="compare-art".*?<\/canvas>/,`<img id="compare-art" width="600" alt="Illustrative layout example" src="/assets/output-${i}.png">`)
 }
 }else{
 s=s.replace(/<button [^>]*data-plan="[^"]+"[^>]*>.*?<\/button>/g,'<button disabled class="btn outlinebtn w-full">Not on sale yet</button>')
 .replace('<section class="pricing">','<section class="pricing"><p class="eyebrow">Proposed plans · Checkout is disabled</p>')
 }
 for(const target of pages)s=s.replaceAll('href="'+target.file,'href="'+target.path)
 const title=i===0?'Photo Text Editor | Edit, Replace & Remove Text in Images':page.title
 const description=i===0?'Edit existing text in photos, posters and screenshots for free. Detect words or draw a box, match the lettering and export PNG or JPG in your browser.':page.meta
 s=s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'')
 .replace(/<title>.*?<\/title>/,'<title>'+title.replaceAll('&','&amp;')+'</title>')
 .replace(/<meta property="og:title" content="[^"]*">/,'<meta property="og:title" content="'+title.replaceAll('&','&amp;')+'">')
 .replaceAll(page.meta,description).replaceAll('Edit Text in Images With AI','Edit Existing Text in Images')
 .replace(/(["'])assets\//g,'$1/assets/')
 .replace(/<button data-note="Sign in".*?<\/button><button[^>]+data-note="Create account".*?<\/button>/,'<button class="signin" id="sign-in" aria-haspopup="dialog">Sign in</button><button class="btn ink account" id="sign-up" aria-haspopup="dialog">Create account</button>')
 .replace(/<button data-note="Contact support".*?<\/button>/,'<a class="plain" href="/how-to-edit-text-in-image">Editing guide</a>')
 .replace(/<div><b>Legal<\/b>.*?<\/div>/,'<div><b>Local mode</b><button data-info="privacy">Image privacy</button><button data-info="usage">Permitted use</button></div>')
 .replace('data-note="Refunds and cancellations"', 'data-info="refund"')
 .replace(/Offline design preview.*?<\/a>/,'Local development · No cloud processing or payments')
 .replace('<div id="message"></div>','<div id="dialogbody"></div>')
 .replace(/Photo Text Editor uses fal\.ai[^<]+/g,'In this build, recognition and editing run on your computer. Clear the image to discard the current work.')
 .replace(/Try one standard edit without a card[^<]+/g,'Local testing is free. No account, credits or payment are required.')
 .replace('A standard edit costs one credit for the whole image.','Local testing uses no credits.')
 .replace('AI fills in the background','The editor fills in the background')
 .replace('Editing example','Illustrative example')
 .replaceAll('Confirm your upload and choose a highlighted word.','Choose a highlighted word or draw a box around it.')
 .replaceAll('Select Upload image, review the processing notice, and confirm.','Select Upload image and choose your file. Text detection starts automatically.')
 .replaceAll('Choose a photo and confirm the upload.','Choose a photo to start editing.')
 .replace('</head>',`<link rel="stylesheet" href="/assets/app.css"><link rel="stylesheet" href="/assets/lettering.css"><script type="module" src="/assets/app.mjs"></script><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:title,url:root+page.path,description})}</script></head>`)
 s=s.replace('</head>','<link rel="stylesheet" href="/assets/account.css"><script type="module" src="/assets/account.mjs"></script></head>')
    .replace('</body>',read('src/account.html')+'</body>')
 if(!s.includes('id="sign-in"')||!s.includes('id="identity"'))throw Error('Missing account entry on '+page.path)
 if(s.includes('data-note=')||s.includes('href="#"')||/href="[^"]+\.html/.test(s))throw Error('Unresolved control '+page.path)
 write(i===0?'index.html':page.path.slice(1)+'.html',s)
}
}finally{await browser.close()}
write('robots.txt','User-agent: *\nDisallow: /\n')
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>')
console.log('Built 9 local pages. Indexing, analytics and payments disabled. Accounts local only.')
