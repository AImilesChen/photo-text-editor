import {test} from 'node:test'
import assert from 'node:assert/strict'
import {quickLines} from '../src/quick-lines.mjs'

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
