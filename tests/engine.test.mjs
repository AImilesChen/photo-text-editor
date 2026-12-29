import test from 'node:test'
import assert from 'node:assert/strict'
import {validSize,rectangle,maskFor,restore,sample,lines} from '../src/engine.mjs'
function make(){
 const data=new Uint8ClampedArray(48*36*4).fill(255)
 for(let y=10;y<23;y++)for(let x=13;x<18;x++)data.fill(0,4*(y*48+x),4*(y*48+x)+3)
 return {width:48,height:36,data}
}
const area={x:10,y:8,w:15,h:18,grow:0}
test('pixel and dimension limits',()=>{
 assert.ok(validSize(4000,3000))
 for(let pair of [[4001,3000],[1,8193],[0,1],[10000,10000]])assert.equal(validSize(...pair),false)
})
test('boxes support reverse drag, clamping and tiny rejection',()=>{
 assert.deepEqual(rectangle({x:27,y:24},{x:-5,y:4},20,18),{x:0,y:4,w:20,h:14})
 assert.equal(rectangle({x:3,y:3},{x:7,y:19},50,50),null)
})
test('letter mask is selective, eroding and expanding do not touch original',()=>{
 const im=make(),count=g=>maskFor(im,{...area,grow:g}).m.reduce((a,b)=>a+b,0)
 assert.equal(count(0),65);assert.ok(count(2)>65&&count(-1)<65)
 assert.equal(sample(im,area).color,'#000000')
 const copy=structuredClone(im);restore(copy,maskFor(im,area))
 assert.ok(copy.data.every(v=>v===255));assert.notDeepEqual(copy.data,im.data)
})
test('brush and eraser are ordered and bounded',()=>{
 const im=make(),brush=[{px:15,py:15,radius:3,erase:true}]
 const p=maskFor(im,{...area,brush});assert.equal(p.m[(15-p.y)*p.w+15-p.x],0)
 brush.push({...brush[0],erase:false})
 assert.equal(maskFor(im,{...area,brush}).m[(15-p.y)*p.w+15-p.x],1)
 restore(im,p);assert.equal(im.data[4*(48*15+15)],0)
})
test('OCR line scale and empty states',()=>{
 assert.deepEqual(lines({}),[])
 const line={bbox:{x0:5,y0:10,x1:35,y1:20},text:' abc ',confidence:87.6}
 assert.deepEqual(lines({blocks:[{paragraphs:[{lines:[line]}]}]},.5),[{x:10,y:20,w:60,h:20,text:'abc',conf:88}])
})
