import test from 'node:test'
import assert from 'node:assert/strict'
import {maskFor,restore} from '../src/engine.mjs'
import {repairKey} from '../src/edit-state.mjs'
import {layout,direction,partsFor} from '../src/typography.mjs'

test('use remaining tracking before reducing the ink height of a longer line',()=>{
 const ctx={save(){},restore(){},measureText(s){
  const width=s.length*60+(s.length-1)*parseFloat(this.letterSpacing)
  return {actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:70,actualBoundingBoxDescent:0}
 }}
 const b={x:0,y:0,w:250,h:80,bounds:[0,0,250,80],text:'TEST',value:'PRINT',size:100,
  frame:{w:250,h:70},sourceHeight:70,font:'Arial',weight:'700',effect:'plain',tracking:6,variants:[{tracking:6}]}
 const fitted=layout(ctx,b)
 assert.equal(fitted.tracking,0)
 assert.equal(fitted.size,100)
 assert.ok(fitted.width*fitted.scaleX<=b.w+.001)
 assert.equal(layout(ctx,{...b,value:'HI'}).size,100)
 assert.ok(layout(ctx,{...b,value:'INTERNATIONAL'}).size<90)
 assert.equal(layout(ctx,{...b,value:'HI',size:70}).size,70)
})

test('recover a matching missing stroke while keeping a nearby speck and an explicit erasure intact',()=>{
 const width=240,height=110,data=new Uint8ClampedArray(width*height*4).fill(255)
 const b={x:20,y:15,w:200,h:80,bounds:[20,15,200,80],sourceColor:'#121212',texture:55,
  effect:'plain',solid:2,grow:0,inkHeight:65,inkWidth:196,runs:[],brush:[]}
 const image={data,width,height}
 for(let j=25;j<85;j++){
  b.runs.push((j-15)*200+22,(j-15)*200+35)
  for(const i of [42,125])data.fill(18,4*(j*width+i),4*(j*width+i+13))
  for(const i of [42,125])for(let x=i;x<i+13;x++)data[4*(j*width+x)+3]=255
 }
 data.fill(18,4*(50*width+98),4*(50*width+98)+3)
 const patch=maskFor(image,b)
 const at=(p,x,y)=>p.m[(y-p.y)*p.w+x-p.x]
 assert.equal(at(patch,128,44),1)
 assert.equal(at(patch,98,50),0)
 const brush=[{px:128,py:44,radius:4,erase:true}]
 assert.equal(at(maskFor(image,{...b,brush}),128,44),0)
 assert.equal(repairKey('fast',[b]),repairKey('fast',[{...b,angle:22}]))
 assert.notEqual(repairKey('fast',[b]),repairKey('fast',[{...b,sourceColor:'#dadada'}]))
 const before=data.slice()
 restore(image,patch)
 assert.ok(data[4*(44*width+128)]>240)
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  if(!at(patch,i,j))assert.equal(data[(j*width+i)*4],before[(j*width+i)*4])
 }
})

test('honor explicit flow and distinguish vertical signs from horizontal short labels',()=>{
 const b={text:'FLOWER',value:'MARKET',w:110,h:485}
 assert.equal(direction(b),'vertical')
 assert.deepEqual(partsFor(b),Array.from(b.value))
 assert.equal(direction({...b,flow:'ltr'}),'ltr')
 assert.equal(direction({...b,h:90}),'ltr')
 assert.equal(direction({...b,value:'OPEN DAILY'}),'ltr')
})
