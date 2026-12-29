import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
const models={
 det:['ch_PP-OCRv4_det_infer.onnx','d2a7720d45a54257208b1e13e36a8479894cb74155a5efe29462512d42f49da9'],
 v4:['ch_PP-OCRv4_rec_infer.onnx','48fc40f24f6d2a207a2b1091d3437eb3cc3eb6b676dc3ef9c37384005483683b'],
 multi:['PP-OCRv6_rec_small.onnx','6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884'],
 kor:['korean_PP-OCRv5_rec_mobile.onnx','cd6e2ea50f6943ca7271eb8c56a877a5a90720b7047fe9c41a2e541a25773c9b'],
 ara:['arabic_PP-OCRv5_rec_mobile.onnx','c1192e632d0baa9146ae5b756a0e635e3dc63c1733737ebfd1629e87144e9295'],
 lama:['lama_fp32.onnx','1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6']
}
export function browserModels(put){
 const root=path.resolve(process.env.PTE_MODEL_ROOT||'.')
 const cache=path.join(root,'.cache')
 if(!fs.existsSync(path.join(cache,models.multi[0]))){
  if(process.env.PTE_MODEL_ROOT)throw Error('Missing model files')
  return false
 }
 const win=process.platform==='win32'
 const python=process.env.PYTHON||path.join(root,win?'.venv/Scripts/python.exe':'.venv/bin/python')
 const index={}
 for(const [key,[file,sha]] of Object.entries(models)){
  const local=path.join(cache,file)
  const modelPath=fs.existsSync(local)?local:path.join(root,'.venv/Lib/site-packages/rapidocr_onnxruntime/models',file)
  const data=fs.readFileSync(modelPath)
  if(createHash('sha256').update(data).digest('hex')!==sha)throw Error('Unexpected model '+file)
  const parts=[],hashes=[],chunk=20*1024*1024
  for(let pos=0;pos<data.length;pos+=chunk){
   const name=key+'-'+sha.slice(0,12)+'-'+parts.length+'.bin'
   put('models/'+name,data.subarray(pos,pos+chunk))
   hashes.push(createHash('sha256').update(data.subarray(pos,pos+chunk)).digest('hex'))
   parts.push(name)
  }
  const entry=index[key]={parts,size:data.length,sha,hashes,stride:chunk}
  if(key!=='det'&&key!=='lama'){
   const result=spawnSync(python,['-c','import sys,json,onnxruntime as ort; m=ort.InferenceSession(sys.argv[1],providers=["CPUExecutionProvider"]); a=[""]+m.get_modelmeta().custom_metadata_map["character"].splitlines()+[" "]; assert len(a)==m.get_outputs()[0].shape[-1]; print(json.dumps(a))',modelPath],{windowsHide:true})
   if(result.status!==0)throw Error('Cannot extract embedded character dictionary for '+key)
   entry.dictionary=key+'-'+sha.slice(0,12)+'.json'
   put('models/'+entry.dictionary,result.stdout)
  }
 }
 for(const name of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.wasm','ort-wasm-simd-threaded.mjs']){
  const data=fs.readFileSync('node_modules/onnxruntime-web/dist/'+name)
  put('models/'+name,data)
  if(name.endsWith('.wasm'))index.runtime={name,sha:createHash('sha256').update(data).digest('hex')}
 }
 for(const name of ['ort','rapidocr','apache'])put('models/'+name+'.txt',fs.readFileSync('licenses/'+name+'.txt'))
 put('models/NOTICE.txt',fs.readFileSync('licenses/NOTICE.txt'))
 put('models/index.json',JSON.stringify(index))
 for(const f of ['vision-worker.mjs','photo-lines.mjs','browser-inference.mjs','model-files.mjs'])put('assets/'+f,fs.readFileSync('src/'+f))
 return true
}
