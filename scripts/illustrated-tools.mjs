import {fixes} from './lesson-checks.mjs'
import {searchCopy} from './search-copy.mjs'
import {lessons} from './tool-lessons.mjs'
import fs from 'node:fs'
import {tools} from './tool-catalog.mjs'

// Secondary examples use the original files, including the JPG export exercise.
const pairs={
 3:['Lemon','Peach','Fruit label'],4:['Save','Save draft','Project dialog'],
 5:['Pier Hall','Harbor Assembly Hall','Event poster'],6:['BOKS','BOOKS','Bookstore'],
 7:['Time to answer emails','The cat called dibs','Cat meme'],
 9:['SUMMER SALE','1 area','Storefront'],10:['OPEN','ABIERTO','Shop sign'],
 11:['Emma','Luna','Place card'],12:['$4.50','$5.50','Café menu'],
 13:['Disco','Groove','Record sleeve'],14:['Mint','Sage','Soap label'],
 15:['Sunset','Golden','Mountain print'],16:['Page views','New visitors','Report']
}
const img=(src,alt='',lazy=true)=>`<img src="${src}" alt="${alt}" decoding="async"${lazy?' loading="lazy"':''}>`
const url=(id,after=false)=>'/assets/lessons/'+id+(after?'-after.':'-before.')+(id===15?'jpg':[4,16].includes(id)?'png':'webp')
const example=(src,label)=>`<button class="link" data-artwork="lesson" data-sample data-sample-src="${src}">${label} →</button>`
const marker='<b aria-hidden="true"></b>'
function articles(section,first){
 const items=Array.from(section.matchAll(/<div><h3>(.*?)<\/h3>([\s\S]*?)<\/div>/g))
 if(!items.length)throw Error('Missing guide text')
 return items.map(([,name,copy],k)=>`<details${first&&!k?' open':''}><summary>${name}${marker}</summary><div>${copy}</div></details>`).join('')
}
export function lessonTemplate(html,parts,put){
 const id=Number(html.match(/data-task="(\d+)"/)[1])
 const [name,from,to,headline,,box,explain,inspect,s1,s2,s3,a,b]=lessons[id]
 const [old,next,subject]=pairs[id]
 const [intro,drop,under,base]=parts
 const heading=html.match(/<h1>(.*?)<\/h1>/)[1]
 const sample='/assets/input-'+id+(id===15?'.jpg':'.png')
 const output=sample.replace('input-','output-')
 const first=url(id),last=url(id,true)
 for(const src of [first,last]){
  const file=src.slice(1)
  put(file,fs.readFileSync(file.replace('assets/lessons/','examples/tool-lessons/')))
 }
 const slug=html.match(/<link rel="canonical" href="https:\/\/phototexteditor\.net\/([a-z-]+)"/)[1]
 const thumb='/assets/tool-'+slug+'.webp'
 const copy=searchCopy['/'+slug]
 const {action:phrase,term}=copy
 const choices=[[first,name],[sample,subject],[url(a[0]),a[1]],[url(b[0]),b[1]]]
 const samples=choices.map(([src,label],i)=>`<button ${i===1?'id="try" data-scene="'+id+'"':''} data-sample data-artwork="lesson" data-sample-src="${src}" title="${label}">${img(i===1?thumb:src,label,false)}</button>`).join('')
 const upload=drop.replace('/assets/edit-text/book-before.webp',first).replace('/assets/edit-text/card-before.webp',url(a[0]))
 .replace(/(<span>Try a sample<\/span>)[\s\S]*?<\/button>\s*<\/div>/,(_,title)=>title+samples+'</div>')
 const original=html.match(/<section class="rowblock article">([\s\S]*?)<\/section>/)[1]
 const limit=original.match(/<p class="limit">(.*?)<\/p>/)[1]
 const note=original.match(/<\/p><\/div>\s*<div><h3>.*?<\/h3>([\s\S]*?)<ol>/)[1].replace(/<h3>.*?<\/h3>/g,'')
 const steps=[...original.matchAll(/<li>(.*?)<\/li>/gs)].map(m=>m[1])
 const [reading,tips]=html.split('<div class="td-reading">')[1].split('</section>')
 const faq=html.match(/<section class="faq rowblock" id="faq">[\s\S]*?<\/section>/)[0]
 .match(/<details>[\s\S]*?<\/details>/g).join('').replace(/<svg[\s\S]*?<\/svg>|<span aria-hidden="true">＋<\/span>/g,marker)
 const related=Array.from(html.split('<section class="td-related">')[1].split('</section>')[0].matchAll(/href="([^"]+)"/g),([,path])=>{
  const tool=tools.find(t=>t.path===path)
  return `<a href="${path}">${img('/assets/tool-'+path.slice(1)+'.webp')}<span>${searchCopy[tool.path].term}</span><span aria-hidden="true">↗</span></a>`
 }).join('')
 const compare=base.slice(base.indexOf('<div id="et-compare"'),base.indexOf('<div class="et-caption">'))
 .replace(/<img [^>]+>\s*<img [^>]+>/,()=>img(last,'After · '+to,false)+img(first,'Before · '+from,false).replace('<img','<img class="before"'))
 .replace('value="46"','value="50"')
 const [left,top,width,height]=box
 const scale=Math.min(2.6,86/width)
 const center=value=>Math.max(50/scale,Math.min(100-50/scale,value))
 const focus=`style="--x:${center(left+width/2)}%;--y:${center(top+height/2)}%;--focus:${scale}"`
 const guide=`<div class="et-design lesson" id="et-guide">
 <section class="wrap et-pair space" id="examples">
 <div class="description"><div class="kicker">${term} · Before &amp; after</div><h2>${headline}</h2>
 <p>${explain}</p><div class="chips" aria-label="Image comparison" role="group">
 <button data-view="0" aria-pressed="false">Before</button><button data-view="2" aria-pressed="true">Compare</button><button data-view="1" aria-pressed="false">After</button></div></div>
 <div>${compare}<div class="et-caption"><span>Sample edit · Drag to compare</span>${example(first,'Try this image')}</div></div>
 </section>
 <div class="band"><section class="wrap space article" id="how-it-works">
 <div class="center"><div class="kicker">Step by step · ${subject}</div><h2>How to ${phrase}</h2><div class="lesson-lead"><p>${copy.lesson}</p>${note}</div></div>
 <ol class="et-steps">${steps.map((text,i)=>`<li>
 <div class="drawing">${i===1?`<div class="mock"><small>Original text</small><span>${old}</span><small>${id===9?'Action':id===10?'Your translation':'New text'}</small><div><span>${next}<i></i></span><b>${id===9?'Remove Text':'Add +'}</b></div></div>`:
 `<div class="pick">${img(i?output:sample,(i?'After · '+next:'Before · '+old))}<strong>${i?'After':'Before'}</strong></div>`}</div>
 <h3><b>${i+1}</b>${[s1,s2,s3][i]}</h3><p>${text}</p></li>`).join('')}</ol>
 <div class="center">${example(sample,'Practice with this image')}</div></section></div>
 <section class="wrap space" id="features"><div class="kicker">Details to check</div>
 <h2>${reading.match(/<h2>(.*?)<\/h2>/)[1]}</h2>
 <div class="et-pair lesson-view">
 <figure ${focus}><button class="lens" aria-pressed="false" aria-label="Zoom in on the edited area">
 ${img(last,name+' with the edit applied')}<i style="left:${left}%;top:${top}%;width:${width}%;height:${height}%"></i>
 <span>Zoom in ＋</span></button><figcaption>Look closely · ${name}</figcaption></figure>
 <div class="lesson-notes">${articles(reading,true)}</div></div>
 <div class="takeaway"><h3>What to look for</h3><p>${copy.detail}</p><p>${inspect}</p><p>${limit}</p></div></section>
 <div class="warm"><section class="wrap space" id="cases"><div class="kicker">More samples</div><h2>${copy.heading}</h2>
 <p class="practice-intro">${copy.practice}</p>\n <div class="practice">${[a,b].map(([num,label,description])=>`<article>
 <button class="work-sample" data-sample data-artwork="lesson" data-sample-src="${url(num)}">${img(url(num),lessons[num][0])}<span>Try this image →</span></button>
 <h3>${label}</h3><p>${description}</p></article>`).join('')}</div></section></div>
 <section class="wrap space et-faq" id="techniques"><div><div class="kicker">Editor controls</div><h2>${copy.tip}</h2>
 <a class="link" href="#editor">${id===6?'Fix AI text above':'Back to '+term} ↑</a></div>
 <div class="lesson-notes">${articles(tips,false)}</div></section>
 ${fixes(id,copy.diagnosis)}
 <section class="wrap space et-faq" id="faq">${base.split('id="faq">')[1].split('<details>')[0].replace(/<h2>.*?<\/h2>/,'<h2>'+term+' FAQ</h2>')}${faq}</div></section>
 <section class="wrap space" id="more"><div class="line"><h2>Related tools</h2><a class="link" href="/tools">All tools →</a></div>
 <div class="et-steps related td-related">${related}</div></section>
 <div class="wrap end">${img(first)}${img(url(b[0]))}<h2>${id===6?'Fix AI text in your artwork':'Try the '+term}</h2>
 <button class="blue upload">Upload image ↑</button></div></div>`
 if(steps.length!==3||!guide.includes('id="et-compare"')||!upload.includes('id="try"'))throw Error('Invalid lesson '+id)
 return [intro.replace(/<h1>.*?<\/h1>/,'<h1>'+heading+'</h1>').replace(/<p>.*?<\/p>/,'<p>'+copy.lead+'</p>'),upload,under,guide]
}
