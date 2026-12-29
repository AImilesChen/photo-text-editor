import fs from 'node:fs'
import {createRequire} from 'node:module'
import sharp from 'sharp'
import {lines,maskFor,restore} from '../src/engine.mjs'
const require=createRequire(import.meta.url)
const manifest=require('./data/manifest.json')
const path='lab/data/'
const overlap=(a,b)=>{
 const area=([l,t,r,d])=>(r-l)*(d-t)
 const inter=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 return inter/(area(a)+area(b)-inter)
}
const norm=x=>x.normalize('NFC').trim().replace(/\s+/g,' ')
if(!process.argv.includes('--report')){
 const tess=require('tesseract.js'),worker=await tess.createWorker('eng',1,{langPath:'node_modules/@tesseract.js-data/eng/4.0.0_best_int',cacheMethod:'none'})
 try{
 const results=[]
 await worker.setParameters({tessedit_pageseg_mode:'11'})
 for(const item of manifest){
 const t=performance.now()
 const {data}=await worker.recognize(path+item.id+'-img.png',{},{blocks:true})
 results.push({id:item.id,ms:Math.round(performance.now()-t),lines:lines(data).map(({x,y,w,h,text,conf})=>({box:[x,y,x+w,y+h],text,conf}))})
 }
 fs.writeFileSync('lab/tesseract.json',JSON.stringify(results,null,2))
 }finally{await worker.terminate()}
}
const metrics={}
for(const engine of ['tesseract','paddle','easy','refined']){
 if(!fs.existsSync('lab/'+engine+'.json'))continue
 const predictions=JSON.parse(fs.readFileSync('lab/'+engine+'.json'))
 const all=manifest.map(item=>{
 const row=predictions.find(x=>x.id===item.id)
 const sorted=row.lines.map(l=>({...l,iou:overlap(l.box,item.box)})).sort((a,b)=>b.iou-a.iou)
 const best=sorted[0]
 const hit=best?.iou>0
 return {group:item.group,ms:row.ms,iou:best?.iou||0,match:hit&&norm(best.text)===norm(item.label),extra:sorted.length-Number(hit)}
 })
 metrics[engine]={}
 for(const group of ['all','clear',...new Set(all.map(x=>x.group))]){
 const a=all.filter(r=>group==='all'||(group==='clear'?!['texture','language'].includes(r.group):r.group===group))
 const ms=a.map(r=>r.ms).sort((a,b)=>a-b)
 metrics[engine][group]={n:a.length,exact:a.filter(r=>r.match).length,extra:a.reduce((s,r)=>s+r.extra,0),meanIoU:+(a.reduce((s,r)=>s+r.iou,0)/a.length).toFixed(3),p50:ms[Math.ceil(.5*a.length)-1],p95:ms[Math.ceil(.95*a.length)-1]}
 }
}
const restoreRows=[]
for(const {id,box:[x,y,r,b]} of manifest){
 const raw=kind=>sharp(path+id+'-'+kind+'.png').ensureAlpha().raw().toBuffer()
 const data=await raw('img'),bg=await raw('bg'),img={data,width:880,height:500},before=Buffer.from(data)
 const patch=maskFor(img,{x,y,w:r-x,h:b-y,grow:1})
 restore(img,patch)
 let pixels=0,absolute=0,count=0,inter=0,union=0,outside=0
 for(let j=0;j<500;j++)for(let i=0;i<880;i++){
 const k=(j*880+i)*4
 const fg=Math.max(...[0,1,2].map(t=>Math.abs(before[k+t]-bg[k+t])))>8
 const mask=i>=patch.x&&j>=patch.y&&i<patch.x+patch.w&&j<patch.y+patch.h&&patch.m[(j-patch.y)*patch.w+i-patch.x]
 if(mask||fg)union++
 if(mask&&fg)inter++
 for(let t=0;t<3;t++){
 if(fg||mask){absolute+=Math.abs(data[k+t]-bg[k+t]);count++}
 if(!mask&&data[k+t]!==before[k+t])outside++
 }
 }
 await sharp(Buffer.from(patch.m.map(a=>a?255:0)),{raw:{width:patch.w,height:patch.h,channels:1}}).extend({left:patch.x,top:patch.y,right:880-patch.w-patch.x,bottom:500-patch.h-patch.y,background:'black'}).png().toFile(path+id+'-mask.png')
 restoreRows.push({id,maskIoU:+(inter/union).toFixed(3),mae:+(absolute/count).toFixed(2),outside})
}
fs.writeFileSync('lab/report.json',JSON.stringify({metrics,restoreRows},null,2))
for(let k in metrics)console.log(k,metrics[k].clear,metrics[k].all)
console.log('repair',restoreRows.filter(x=>x.mae<=3).length,'MAE <= 3, max',Math.max(...restoreRows.map(x=>x.mae)))
