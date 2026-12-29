import test from 'node:test'
import assert from 'node:assert/strict'
import {needsPhoto,combineScans} from '../src/auto-ocr.mjs'
import {createVisionOCR} from '../scripts/google-vision-ocr.mjs'

const image={width:400,height:240,data:new Uint8ClampedArray(400*240*4).fill(255)}
const line={x:12,y:30,w:210,h:36,text:'NEW STOCK',conf:92}
test('local enhancement skips blank, simple and data-saving scans',()=>{
 const data=image.data.slice()
 assert.equal(needsPhoto(image,[]),false)
 data.fill(0,400*40*4,400*65*4)
 for(let i=3;i<data.length;i+=4)data[i]=255
 const sample={...image,data}
 assert.equal(needsPhoto(sample,[line]),false)
 assert.equal(needsPhoto(sample,[]),true)
 assert.equal(needsPhoto(sample,[{...line,conf:48}]),true)
 assert.equal(needsPhoto(sample,[],true),false)
})
test('a complete line replaces fragments, retaining independent captions',()=>{
 const left={...line,text:'NEW',w:80},right={...line,x:100,text:'STOCK',w:120}
 const caption={...line,y:145,text:'Tickets'}
 const quick=[left,right,caption]
 assert.deepEqual(combineScans(quick,[line,{...line,x:13,conf:80}]),[line,caption])
 assert.equal(combineScans(quick,[{...line,conf:50}]),quick)
 assert.deepEqual(combineScans([line],[left]),[line])
})
test('cloud OCR requires an explicit transport, switch and request consent',async()=>{
 let calls=0
 const annotate=async()=>{calls++;return {responses:[{}]}}
 for(const [config,request] of [[{annotate},{consent:true}],[{enabled:true,annotate},{}],[{enabled:true},{consent:true}]]){
  await assert.rejects(createVisionOCR(config)(request),/disabled/)
 }
 assert.equal(calls,0)
})
test('mock Vision response skips page summary and clips word coordinates',async()=>{
 const scan=createVisionOCR({enabled:true,annotate:async body=>{
  assert.deepEqual(body.requests,[{image:{content:'AA=='},features:[{type:'TEXT_DETECTION'}]}])
  const word={description:'文字',boundingPoly:{vertices:[{},{x:30},{x:30,y:10},{y:10}]}}
  return {responses:[{textAnnotations:[word,word,{description:'empty'}]}]}
 }})
 assert.deepEqual(await scan({consent:true,content:'AA==',width:28,height:20}),[{x:0,y:0,w:28,h:10,angle:0,text:'文字'}])
})
