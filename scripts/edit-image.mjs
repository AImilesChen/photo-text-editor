import fs from 'node:fs'

// Keep upload, privacy, editing and export inside the shared editor.
export function editImagePage(html,put,files){
 const [intro,upload,below,guide]=fs.readFileSync('src/edit-image.html','utf8').split(/<!-- (?:upload|below|content) -->/)
 const media='examples/edit-text/'
 for(const name of fs.readdirSync(media)){
  if(/^[a-z]+-(before|after)\.webp$/.test(name))put('assets/edit-text/'+name,fs.readFileSync(media+name))
 }
 const resource=ext=>{
  const path='assets/edit-image.'+ext
  put(path,fs.readFileSync('src/edit-image.'+ext))
  return '/'+path+'?v='+files[path].slice(0,12)
 }
 const start=html.indexOf('<section class="rowblock article">')
 const end=html.indexOf('</main>',start)
 if(start<0||end<0||!guide)throw Error('Missing image guide or editor template')
 const page=(html.slice(0,start)+guide+html.slice(end))
  .replace('<main class="shell">','<main class="shell et-page">')
  .replace('<section id="editor" class="empty">',s=>s+intro)
  .replace(/(<div class="rail">)<div class="caption">[\s\S]*?<\/button>/,'$1')
  .replace(/<div class="uploader">[\s\S]*?(?=<div id="viewport")/,()=>'<div class="uploader">'+upload+'</div>')
  .replace(/<div class="strip">[\s\S]*?<\/div>/,()=>below)
  .replace('</head>',`<link rel="stylesheet" href="${resource('css')}"><script type="module" src="${resource('mjs')}"></script></head>`)
 if(!page.includes('class="shell et-page"')||!page.includes('id="drop"')||!page.includes('id="file"')||page.match(/<h1\b/g)?.length!==1)throw Error('Invalid editor markup')
 return page
}
