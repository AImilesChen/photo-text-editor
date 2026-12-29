import test from 'node:test'
import assert from 'node:assert/strict'
import {repairKey,uncertain,overlapping,resizeBox} from '../src/edit-state.mjs'
const b={x:5,y:8,w:14,h:17,solid:2,runs:[1,10],grow:1,brush:[],bounds:[5,8,14,17],text:'Book',value:'Note',conf:75}
test('repair reuse covers lettering changes only',()=>{
 const key=repairKey('fast',[b])
 assert.equal(key,repairKey('fast',[{...b,font:'Arial',value:'Other',angle:30,size:80,opacity:50}]))
 assert.notEqual(key,repairKey('lama',[b]))
 for(const change of [{x:6},{h:20},{solid:1},{grow:0},{runs:[]},{bounds:[]},{brush:[{px:2,py:4}]}])
  assert.notEqual(key,repairKey('fast',[{...b,...change}]))
 assert.notEqual(key,repairKey('fast',[b,b]))
})
test('review includes only changed uncertain OCR areas',()=>{
 assert.deepEqual(uncertain([b,{...b,value:' '},{...b,conf:undefined},{...b,conf:80},{...b,text:'',conf:97}]),[0,4])
})
test('overlap review excludes touching edges and unchanged areas',()=>{
 assert.deepEqual(overlapping([b,{...b,x:19},{...b,y:24,x:3},{...b,value:''}]),[0,2])
})
test('all corner drags preserve the opposite corner and clamp at 5 pixels',()=>{
 assert.deepEqual(resizeBox(b,'nw',-50,-50,40,40),{x:0,y:0,w:19,h:25})
 assert.deepEqual(resizeBox(b,'se',90,90,40,40),{x:5,y:8,w:35,h:32})
 assert.deepEqual(resizeBox(b,'ne',-50,50,40,40),{x:5,y:20,w:5,h:5})
 assert.deepEqual(resizeBox(b,'sw',50,-50,40,40),{x:14,y:8,w:5,h:5})
})
