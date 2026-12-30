import test from 'node:test'
import assert from 'node:assert/strict'
import {refineRow} from '../src/auto-ocr.mjs'
import {rasterKey,alternateInk,resultName} from '../src/results.mjs'

const detector={cx:240,cy:100,w:384,h:76,angle:0,score:.9}
const row={x:205,y:68,w:210,h:64,text:'Daily',conf:95,runs:[0,3],color:'#000000',detector}

function scene(){
 const width=480,height=200,data=new Uint8ClampedArray(width*height*4).fill(255)
 for(let i=0;i<5;i++)for(let y=70;y<130;y++)for(let x=58+78*i;x<87+78*i;x++){
  const p=(y*width+x)*4
  data.fill(0,p,p+3)
 }
 return {width,height,data}
}

test('restore truncated strokes inside the original detection without changing the reading',()=>{
 const result=refineRow(scene(),row)
 assert.ok(result.refined)
 assert.ok(result.x<=58&&result.x+result.w>=399)
 assert.equal(result.text,'Daily')
 assert.equal(row.x,205)
 let mass=0
 for(let j=0;j<result.runs.length;j+=2)mass+=result.runs[j+1]-result.runs[j]
 assert.equal(mass,5*29*60)
})

test('leave uncertain detections, blank strips and decorated surfaces alone',()=>{
 const image=scene()
 for(const change of [{detector:{...detector,score:.25}},{tube:true},{surface:true},{joined:true},{effect:'arch'}]){
  const r={...row,...change}
  assert.equal(refineRow(image,r),r)
 }
 image.data.fill(255)
 assert.equal(refineRow(image,row),row)
})

test('compare rendered pixels including the last partial strip and preserve variant labels',()=>{
 const ctx=last=>({canvas:{width:2,height:101},getImageData(x,y,w,h){
  const data=new Uint8ClampedArray(w*h*4)
  if(y+h===101)data[data.length-1]=last
  return {data}
 }})
 assert.equal(rasterKey(ctx(254)),rasterKey(ctx(254)))
 assert.notEqual(rasterKey(ctx(254)),rasterKey(ctx(255)))
 const a=[{color:'#271c30',renderSize:55},{erase:true}]
 const b=alternateInk(a)
 assert.ok(b[0].outline>0)
 assert.equal(b[1],a[1])
 assert.equal(a[0].outline,undefined)
 b.label='Fine spacing'
 assert.equal(resultName([a,b],1),'B · Fine spacing')
 assert.equal(resultName([a],0),'Result')
})
