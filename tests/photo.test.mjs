import test from 'node:test'
import assert from 'node:assert/strict'
import {checkArea,reviewRepair} from '../src/edit-state.mjs'
import {assemble,digest} from '../src/model-files.mjs'
import {restore} from '../src/engine.mjs'
import {displayArch,tubeLine} from '../src/photo-lines.mjs'

test('cache reuses only verified chunks and assembles a shorter last part in order',async t=>{
 const memory=new Map(),bytes=new Uint8Array([4,2,6,7,9]),chunks=[bytes.slice(0,3),bytes.slice(3)]
 const descriptor={parts:['0','1'],stride:3,size:5,sha:await digest(bytes),hashes:await Promise.all(chunks.map(digest))}
 const calls=[]
 t.after(()=>{delete globalThis.self})
 globalThis.self={caches:{open:async()=>({
  match:async k=>memory.get(k)?.clone(),
  put:async (k,v)=>memory.set(k,v),
  delete:async k=>memory.delete(k)
 })}}
 t.mock.method(globalThis,'fetch',async url=>{
  calls.push(url)
  if(url.endsWith('0'))await new Promise(r=>setTimeout(r,10))
  return new Response(chunks[Number(url.at(-1))])
 })
 const run=()=>assemble(descriptor,()=>{})
 assert.deepEqual(await run(),bytes)
 assert.deepEqual(await run(),bytes)
 assert.equal(calls.length,2)
 memory.set('/models/0?v='+descriptor.hashes[0],new Response('corrupt'))
 assert.deepEqual(await run(),bytes)
 assert.equal(calls.length,3)
 await assert.rejects(assemble({...descriptor,sha:'invalid'},()=>{}),/integrity/)
})
test('surface repair preserves repeating stripes and untouched pixels',()=>{
 const w=72,h=48,m=new Uint8Array(w*h),data=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  m[i]=+(x>24&&x<48&&y>6&&y<41)
  data.fill(m[i]?0:y%2?210:40,i*4,i*4+3)
  data[i*4+3]=255
 }
 const before=data.slice()
 restore({width:w,height:h,data},{x:0,y:0,w,h,m,photo:true})
 for(let i=0;i<m.length;i++)if(!m[i])assert.equal(data[i*4],before[i*4])
 assert.ok(data[(w*21+35)*4]-data[(w*20+35)*4]>140)
})
test('flag residual ink separately from recognition and surface risk',()=>{
 const b={x:0,y:0,w:6,h:6,bounds:[0,0,6,6],runs:[0,36],solid:2,color:'#0a0a0a',text:'Shop',conf:98}
 const image=v=>({width:6,data:new Uint8ClampedArray(144).fill(v)})
 assert.match(reviewRepair([b],image(10),image(11),'fast'),/leftover/)
 assert.equal(reviewRepair([b],image(10),image(250),'fast'),'')
 assert.match(checkArea({...b,conf:35}),/full word/)
 assert.match(checkArea({...b,texture:99}),/surface pattern/)
 assert.equal(reviewRepair([{...b,texture:99}],image(10),image(250),'lama'),'')
})
test('ordinary straight labels do not acquire neon or arched glyphs',()=>{
 const src={width:480,height:100,data:new Uint8ClampedArray(480*100*4).fill(220)}
 const b={text:'HELLO',w:480,h:100,x:0,y:0,angle:0,color:'#dcdcdc',conf:60,runs:[0,48000]}
 assert.equal(tubeLine(src,[b]),undefined)
 displayArch(src,b)
 assert.equal(b.effect,undefined)
})
