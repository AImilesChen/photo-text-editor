import {test} from 'node:test'
import assert from 'node:assert/strict'
import {quickLines,signCandidates,signStrip} from '../src/quick-lines.mjs'

const image={width:420,height:160,data:new Uint8ClampedArray(420*160*4)}
const line=(text,x,y=30,conf=90)=>({text,x,y,w:text.length*20,h:42,conf})

test('nearby display fragments form one title in reading order',()=>{
 const boxes=[line('DAY',141),line('SUN',10),line('NY',72)]
 const {visible}=quickLines(boxes,image)
 assert.deepEqual(visible.map(b=>b.text),['DAY','SUN','NY'])
 boxes[0].x=114
 const result=quickLines(boxes,image)
 assert.equal(result.visible[0].text,'SUNNYDAY')
 assert.equal(result.visible[0].w,164)
})
test('separate labels, dates and different rows remain editable',()=>{
 const list=[line('WEST',10),line('MARKET',155),line('FRIDAY',10,84),line('12',185,84,60),line('茶',255,84,70)]
 assert.deepEqual(quickLines(list,image).visible,list)
})
test('uncertain OCR remains available separately without taking focus',()=>{
 const uncertain=[line('/',4),line('::',72),line('up',120,40,50),line('AZ',2,100,10),line('2 A',0,40,45)]
 const word=line('London',190)
 assert.deepEqual(quickLines([...uncertain,word],image),{visible:[word],uncertain})
})

test('a split display heading is selectable as a line without isolated portrait noise',()=>{
 const first={x:15,y:65,w:143,h:58,text:'NORTH',conf:91}
 const second={x:234,y:63,w:155,h:62,text:'SIDE',conf:74}
 const noise=line('A',153,10,95)
 const {visible,uncertain}=quickLines([noise,first,second],image)
 assert.equal(visible.length,1)
 assert.deepEqual([visible[0].x,visible[0].w,visible[0].text],[15,374,'NORTH SIDE'])
 assert.deepEqual(uncertain,[noise])
 assert.deepEqual(quickLines([noise],image).visible,[noise])
})

test('terminal punctuation does not break a large heading or make portrait marks selectable',()=>{
 const first={x:24,y:279,w:138,h:55,text:'NORT',conf:81}
 const last={x:250,y:275,w:135,h:63,text:'SIDE.',conf:94}
 const noise={x:135,y:165,w:23,h:41,text:'A',conf:98}
 const photo={width:386,height:482,data:new Uint8ClampedArray(386*482*4)}
 const scan=quickLines([last,noise,first],photo)
 assert.deepEqual(scan.visible.map(b=>b.fragments),[['NORT','SIDE']])
 assert.equal(scan.visible[0].w,361)
 assert.deepEqual(scan.uncertain,[noise])
 assert.deepEqual(signCandidates(photo,scan),[])
 // Light strokes extend across the gap in a partial OCR reading.
 for(let y=280;y<330;y++)for(let x=24;x<370;x++){
  if(x%32<10)photo.data.set([141,151,160,255],4*(y*photo.width+x))
 }
 const [candidate]=signCandidates(photo,{visible:[first],uncertain:[]})
 assert.ok(candidate.title&&candidate.box.w>330)
 const {box}=candidate
 const mask=signStrip(photo,box,false)
 assert.equal(mask.length,box.w*box.h*4)
 assert.ok(mask.includes(0)&&mask.includes(255))
})
