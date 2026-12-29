import test from 'node:test'
import assert from 'node:assert/strict'
import {maskFor,restore} from '../src/engine.mjs'
import {direction,partsFor,detected} from '../src/typography.mjs'
const b={x:9,y:8,w:10,h:15,bounds:[9,8,10,15],solid:2,runs:[1,4,5,11,45,55],grow:0}
test('detected strokes wrap across local scanlines and respect eraser',()=>{
 const image={width:48,height:40,data:new Uint8ClampedArray(48*40*4).fill(255)}
 const patch=maskFor(image,b)
 assert.equal(patch.m.reduce((n,x)=>n+x),19)
 assert.equal(patch.m[9*patch.w+9],1)
 const erased=maskFor(image,{...b,brush:[{px:9,py:9,radius:2,erase:true}]})
 assert.equal(erased.m[9*patch.w+9],0)
 assert.ok(!detected({...b,h:14}))
 assert.ok(!maskFor(image,{...b,x:10}).m.some(Boolean))
})
test('seam smoothing preserves all four channels outside the mask',()=>{
 const data=Uint8ClampedArray.from({length:48*40*4},(_,k)=>k%251)
 const before=data.slice(),image={width:48,height:40,data}
 const patch=maskFor(image,b)
 restore(image,patch)
 assert.notDeepEqual(data,before)
 for(let i=0;i<data.length;i++){
  const x=(i>>2)%48,y=Math.floor(i/192)
  if(x>=patch.w||y>=patch.h||!patch.m[y*patch.w+x])assert.equal(data[i],before[i])
 }
})
test('logical Arabic order, vertical clusters and manual line breaks survive layout',()=>{
 const line={w:40,h:130,value:'متجر الهدايا 42'}
 assert.equal(direction(line),'rtl')
 assert.deepEqual(partsFor(line),[line.value])
 assert.deepEqual(partsFor({...line,value:'魚か\u3099'}),['魚','か\u3099'])
 assert.deepEqual(partsFor({...line,value:'茶藝館',flow:'reverse'}),['館藝茶'])
 assert.deepEqual(partsFor({...line,value:'魚力\n商店'}),['魚力','商店'])
 assert.deepEqual(partsFor({...line,value:'서울',flow:'ltr'}),['서울'])
})
