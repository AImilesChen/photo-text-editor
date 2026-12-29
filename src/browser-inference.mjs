// Keep only the selected engine resident. Pixels never leave the browser.
let worker,kind,idle
function release(){
 clearTimeout(idle)
 worker?.terminate()
 worker=null
}
export function inference(image,changes,setBusy,message,auto=false){
 const task=changes?'repair':'scan'
 if(kind!==task)release()
 clearTimeout(idle)
 kind=task
 worker??=new Worker('/assets/vision-worker.mjs',{type:'module'})
 return new Promise((resolve,reject)=>{
  const fail=()=>{release();reject(Error('Browser processing unavailable'))}
  setBusy({abort:fail})
  worker.onerror=worker.onmessageerror=fail
  worker.onmessage=({data})=>{
   if(data.message){message(data.message);return}
   if(data.failed)return fail()
   worker.onmessage=worker.onmessageerror=worker.onerror=null
   idle=setTimeout(release,task==='repair'?20000:60000)
   resolve(changes?data.image:data.boxes)
  }
  worker.postMessage({image,changes,auto},[image.data.buffer])
 })
}
