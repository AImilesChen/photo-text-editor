import {expandGuide} from './tool-guides.mjs'
import sharp from 'sharp'
import {directory,directoryBody,relatedLink,shortcuts,tools} from './tool-catalog.mjs'
const root='https://phototexteditor.net'
export const additions=[
 {
  path:'/remove-text-from-image',scene:9,heading:'Remove Text From an <em>Image</em>',
  title:'Remove Text From an Image Online | Free Text Remover',
  meta:'Erase an old caption or date from a photo. Select the words, refine the mask and fill the background in your browser. Preview the result for free.',
  intro:'Select the words to erase and preview the repaired background before downloading.',
  label:'Remove a caption',hint:'Mark each unwanted line for removal. Other lines stay in place.',
  before:'SUMMER SALE',after:'',example:'Retire a seasonal offer',
  alt:'Illustration of a shop sign with the seasonal sale caption removed',
  detail:'The sale has ended, but the store sign still works. Select just “SUMMER SALE” and keep the store name and border outside the box.',
  steps:['Choose an image and select a line. For a date or a single word, use Manual select and draw a tight box.','Choose Erase. Open Advanced settings and Selection &amp; mask to check the blue overlay. Brush over missed strokes or use the eraser to protect the border.','Choose Add, then Generate image. Open a result and compare Before and After. Zoom in to check the edges before exporting.'],
  limit:'The editor estimates the missing background. Fine patterns and intersecting lines may need a second pass.',
  faq:[['Can I remove more than one line?','Yes. Mark each area separately and generate once. Keep the boxes from overlapping.'],['What if a letter is still visible?','Return to the editor and open Selection & mask. Use Include missed edges for clipped words or expand the mask by one or two pixels for faint outlines.'],['How do I keep a nearby symbol?','Zoom in before selecting the text. Use the mask eraser over the symbol and check that the blue area only covers the unwanted lettering.']]
 },
 {
  path:'/translate-text-in-image',scene:10,heading:'Translate Text in an <em>Image</em>',
  title:'Translate Text in an Image With Your Own Translation',
  meta:'Paste your own translation into a photo or sign. Adjust text direction, font size and line breaks, then export a PNG or JPG in your browser.',
  intro:'Bring your own translation. Fit it into the original design and check the spacing.',
  label:'Place a translation',hint:'You supply the translated words. Adjust the font, direction and line breaks here.',
  before:'OPEN',after:'ABIERTO',example:'Make room for a longer phrase',
  alt:'Illustration of a shop sign with Open changed to Abierto',
  detail:'“OPEN” becomes “ABIERTO” in Spanish. Keep the center of the line in place, then reduce the font size or widen the box until the word fits between the borders.',
  steps:['Select the language of the original image or draw a box by hand. Check the original spelling.','Paste your translation. Use Type & position to adjust spacing or choose a writing direction. Press Enter to start a new line.','Select Generate. Check accents, punctuation and line breaks at full size, then download the image.'],
  limit:'Font coverage depends on your device. If a letter appears as a square, choose a font that supports that language.',
  faq:[['Does this translate the words automatically?','No. The editor places the translation you enter. Check the wording with a speaker of the target language.'],['Can I replace English with Arabic?','Yes. Paste the Arabic text, choose Amiri under Type & position and check the right-to-left direction. Review punctuation and numbers before exporting.'],['Can I change several labels?','Yes. Enter a separate translation for each label. Check that longer phrases do not overlap other labels.']]
 }
]
function metadata(html,p){
 return html
  .replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${root+p.path}">`)
  .replace(/<title>.*?<\/title>/,`<title>${p.title}</title>`)
  .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${p.meta}">`)
  .replace(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${p.title}">`)
  .replace(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${p.meta}">`)
}
export function directoryPage(template){
 const html=template.replace(/<main[\s\S]*?<\/main>/,()=>directoryBody())
  .replace('class="task-page" data-task="2"','class="directory-page"')
 return metadata(html,directory)
}
export async function thumbnails(put){
 for(const t of tools){
  const file=t.image||(t.art==='menu'?'input-'+t.scene+'.png':'home/'+t.art+'-before.webp')
  const image=sharp('.release/web/assets/'+file)
  const thumb=await image.resize(540,298,{position:'centre'}).webp({quality:82}).toBuffer()
  put('assets/tool-'+t.path.slice(1)+'.webp',thumb)
 }
}
function menu(amount){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675">
 <rect width="1200" height="675" fill="#21584c"/>
 <path d="M0 72H1200M0 603H1200" stroke="#94be98" stroke-width="18" stroke-dasharray="16 20"/>
 <rect x="94" y="56" width="1012" height="563" rx="36" fill="#fff2cf"/>
 <rect x="112" y="74" width="976" height="527" rx="24" fill="none" stroke="#c46b40" stroke-width="3"/>
 <g fill="#19493e"><text x="600" y="202" text-anchor="middle" font-size="88" font-family="Georgia,serif" font-weight="bold" font-style="italic">Corner Café</text>
 <path d="M206 241H994" stroke="#c46b40" stroke-width="4"/>
 <g font-family="Arial,sans-serif" font-size="55" font-weight="bold">
 ${[['Espresso','$3.00'],['Oat latte',amount],['Cold brew','$4.75']].map(([name,price],i)=>`<text x="214" y="${337+96*i}">${name}</text><text x="986" y="${337+96*i}" text-anchor="end">${price}</text>`).join('')}
 </g></g></svg>`
}

export async function toolPage(template,p,put){
 const remove=p.scene===9
 const sign=words=>`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="540" viewBox="0 0 900 540">
 <rect width="900" height="540" fill="${remove?'#dce6d8':'#efd8b8'}"/>
 <path d="M300 90L450 -14 600 90" stroke="#664a3b" stroke-width="6" fill="none"/>
 <rect x="69" y="97" width="780" height="390" rx="30" fill="#2d241c" opacity=".16"/>
 <rect x="60" y="84" width="780" height="390" rx="30" fill="${remove?'#173e37':'#75392a'}"/>
 <rect x="78" y="102" width="744" height="354" rx="20" stroke="#f7d99c" stroke-width="3" fill="none"/>
 <g fill="#ffecc1" text-anchor="middle"><text x="450" y="${remove?243:195}" font-family="Georgia,serif" font-size="${remove?82:48}">Fern &amp; Finch</text>
 <path d="M248 278h404" stroke="#f7d99c" stroke-width="2" transform="translate(0 ${remove?0:-48})"/>
 <text x="450" y="${remove?357:365}" font-family="Arial,sans-serif" font-size="${remove?48:90}" font-weight="700" letter-spacing="5">${words}</text></g></svg>`
 const ext=p.mode==='jpeg'?'jpg':'png'
 const asset=side=>'/assets/'+side+'-'+p.scene+'.'+ext
 for(const side of ['input','output']){
  const before=side==='input'
  const image=p.art==='menu'?sharp(Buffer.from(menu(before?'$4.50':'$5.50'))):
   p.art?sharp('examples/home/'+p.art+(before?'-before.webp':'-after.webp')):
   sharp(Buffer.from(sign(before?p.before:p.after)))
  put(asset(side).slice(1),await (ext==='jpg'?image.jpeg({quality:93}):image.png({palette:false})).toBuffer())
 }
 const related=p.related?p.related.map(relatedLink).join(''):relatedLink('replace-text-in-image')
 const extra=`<section class="rowblock article"><div><div class="eyebrow">Illustrative example</div><h2>${p.example}</h2>
 <div class="comparison"><img id="compare-art" width="900" height="${p.art?506:540}" alt="${p.alt}" src="${asset('output')}"><div class="switch"><button data-view="0">Before</button><button class="chosen" data-view="1">After</button></div></div><p class="limit">${p.limit}</p></div>
 <div><h3>${p.label}</h3><p>${p.detail}</p><ol>${p.steps.map(s=>'<li>'+s+'</li>').join('')}</ol></div></section>
 <section class="faq rowblock" id="faq"><div><h2>Common questions</h2></div><div>${p.faq.map(([q,a])=>`<details><summary>${q}<span aria-hidden="true">＋</span></summary><p>${a}</p></details>`).join('')}</div></section>
 <div class="cta"><a class="btn primary" href="#editor">Back to editor ↑</a>${related}<a class="textlink" href="/how-to-edit-text-in-image">Editing guide</a></div>`
 const idle=`<div id="idle"><h2>${p.label}</h2><p>${p.hint}</p><label>Original text<input disabled placeholder="Selected words"></label>${p.scene===10?'<label>Your translation<input disabled placeholder="Paste translated text"></label>':''}<div class="cost">Free in your browser · No sign-up required</div><button disabled class="btn primary w-full">Generate →</button></div>`
 let html=template.replace('data-task="2"','data-task="'+p.scene+'"').replace('data-scene="2"','data-scene="'+p.scene+'"')
  .replace('/assets/coffee.svg',p.art?'/assets/tool-'+p.path.slice(1)+'.webp':asset('input')).replace('Try the café menu','Try the '+(p.sample||'shop sign'))
  .replace('id="try"', 'id="try" data-sample-src="'+asset('input')+'"')
  .replace('id="editor"', 'id="editor"'+(p.mode==='font'?' data-focus="font"':p.mode==='jpeg'?' data-export="jpeg"':''))
  .replace(/<div class="caption">[\s\S]*?<\/div>/,`<div class="caption"><h1>${p.heading}</h1><p>${p.intro}</p></div>`)
  .replace(/<div id="idle">[\s\S]*?(?=<div id="controls")/,idle)
  .replace(/<section class="rowblock article">[\s\S]*?(?=<\/main>)/,()=>extra)
 if(p.upload){
  const preview='/assets/tool-'+p.path.slice(1)+'.webp'
  html=html.replace(/<span class="symbol">[\s\S]*?<\/span><strong class="desktop-help">[\s\S]*?(?=<span class="btn primary">)/,
   '<span class="td-art"><img src="'+preview+'" alt="" width="108" height="60"></span><strong>'+p.upload+'</strong><span class="support td-instruction">'+p.intro+'</span>')
   .replace('<p>'+p.intro+'</p>','')
   .replaceAll(root+'/og-image.png',root+preview)
 }
 html=metadata(html,p)
 if(p.scene===10)html=html.replace('id="wording">New text','id="wording">Your translation').replace('Type the new wording','Paste your translation')
 if(!html.includes(p.example)||!html.includes('data-scene="'+p.scene+'"')||!html.includes(p.heading))throw Error('Incomplete '+p.path)
 return html
}
export function optimize(html,path){
 if(tools.some(t=>t.path===path))html=expandGuide(html,path,tools)
 const url=root+path
 const title=html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;','&')
 const description=html.match(/<meta name="description" content="([^"]+)"/)[1].replaceAll('&amp;','&')
 const site={'@type':'WebSite','@id':root+'/#site',name:'Photo Text Editor',url:root+'/'}
 const page={'@context':'https://schema.org','@type':'WebPage',url,name:title,description,inLanguage:'en',isPartOf:site}
 if(path==='/tools'){
  page['@type']='CollectionPage'
  page.mainEntity={'@type':'ItemList',itemListElement:tools.map((t,i)=>({'@type':'ListItem',position:i+1,name:t.name,url:root+t.path}))}
 }else if(path!=='/pricing')page.mainEntity={'@type':'WebApplication','@id':root+'/#editor',url:root+'/',name:'Photo Text Editor',applicationCategory:'MultimediaApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Canvas',offers:{'@type':'Offer',price:0,priceCurrency:'USD'}}
 if(path!=='/')page.breadcrumb={'@type':'BreadcrumbList',itemListElement:['Photo Text Editor',html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]*>/g,'').replaceAll('&amp;','&')].map((name,i)=>({'@type':'ListItem',position:i+1,name,item:i?url:root+'/'}))}
 const nav='<a href="/tools"'+(path==='/tools'?' aria-current="page"':'')+'>Tools</a>'
 html=html.replace('<nav id="nav">','<nav id="nav">'+nav)
 if(path==='/')html=html.replace('<div id="pv">',shortcuts()+'<div id="pv">')
 const links='<a class="plain" href="/tools">All tools</a><a class="plain" href="/remove-text-from-image">Remove text</a><a class="plain" href="/translate-text-in-image">Place a translation</a>'
 return html.replace(/<script type="application\/ld\+json">.*?<\/script>/,`<script type="application/ld+json">${JSON.stringify(page).replaceAll('<','\\u003c')}</script>`)
 .replace('<div><b>Tools</b>','<div><b>Tools</b>'+links)
 .replace('</head>',`<meta property="og:url" content="${url}"><meta property="og:site_name" content="Photo Text Editor"><meta name="twitter:title" content="${title.replaceAll('&','&amp;')}"><meta name="twitter:description" content="${description.replaceAll('&','&amp;')}"></head>`)
}
