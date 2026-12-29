// Only immutable, public binaries are cached. No image buffers or OCR results.
const cacheName='pte-models-v1'
let store
async function cache(){
 try{return await (store??=self.caches.open(cacheName))}catch{return null}
}
export async function digest(data){
 const hash=await crypto.subtle.digest('SHA-256',data)
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}
export async function binary(name,sha){
 const url='/models/'+name
 const db=sha?await cache():null
 const key=url+'?v='+sha
 if(db){
  try{
   const saved=await db.match(key)
   if(saved){
    const bytes=await saved.arrayBuffer()
    if(await digest(bytes)===sha)return bytes
    await db.delete(key)
   }
  }catch{ /* Storage can be blocked or evicted by the browser. */ }
 }
 for(let attempt=0;attempt<2;attempt++){
  try{
   const res=await fetch(url,{cache:attempt?'reload':'default'})
   if(!res.ok)throw Error('Model download failed')
   const bytes=await res.arrayBuffer()
   if(sha&&await digest(bytes)!==sha)throw Error('Invalid model file')
   if(db)try{await db.put(key,new Response(bytes))}catch{ /* Quota is optional. */ }
   return bytes
  }catch(e){if(attempt)throw e}
 }
}
// Bounded concurrency avoids holding a second complete copy of a large model.
export async function assemble(entry,progress){
 const {parts,size,sha,hashes,stride}=entry
 const output=new Uint8Array(size)
 let next=0,loaded=0
 async function load(){
  while(next<parts.length){
   const i=next++
   const bytes=await binary(parts[i],hashes?.[i])
   output.set(new Uint8Array(bytes),stride?i*stride:loaded)
   loaded+=bytes.byteLength
   progress(loaded,size)
  }
 }
 await Promise.all(Array.from({length:stride?Math.min(3,parts.length):1},load))
 if(loaded!==size||await digest(output)!==sha)throw Error('Model integrity check failed')
 return output
}
