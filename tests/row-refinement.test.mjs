import test from 'node:test'
import assert from 'node:assert/strict'
import {maskFor} from '../src/engine.mjs'
import {refineRow,separateRows} from '../src/auto-ocr.mjs'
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

test('separate crowded lines in either order, keeping the neighbouring ink out of expanded masks',()=>{
 for(const flip of [true,false]){
  const width=160,height=118,data=new Uint8ClampedArray(width*height*4)
  const color=flip?'#ffffff':'#000000'
  const band=(y,h)=>flip?height-y-h:y
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const p=(band(y,1)*width+x)*4
   const ink=x>=20&&x<140&&((x%24<14&&(y>=12&&y<44||y>=54&&y<96))||(x===75&&y>=44&&y<54))
   data.fill(ink===flip?255:0,p,p+3)
   data[p+3]=255
  }
  const image={width,height,data}
  const a={x:20,y:band(12,32),w:120,h:32,color,text:'上一行'}
  const b={x:20,y:band(36,62),w:120,h:62,color,text:'TEST',inkHeight:60,runs:[0,62*120]}
  const [row,other]=separateRows(image,[b,a])
  assert.equal(other,a)
  assert.equal(row.y,band(54,44))
  assert.equal(row.h,44)
  assert.equal(row.inkHeight,44)
  assert.deepEqual(row.runs,[0,44*120])
  assert.deepEqual(b.runs,[0,62*120])
  const edit={...row,bounds:[row.x,row.y,row.w,row.h],grow:3,solid:2}
  const at=(patch,y)=>patch.m[(band(y,1)-patch.y)*patch.w+75-patch.x]
  const mask=maskFor(image,edit)
  assert.equal(at(mask,53),0)
  assert.equal(at(mask,54),1)
  const brush=[{px:75,py:band(53,1),radius:1,erase:false}]
  assert.equal(at(maskFor(image,{...edit,brush}),53),1)
  assert.equal(at(maskFor(image,{...edit,w:119,solid:1}),53),1)
  assert.equal(separateRows(image,[b,{...a,angle:15}])[0],b)
  assert.equal(separateRows(image,[b])[0],b)
  data.fill(255)
  assert.equal(separateRows(image,[a,b])[1],b)
 }
})
