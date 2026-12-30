import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'
import {tools} from '../scripts/tool-catalog.mjs'
import fs from 'node:fs'
const site='https://phototexteditor.net'
const local=!process.argv.includes('--live')
const prod=local?fs.readFileSync('.release/web/sitemap.xml','utf8'):await (await fetch(site+'/sitemap.xml')).text()
const b=await launch()
try{
const pages=await Promise.all(tools.map(async ({path})=>{

const r=local?null:await fetch(site+path)
if(r&&(!r.ok||r.url!==site+path))throw Error(path)
const html=local?fs.readFileSync('.release/web'+path+'.html','utf8'):await r.text()
const p=await b.newPage({javaScriptEnabled:false})
await p.route('**/*',r=>r.abort())
await p.setContent(html)
const obj=await p.evaluate(({path,site})=>{
const $=sel=>document.querySelector(sel),all=sel=>Array.from(document.querySelectorAll(sel))
const getText=root=>{
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),a=[]
 while(w.nextNode())if(!w.currentNode.parentElement.closest('style,script,noscript,svg'))a.push(w.currentNode.nodeValue)
 return a.join(' ').replace(/\s+/g,' ').trim()
}
const words=t=>(t.match(/[A-Za-z]+(?:['’\-][a-zA-Z]+)*/g)||[]).length
const h=getText($('h1'))
// The illustrated template has a long guide and a separate interactive workspace.
// Count the same editorial regions as the preview, excluding inactive controls and account dialogs.
const guide=$('main #et-guide')
const body=guide?all('main .et-design').map(getText).join(' '):getText(document.body)
const copy=guide?getText(guide):all('main .article,main .td-reading,main #faq').map(getText).join(' ')
const count=(s,k)=>(s.match(new RegExp('\\b'+k+'\\b','gi'))||[]).length
const stats=(s,k)=>[words(s),count(s,k),(100*count(s,k)/words(s)).toFixed(2)+'%']
const meta=$('meta[name=description]').content
return {h,full:stats(body,h),copy:stats(copy,h),related:all('.td-related a').map(a=>a.getAttribute('href')),h2:all('main h2').length,FAQ:all('#faq details').length,head:[all('h1').length,document.title,meta.length,$('link[rel=canonical]')?.getAttribute('href')===site+path,$('meta[name=robots]')?.content,!!$('script[type="application/ld+json"]')],meta}
},{path,site})
await p.close()
return {path,local,inProd:prod.includes('<loc>'+site+path+'</loc>'),...obj}
}))
const paths=new Set(tools.map(t=>t.path))
for(const o of pages){
 console.log(o.path,o.full.join('/'),o.copy.join('/'),o.FAQ,o.h2,o.related.length)
 assert.ok(o.full[0]>=1800&&o.full[0]<=2500&&o.copy[0]>=1200,o.path)
 for(const [words,count] of [o.full,o.copy]) assert.ok(count/words>=0.01&&count/words<=0.03,o.path)
 assert.ok(o.inProd&&o.head[0]===1&&o.head[3]&&o.head[4]==='index,follow'&&o.head[5],o.path)
 assert.ok(o.FAQ>=8&&o.FAQ<=12,o.path)
 assert.ok(o.related.length>=4&&o.related.length<=6&&new Set(o.related).size===o.related.length,o.path)
 for(const link of o.related)assert.ok(link!==o.path&&paths.has(link),link)
}
for(const field of [o=>o.h,o=>o.head[1],o=>o.meta])assert.equal(new Set(pages.map(field)).size,14)
const csv=process.argv.find(s=>s.endsWith('.csv'))
if(csv){
 const cols=['页面','主词（完整 H1）','页面英文词数（图文版不含共享控件）','主词次数','整页密度','案例指南与FAQ词数','正文主词次数','正文密度','FAQ数量','相关工具数','H1数量','标题','描述长度','规范链接正确','robots','有结构化数据','描述']
 const rows=pages.map(o=>[o.local?o.path:site+o.path,o.h,...o.full,...o.copy,o.FAQ,o.related.length,...o.head,o.meta])
 fs.writeFileSync(csv,'\uFEFF'+[cols,...rows].map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(',')).join('\r\n'))
}
}finally{await b.close()}
