import sharp from 'sharp'
const root='https://phototexteditor.net'
export const additions=[
 {
  path:'/remove-text-from-image',scene:9,heading:'Remove Text From an <em>Image</em>',
  title:'Remove Text From an Image Online | Free Text Remover',
  meta:'Erase an old caption or date from a photo. Select the words, refine the mask and fill the background in your browser. Download a PNG or JPG for free.',
  intro:'Select the words to erase and preview the repaired background before downloading.',
  label:'Remove a caption',hint:'Mark each unwanted line for removal. Other lines stay in place.',
  before:'SUMMER SALE',after:'',example:'Retire a seasonal offer',
  alt:'Illustration of a shop sign with the seasonal sale caption removed',
  detail:'The sale has ended, but the store sign still works. Select just “SUMMER SALE” and keep the store name and border outside the box.',
  steps:['Choose an image and select a line. For a date or a single word, use Manual select and draw a tight box.','Select Remove text in this area. Open Selection & mask to check the blue overlay. Brush over missed strokes or use the eraser to protect the border.','Select Generate and compare Before and After. Zoom in to check the edges before exporting.'],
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
 for(const [side,words] of [['input',p.before],['output',p.after]]){
  put('assets/'+side+'-'+p.scene+'.png',await sharp(Buffer.from(sign(words))).png().toBuffer())
 }
 const extra=`<section class="rowblock article"><div><div class="eyebrow">Illustrative example</div><h2>${p.example}</h2>
 <div class="comparison"><img id="compare-art" width="900" height="540" alt="${p.alt}" src="/assets/output-${p.scene}.png"><div class="switch"><button data-view="0">Before</button><button class="chosen" data-view="1">After</button></div></div><p class="limit">${p.limit}</p></div>
 <div><h3>${p.label}</h3><p>${p.detail}</p><ol>${p.steps.map(s=>'<li>'+s+'</li>').join('')}</ol></div></section>
 <section class="faq rowblock" id="faq"><div><h2>Common questions</h2></div><div>${p.faq.map(([q,a])=>`<details><summary>${q}<span aria-hidden="true">＋</span></summary><p>${a}</p></details>`).join('')}</div></section>
 <div class="cta"><a class="btn primary" href="#editor">Back to editor ↑</a><a class="textlink" href="/replace-text-in-image">Replace several labels</a><a class="textlink" href="/how-to-edit-text-in-image">Editing guide</a></div>`
 const idle=`<div id="idle"><h2>${p.label}</h2><p>${p.hint}</p><label>Original text<input disabled placeholder="Selected words"></label>${remove?'':'<label>Your translation<input disabled placeholder="Paste translated text"></label>'}<div class="cost">Free in your browser · No sign-up required</div><button disabled class="btn primary w-full">Generate →</button></div>`
 let html=template.replace('data-task="2"','data-task="'+p.scene+'"').replace('data-scene="2"','data-scene="'+p.scene+'"')
  .replace('/assets/coffee.svg','/assets/input-'+p.scene+'.png').replace('Try the café menu','Try the shop sign')
  .replace(/<div class="caption">[\s\S]*?<\/div>/,`<div class="caption"><h1>${p.heading}</h1><p>${p.intro}</p></div>`)
  .replace(/<div id="idle">[\s\S]*?(?=<div id="controls")/,idle)
  .replace(/<section class="rowblock article">[\s\S]*?(?=<\/main>)/,extra)
  .replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${root+p.path}">`)
  .replace(/<title>.*?<\/title>/,`<title>${p.title}</title>`)
  .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${p.meta}">`)
  .replace(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${p.title}">`)
  .replace(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${p.meta}">`)
 if(!remove)html=html.replace('id="wording">New text','id="wording">Your translation').replace('Type the new wording','Paste your translation')
 if(!html.includes(p.example)||!html.includes('data-scene="'+p.scene+'"')||!html.includes(p.heading))throw Error('Incomplete '+p.path)
 return html
}
export function optimize(html,path){
 const url=root+path
 const title=html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;','&')
 const description=html.match(/<meta name="description" content="([^"]+)"/)[1].replaceAll('&amp;','&')
 const site={'@type':'WebSite','@id':root+'/#site',name:'Photo Text Editor',url:root+'/'}
 const page={'@context':'https://schema.org','@type':'WebPage',url,name:title,description,inLanguage:'en',isPartOf:site}
 if(path!=='/pricing')page.mainEntity={'@type':'WebApplication','@id':root+'/#editor',url:root+'/',name:'Photo Text Editor',applicationCategory:'MultimediaApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Canvas',offers:{'@type':'Offer',price:0,priceCurrency:'USD'}}
 if(path!=='/')page.breadcrumb={'@type':'BreadcrumbList',itemListElement:['Photo Text Editor',html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]*>/g,'').replaceAll('&amp;','&')].map((name,i)=>({'@type':'ListItem',position:i+1,name,item:i?url:root+'/'}))}
 const links='<a class="plain" href="/remove-text-from-image">Remove text</a><a class="plain" href="/translate-text-in-image">Place a translation</a>'
 const shortcuts=path==='/'?'<div class="tool-links shell"><a href="/replace-text-in-image">Replace multiple words</a><a href="/remove-text-from-image">Remove text</a><a href="/translate-text-in-image">Add your translation</a></div>':''
 return html.replace(/<script type="application\/ld\+json">.*?<\/script>/,`<script type="application/ld+json">${JSON.stringify(page).replaceAll('<','\\u003c')}</script>`)
 .replace('<div><b>Tools</b>','<div><b>Tools</b>'+links)
 .replace('</section>','</section>'+shortcuts)
 .replace('</head>',`<meta property="og:url" content="${url}"><meta property="og:site_name" content="Photo Text Editor"><meta name="twitter:title" content="${title.replaceAll('&','&amp;')}"><meta name="twitter:description" content="${description.replaceAll('&','&amp;')}"></head>`)
}
