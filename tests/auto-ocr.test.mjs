import test from 'node:test'
import assert from 'node:assert/strict'
import {needsPhoto,combineScans,joinFragments} from '../src/auto-ocr.mjs'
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
test('parallel rotated lines survive overlapping enclosing rectangles',()=>{
 const a={x:180,y:130,w:400,h:340,angle:-35,conf:95,text:'UPPER'}
 const b={...a,x:200,y:300,text:'LOWER'}
 assert.equal(combineScans([],[a,b]).length,2)
 assert.equal(combineScans([],[a,{...a,x:190,y:140}]).length,1)
})
test('a strong text mask with uncertain transcription stays editable without a guessed label',()=>{
 const region={x:50,y:80,w:32,h:174,conf:21,text:'?',density:.22,
  runs:Array.from({length:48},(_,i)=>i*3)}
 const [blank]=combineScans([],[region])
 assert.equal(blank.text,'')
 assert.equal(blank.unread,true)
 assert.equal(blank.runs,region.runs)
 assert.deepEqual(combineScans([],[{...region,density:.04}]),[])
 const read={...region,conf:95,text:'駅前通り'}
 assert.deepEqual(combineScans([read],[region]),[read])
})
test('merge overlapping partial words before deciding a wider quick scan wins',()=>{
 const left={x:10,y:10,w:140,h:54,angle:-4,text:'Daily br',conf:97}
 const right={x:120,y:4,w:105,h:52,angle:-6,text:'bread',conf:99}
 const quick={x:10,y:5,w:215,h:58,text:'Daily broad.',conf:88}
 const [joined]=combineScans([quick],[right,left])
 assert.equal(joined.text,'Daily bread')
 assert.deepEqual([joined.x,joined.y,joined.w,joined.h],[10,4,215,60])
 assert.equal(left.text,'Daily br')
 for(const change of [{y:60},{x:155},{text:'toast'},{angle:24},{conf:40}]){
  assert.equal(joinFragments([left,{...right,...change}]).length,2)
 }
})
test('rebase masks across old row boundaries without painting the gap',()=>{
 const a={x:0,y:1,w:12,h:5,text:'Red t',runs:[10,15]}
 const b={x:10,y:1,w:8,h:5,text:'tea',runs:[0,3,7,10]}
 const [box]=joinFragments([a,b])
 assert.equal(box.text,'Red tea')
 assert.deepEqual(box.runs,[10,13,17,21,28,30])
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
