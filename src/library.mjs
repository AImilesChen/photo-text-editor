// One transaction serializes quota checks, source sharing and edits across tabs.
export const ttl=7*86400000, limit=100000000, maxGroups=20
const renderer='pte-2'
let opening
function connection(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const r=indexedDB.open('pte-results',1)
  r.onupgradeneeded=()=>{
   for(const key of ['groups','files','sources','prefs'])r.result.createObjectStore(key)
  }
  r.onerror=()=>reject(r.error)
  r.onsuccess=()=>resolve(r.result)
 }).catch(e=>{opening=null;throw e})
 return opening
}
const read=req=>new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})
async function transaction(owner,run,guard=true){
 if(!owner)throw Error('Sign in first.')
 const db=await connection()
 const tx=db.transaction(['groups','files','sources','prefs'],'readwrite')
 const done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error||Error('Storage unavailable.'))})
 const [groups,files,sources,prefs]=['groups','files','sources','prefs'].map(k=>tx.objectStore(k))
 try{
  const all=await read(groups.getAll()),live=[]
  for(const g of all){
   if(g.created+ttl<=Date.now()){groups.delete(g.key);files.delete(g.key)}
   else live.push(g)
  }
  const references=new Set(live.map(g=>g.source))
  for(const g of all)if(!references.has(g.source))sources.delete(g.source)
  const mine=live.filter(g=>g.owner===owner&&/^[a-f0-9-]{36}$/.test(g.batch)&&g.key===owner+':'+g.batch).sort((a,b)=>b.created-a.created)
  const auto=!!await read(prefs.get(owner))
  if(guard&&window.pteUser?.id!==owner)throw Error('Account changed.')
  const result=await run({groups,files,sources,prefs,mine,live,auto})
  await done
  return result
 }catch(e){try{tx.abort()}catch{}await done.catch(()=>{});throw e}
}
function size(groups){
 const ids=new Set()
 return groups.reduce((n,g)=>{
  const extra=ids.has(g.source)?0:g.sourceSize
  ids.add(g.source)
  return n+g.size+extra
 },0)
}
export const list=owner=>transaction(owner,({mine,auto})=>({items:mine,auto,bytes:size(mine)}))
export const prefer=(owner,enabled)=>transaction(owner,({prefs})=>{prefs.put(enabled,owner)})
export const remove=(owner,batch,forget=false)=>transaction(owner,({mine,groups,files,sources,prefs})=>{
 const keep=new Set(mine.filter(g=>batch&&g.batch!==batch).map(g=>g.source))
 for(const g of mine)if(!batch||g.batch===batch){
  groups.delete(g.key);files.delete(g.key)
  if(!keep.has(g.source))sources.delete(g.source)
 }
 if(forget)prefs.delete(owner)
},!forget)
export const select=(owner,batch,index)=>transaction(owner,({groups,mine})=>{
 const g=mine.find(g=>g.batch===batch)
 if(g&&g.thumbs[index]){g.selected=index;groups.put(g,g.key)}
})
const compress=bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
async function expand(blob){
 const stream=blob.stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8ClampedArray(await new Response(stream).arrayBuffer())
}
const fingerprint=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
export const pixels=ctx=>fingerprint(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data)
function thumb(canvas){
 const c=document.createElement('canvas'),s=Math.min(1,420/Math.max(canvas.width,canvas.height))
 c.width=Math.max(1,Math.round(canvas.width*s));c.height=Math.max(1,Math.round(canvas.height*s))
 c.getContext('2d').drawImage(canvas,0,0,c.width,c.height)
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Thumbnail failed.')),'image/webp',.87))
}
export async function saveGroup(owner,record,enable=false){
 const {batch,created,original,image,versions,selection,repair}=record
 const {width,height}=original
 const key=owner+':'+batch
 const old=await list(owner)
 if(old.items.some(g=>g.key===key))return true
 if(!old.auto&&!enable)return false
 if(created+ttl<=Date.now())throw Error('This edit has expired.')
 const source=owner+':'+await fingerprint(original.data)
 const delta=new Uint8Array(original.data.length)
 for(let i=0;i<delta.length;i++)delta[i]=image.data[i]^original.data[i]
 const [raw,diff]=await Promise.all([compress(original.data),compress(delta)])
 // Preserve exact changed pixels, including fonts rendered differently by
 // a detached canvas. Never store a second full-sized export per version.
 const canvas=document.getElementById('image'),ctx=canvas.getContext('2d')
 const thumbs=[],checks=[],layers=[]
 for(const rows of versions){
  if(canvas.width!==width||canvas.height!==height||window.pteUser?.id!==owner)throw Error('Edit changed.')
  const visible=ctx.getImageData(0,0,width,height)
  let frame,small
  try{
   ctx.putImageData(image,0,0)
   for(const b of rows)if(!b.erase)typeset(ctx,b)
   frame=ctx.getImageData(0,0,width,height)
   small=thumb(canvas)
  }finally{ctx.putImageData(visible,0,0)}
  thumbs.push(await small);checks.push(await fingerprint(frame.data))
  layers.push(await compress(inkLayer(image,frame)))
 }
 const changes=selection.items.filter(b=>b.queued).map(({queued:b})=>({from:b.text,to:b.erase?'Erased':b.value}))
 const details={selection,repair,versions,checks,renderer}
 const meta={owner,batch,created,width,height,source,key,selected:record.selected||0,sourceSize:raw.size,changes,labels:versions.map(v=>v.label||'Result')}
 const g={...meta,thumbs,size:diff.size+layers.reduce((n,b)=>n+b.size,0)+thumbs.reduce((n,b)=>n+b.size,0)+new Blob([JSON.stringify([details,meta])]).size}
 return transaction(owner,({mine,groups,live,sources,files,prefs,auto})=>{
  if(!enable&&!auto)return false
  if(mine.some(v=>v.key===key))return true
  if(mine.length>=maxGroups||size([...live,g])>limit)throw Error('History full. Remove an edit to free space.')
  if(!mine.some(v=>v.source===source))sources.add(raw,source)
  files.add({...details,diff,layers},key);groups.add(g,key)
  if(enable)prefs.put(true,owner)
  return true
 })
}
export async function restore(owner,batch){
 const data=await transaction(owner,async({mine,files,sources})=>{
  const meta=mine.find(v=>v.batch===batch)
  if(!meta)throw Error('Edit no longer available in this browser.')
  const [raw,file]=await Promise.all([read(sources.get(meta.source)),read(files.get(meta.key))])
  if(!raw||file?.renderer!==renderer)throw Error('This older edit cannot be restored.')
  return {...meta,...file,raw}
 })
 const [bytes,delta]=await Promise.all([expand(data.raw),expand(data.diff),prepareFonts()])
 const {width,height,versions,checks}=data
 for(let i=0;i<bytes.length;i++)delta[i]^=bytes[i]
 const original=new ImageData(bytes,width,height),image=new ImageData(delta,width,height)
 const {ctx}=surface(image)
 for(const [i,rows] of versions.entries()){
  rows.layer=await expand(data.layers[i])
  draw(ctx,image,rows)
  if(await pixels(ctx)!==checks[i])throw Error('The original fonts or rendering have changed. Try reopening in the original browser.')
 }
 if(window.pteUser?.id!==owner||Date.now()>=data.created+ttl)throw Error('This edit is unavailable.')
 return {...data,original,image}
}
function surface({width,height}){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 return {canvas,ctx:canvas.getContext('2d',{willReadFrequently:true})}
}
import {prepareFonts} from './font-match.mjs'
import {typeset} from './typography.mjs'
// For each row store the start, end and RGBA data of its changed span.
function inkLayer(base,frame){
 const {width,height}=base
 const src=new Uint32Array(base.data.buffer),out=new Uint32Array(frame.data.buffer)
 const spans=new Uint32Array(height*2)
 let total=spans.length
 for(let y=0;y<height;y++){
  let a=y*width,b=a+width
  while(a<b&&src[a]===out[a])a++
  while(b>a&&src[b-1]===out[b-1])b--
  spans[2*y]=a;spans[2*y+1]=b;total+=b-a
 }
 const layer=new Uint32Array(total)
 layer.set(spans)
 let at=spans.length
 for(let j=0;j<spans.length;j+=2){
  const a=spans[j],b=spans[j+1]
  layer.set(out.subarray(a,b),at);at+=b-a
 }
 return layer
}
export function draw(ctx,image,rows){
 const frame=new ImageData(image.data.slice(),image.width,image.height)
 const data=new Uint32Array(frame.data.buffer),layer=new Uint32Array(rows.layer.buffer)
 let at=2*image.height
 for(let j=0;j<2*image.height;j+=2){
  const a=layer[j],len=layer[j+1]-a
  if(len)data.set(layer.subarray(at,at+len),a)
  at+=len
 }
 ctx.putImageData(frame,0,0)
}
