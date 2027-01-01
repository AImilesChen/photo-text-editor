import assert from 'node:assert/strict'
import {launch} from '../lab/fixtures.mjs'
import {tools} from '../scripts/tool-catalog.mjs'
import {searchCopy} from '../scripts/search-copy.mjs'
import fs from 'node:fs'
const site='https://phototexteditor.net'
const local=!process.argv.includes('--live')
const prod=local?fs.readFileSync('.release/web/sitemap.xml','utf8'):await (await fetch(site+'/sitemap.xml')).text()
const b=await launch()
try{
const pages=[]
for(const {path} of [{path:'/'},...tools]){
const {term,action,support}=searchCopy[path]

const r=local?null:await fetch(site+path)
if(r&&(!r.ok||r.url!==site+path))throw Error(path)
const html=local?fs.readFileSync('.release/web'+(path==='/'?'/index':path)+'.html','utf8'):await r.text()
const p=await b.newPage({javaScriptEnabled:false})
await p.route('**/*',r=>r.abort())
await p.setContent(html)
const inspect=()=>p.evaluate(({path,site,term,action,support})=>{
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
const body=guide?all('main .et-design').map(getText).join(' '):getText($('main .caption'))+' '+getText($('#pv'))
const copy=getText(guide||$('#pv'))
const count=(s,k)=>(s.match(new RegExp('\\b'+k+'\\b','gi'))||[]).length
const stats=(s,k)=>[words(s),count(s,k),(100*count(s,k)/words(s)).toFixed(2)+'%']
const pageText=getText(document.body)
const meta=$('meta[name=description]').content
const terms=[term,action,support].filter(Boolean)
const themes=terms.map(t=>RegExp.escape(t)).sort((a,b)=>b.length-a.length)
const family=stats(pageText,'(?:'+themes.join('|')+')')
const research={action,support,family,actionStats:action&&stats(pageText,action),supportStats:support&&stats(pageText,support),
 position:[document.title,meta,getText($('.et-hero')||$('h1')),getText($('#faq'))].map(s=>count(s,term))}
const schema=JSON.parse($('script[type="application/ld+json"]').textContent)
const headings=all('main h1,main h2').map(getText)
const mentions=headings.some(heading=>count(heading,term)>0)
const aligned=schema.url===site+path&&schema.name===document.title&&schema.description===meta&&
 $('meta[property="og:title"]').content===document.title&&$('meta[name="twitter:description"]').content===meta
return {research,term,mentions,aligned,whole:stats(pageText,term),siteBrand:stats(pageText,'Photo Text Editor'),intent:stats(body,term),brand:stats(body,'Photo Text Editor'),h,full:stats(body,h),copy:stats(copy,h),related:all('.td-related a').map(a=>a.getAttribute('href')),h2:all('main h2').length,FAQ:all('#faq details').length,head:[all('h1').length,document.title,meta.length,$('link[rel=canonical]')?.getAttribute('href')===site+path,$('meta[name=robots]')?.content,!!$('script[type="application/ld+json"]')],meta}
},{path,site,term,action,support})
const obj=await inspect()
const baseline=process.argv.find(arg=>arg.startsWith('--baseline='))
if(baseline&&path!=='/'){
 await p.setContent(fs.readFileSync(baseline.slice(11)+path+'.html','utf8'))
 const prev=await inspect()
 obj.previous=prev.whole
 obj.prevFamily=prev.research.family
 assert.ok(obj.whole[1]>prev.whole[1]&&obj.whole[0]>=prev.whole[0]*0.98,path)
}
await p.close()
pages.push({path,local,inProd:prod.includes('<loc>'+site+path+'</loc>'),...obj})
}
const paths=new Set(tools.map(t=>t.path))
for(const o of pages){
 console.log(o.path,o.term,o.intent.join('/'),'H1',o.full[1],'brand',o.brand[1])
 assert.ok(o.full[0]>=1800&&o.full[0]<=(o.path==='/'?3000:2500)&&o.copy[0]>=1200,o.path)
 // Report exact H1 density, but use meaningful phrases and placement as acceptance criteria.
 assert.ok(o.mentions&&o.aligned&&o.term.split(' ').length===3&&o.intent[1]>=3&&o.brand[1]>=3,o.path)
 assert.ok(o.full[1]>=2&&o.copy[1]>=1&&o.full[1]/o.full[0]<=0.03,o.path)
 assert.ok(o.inProd&&o.head[0]===1&&o.head[3]&&o.head[4]==='index,follow'&&o.head[5],o.path)
 if(o.path==='/'){
  assert.equal(o.FAQ,16)
  assert.ok(o.whole[1]/o.whole[0]>=0.01&&o.whole[1]/o.whole[0]<=0.03)
  continue
 }
 const {position,actionStats,supportStats,family}=o.research
 assert.ok(position.every(Boolean)&&o.intent[1]>=10&&o.whole[1]/o.whole[0]<=0.015,o.path+' placement '+position)
 assert.ok(actionStats[1]>=3&&supportStats[1]>=1,o.path+' intent '+actionStats+' '+supportStats)
 console.log('  Full document',o.whole.join('/'),'topic',family.slice(1).join('/'))
 assert.ok(o.FAQ>=8&&o.FAQ<=12,o.path)
 assert.ok(o.related.length>=4&&o.related.length<=6&&new Set(o.related).size===o.related.length,o.path)
 for(const link of o.related)assert.ok(link!==o.path&&paths.has(link),link)
}
for(const field of [o=>o.term,o=>o.h,o=>o.head[1],o=>o.meta])assert.equal(new Set(pages.map(field)).size,15)
const csv=process.argv.find(s=>s.endsWith('.csv'))
if(csv){
 const cols=['页面','三词目标','整页英文词数','整页三词次数','整页三词密度','整页品牌次数','整页品牌密度','图文三词次数','图文三词密度','图文品牌次数','图文品牌密度','完整 H1','页面英文词数（图文版不含共享控件）','H1 次数','H1 密度','案例指南与FAQ词数','正文主词次数','正文密度','FAQ数量','相关工具数','H1数量','标题','描述长度','规范链接正确','robots','有结构化数据' ,'描述','完整动作词','整页动作次数','整页动作密度','辅助短语','辅助次数','辅助密度','三组非重叠总次数','三组总密度（非单词组密度）','旧版英文词数','旧版同一三词次数','旧版同一三词密度','旧版三组总次数','旧版三组总密度']
 const rows=pages.map(o=>[o.local?o.path:site+o.path,o.term,...o.whole,...o.siteBrand.slice(1),...o.intent.slice(1),...o.brand.slice(1),o.h,...o.full,...o.copy,o.FAQ,o.related.length,...o.head,o.meta,
 o.research.action,...(o.research.actionStats?.slice(1)||['','']),o.research.support,...(o.research.supportStats?.slice(1)||['','']),
 ...o.research.family.slice(1),...(o.previous||['','','']),...(o.prevFamily?.slice(1)||['',''])])
 fs.writeFileSync(csv,'\uFEFF'+[cols,...rows].map(row=>row.map(c=>'"'+String(c??'').replaceAll('"','""')+'"').join(',')).join('\r\n'))
}
}finally{await b.close()}
