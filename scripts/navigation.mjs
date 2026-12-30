import {tools} from './tool-catalog.mjs'
const paths={
down:'M6 9l6 6 6-6',right:'M5 12h14m-6-6 6 6-6 6',up:'M12 20V4m-6 6 6-6 6 6',angle:'M9 6l6 6-6 6',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
credits:'M15 5c0 3.8-12 3.8-12 0s12-3.8 12 0v4M3 5v10c0 1.6 2.7 3 6 3M3 10c0 1.6 2.7 3 6 3M21 15.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0',
menu:'M3 6h18M3 12h18M3 18h18',x:'M5 5l14 14M19 5 5 19',
edit:'M4 8V4h13v4m-6.5-4v16m-4 0h6M15 16l5-5 2 2-5 5-3 1z',
replace:'M3 7h17l-4-4m4 4-4 4M21 17H4l4 4m-4-4 4-4',
erase:'M4 16a2 2 0 0 1 0-3L14 3a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 20H8zM8 9l7 7m-5 4h11',
languages:'M2 6h12M8 3v3m3 0c-1 6-4 10-9 12m2-9 6 6m1 6 5-12 5 12m-8-4h6',
font:'M3 16 8 4l5 12M5 12h6m10 5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0m-1 3 2 2',
photo:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 18l5-5 3 3 5-6 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
screen:'M3 5h18v12H3zM12 17v4m-5 0h10M7 9h10M7 13h5',
poster:'M5 2h14v20H5zM8 6h8v6H8zM8 16h8M8 19h5',
box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10m-5-17 9 5',
tag:'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
jpg:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h4v3a2 2 0 0 1-4 0',
png:'M5 2h9l5 5v15H5zM14 2v6h5M10 18v-6h2a2 2 0 0 1 0 4h-2',
ai:'M10 4q1 9 9 9-8 0-9 9-1-9-9-9 8 0 9-9zM19 2v6m-3-3h6M19 18v4m-2-2h4',
meme:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 9h.1m7.9 0h.1M8 15q4 5 8 0',
guide:'M3 4q4-2 9 1 5-3 9-1v15q-4-2-9 1-5-3-9-1zM12 5v15',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3M12 17h.01',
shield:'M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5zM8.5 12l2.5 2.5 5-5',
account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2',
logout:'M10 3H4v18h6m-1-9h12l-4-4m4 4-4 4',mail:'M3 5h18v14H3zM3 6l9 7 9-7',
upload:'M12 16V3M6 9l6-6 6 6M3 15v5h18v-5',play:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4z',

layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',

}
function i(name,size=19){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>'}
const groups=[
['Text tools',[['Edit text in image','edit-text-in-image','edit'],['Replace text in image','replace-text-in-image','replace'],['Remove text from image','remove-text-from-image','erase'],['Translate image text','translate-text-in-image','languages'],['Match a font','match-font-in-image','font']]],
['Photos &amp; designs',[['Change text in photo','change-text-in-photo','photo'],['Edit screenshot text','edit-text-in-screenshot','screen'],['Edit poster text','edit-text-in-poster','poster'],['Edit product image text','edit-text-in-product-image','box'],['Edit a price','edit-price-in-image','tag']]],
['More tools',[['Edit text in JPG','edit-text-in-jpg','jpg'],['Edit text in PNG','edit-text-in-png','png'],['Fix AI image text','fix-text-in-ai-image','ai'],['Edit meme text','edit-text-in-meme','meme']]],
['Resources',[['How it works','#how-it-works','play'],['Features','#features','layers'],['Editing guide','how-to-edit-text-in-image','guide'],['FAQ','#faq','help'],['Image privacy','privacy-policy','shield']]]
]

const slugs=groups.slice(0,3).flatMap(([,list])=>list.map(([,slug])=>'/'+slug))
if(new Set(slugs).size!==tools.length||!tools.every(t=>slugs.includes(t.path)))throw Error('Incomplete tool navigation')
const brand='<a class="sn-brand" href="/"><img src="/assets/icon.svg" width="36" height="36" alt="">Photo Text Editor</a>'
const link=([label,slug])=>'<a href="/'+slug+'">'+label+'</a>'
function control(id,label,cls=''){
 return '<button type="button" aria-controls="'+id+'" aria-expanded="false" class="'+cls+'">'+label+i('down',15)+'</button>'
}
function group(n,privacy){
 const [title,list]=groups[n]
 const links=list.map(([label,slug,key])=>{
  const body='<span class="sn-icon">'+i(key)+'</span>'+(key==='guide'?'Photo Text Editor guide':label)
  if(privacy&&key==='shield')return '<button data-info="privacy">'+body+'</button>'
  return link([body,slug])
 }).join('')
 if(n===3)return links
 return '<div class="sn-group sn-g'+n+'">'+control('sn-cat'+n,title+'<small>'+list.length+'</small>','sn-category')+'<div id="sn-cat'+n+'">'+links+'</div></div>'
}
function header(privacy,editor){
 const start='<a class="sn-start" href="'+(editor?'#editor':'/#editor')+'">Get started</a>'
 return `<header id="site-head"><div class="sn-wrap">
 ${brand}
 <nav id="nav" aria-label="Main">
 <div class="sn-member"><a href="/history">${i('history')}History</a><a href="/account">${i('account')}My account</a></div>
 ${control('sn-tools','Tools','sn-toggle')}
 <div class="sn-panel" id="sn-tools" hidden><div class="sn-grid">${[0,1,2].map(n=>group(n)).join('')}</div>
 <div class="sn-strip"><a href="/tools">${i('grid',17)}View all 14 tools ${i('right',17)}</a>
 <div class="sn-art" aria-hidden="true"><span>✦</span>${['edit-text-in-poster','change-text-in-photo','match-font-in-image'].map(slug=>'<img alt="" width="54" height="62" src="/assets/tool-'+slug+'.webp">').join('')}<b>✦</b></div></div></div>
 <a href="/#examples">Examples</a>
 ${control('sn-resources','Resources','sn-toggle')}
 <div class="sn-panel" id="sn-resources" hidden>${group(3,privacy)}</div>
 <a href="/pricing">Pricing</a>
 <button class="sn-member" id="sn-logout">${i('logout')}Sign out</button>${start}
 </nav>
 <div class="sn-actions"><button id="login-open" aria-haspopup="dialog">Sign in</button>${start}
 <button class="hamb" aria-label="Menu" aria-expanded="false" aria-controls="nav">${i('menu',23)}${i('x',23)}</button></div>
 </div><div class="sn-shade" hidden></div></header>`
}
function footer(description){
 const columns=groups.map(([title,items],n)=>{
 const rows=n===3?[['All tools','tools'],['Pricing','pricing'],...items.slice(0,4)]:items
 return '<div class="sn-column">'+control('sn-foot'+n,title)+'<div id="sn-foot'+n+'">'+rows.map(link).join('')+'</div></div>'
 }).join('')
 return `<footer id="site-foot"><div class="sn-wrap"><div class="sn-footgrid">
 <div class="sn-id">${brand}<p>${description}</p><a href="mailto:support@phototexteditor.net">${i('mail',16)}support@phototexteditor.net</a><div style="display:flex;gap:14px;margin-top:12px;font-size:13px"><button id="sn-feedback" type="button">Feedback</button><button id="sn-stats" type="button">Analytics choices</button></div></div>
 ${columns}</div><div class="sn-legal"><span>© ${new Date().getUTCFullYear()} Photo Text Editor</span><div role="navigation" aria-label="Legal"><a href="/privacy-policy">Privacy Policy</a><a href="/terms-of-service">Terms of Service</a><a href="/refund-policy">Refund Policy</a><a href="/refund-policy#cancel">Cancellation</a><a href="/terms-of-service#acceptable-use">Permitted use</a></div><button id="sn-top" aria-label="Back to top">${i('up',18)}</button></div></div></footer>`
}
export function navigation(html,files,name){
 const current=slugs.includes('/'+name.slice(0,-5))
 const title=html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]*>/g,'')
 const description=current?title.replace(/\b(?!AI\b|JPG\b|PNG\b)[A-Z][a-z]*/g,(word,index)=>index?word.toLowerCase():word)+' online.':'Edit, replace and remove text in images while keeping the original style.'
 const renderFooter=()=>footer(description)
 const asset=ext=>'/assets/navigation.'+ext+'?v='+files['assets/navigation.'+ext].slice(0,12)
 if(!html.includes('<header>'))throw Error('Missing site header')
 const layout=html.replace(/<header>[\s\S]*?<\/header>/,()=>header(html.includes('id="dialogbody"'),html.includes('id="editor"')))
 return (layout.includes('<footer>')?layout.replace(/<footer>[\s\S]*?<\/footer>/,renderFooter):layout.replace('</body>',()=>renderFooter()+'</body>'))
  .replace('</head>',`<link rel="stylesheet" href="${asset('css')}"><script type="module" src="${asset('mjs')}"></script></head>`)
}
