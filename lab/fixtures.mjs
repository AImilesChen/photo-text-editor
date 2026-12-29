import fs from 'node:fs'
import { chromium } from 'playwright'
const windowsChrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
export const launch = ()=>chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(windowsChrome)?windowsChrome:undefined)})
const cases={
 poster:['Summer Fair','Gallery Night','Book Festival','Saturday 8 PM','Blue Moon','Studio Tour'],
 product:['Lemon','Morning Blend','Peach Tea','Coffee Beans','Honey Soap','Olive Oil'],
 screenshot:['Save draft','New project','Export image','Send feedback','Account settings','Start editing'],
 social:['Just one more','Hello Friday','On my way','Meet the team','Weekend plans','Back to work'],
 texture:['FRESH FRUIT','Train Station','Garden Party','Open daily','City Market','Cafe Central'],
 language:['Café ouvert','Niños felices','Guten Morgen','東京駅','中文测试','São Paulo']
}
export async function generate(){
 const dir='lab/data'
 fs.mkdirSync(dir,{recursive:true})
 const browser=await launch()
 try{
 const p=await browser.newPage()
 const records=[]
 for(const [group,labels] of Object.entries(cases)){
 for(const [i,label] of labels.entries()){
 const id=group+'-'+i
 const data=await p.evaluate(({group,label,i})=>{
 const c=document.createElement('canvas');c.width=880;c.height=500
 const g=c.getContext('2d')
 let fill='#10273b',x=440,y=244,size=[64,46,55,39,73,52][i]
 function rect(x,y,w,h,r,color){g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 rect(0,0,880,500,0,['#ffebbc','#dfedff','#fff','#f6eade','#deebdf','#ffefe2'][i])
 if(group==='poster'){
 rect(40,34,800,432,6,'#151f45');fill='#ffebbc'
 for(let j=0;j<8;j++)rect(80+j*92,65,68,68,34,j%2?'#f07641':'#f8be46')
 rect(90,366,700,12,6,'#f07641')
 }else if(group==='product'){
 rect(132,27,616,455,104,'#527161');rect(152,131,576,232,38,'#fff2ce')
 size=Math.min(size,57)
 }else if(group==='screenshot'){
 rect(61,55,758,390,18,'white');rect(61,55,758,58,14,'#c5d4e5')
 for(let j=0;j<3;j++)rect(83+j*29,75,16,16,8,'#697692')
 rect(176,187,528,115,12,'#244ee9');size=[34,27,29,38,30,26][i];fill='white'
 }else if(group==='social'){
 rect(0,0,880,355,0,'#f2aa53');rect(309,76,260,240,100,'#192a46')
 for(let a of [380,500])rect(a-22,145,44,44,22,'white')
 y=422;size=Math.min(size,63)
 }else if(group==='texture'){
 for(let k=0;k<880;k+=2)for(let b=0;b<500;b+=2){
 const v=Math.round(181+29*Math.sin(k/(20+i*14))+24*Math.cos((k+b)/(11+i*2))+11*Math.sin(k*b))
 g.fillStyle='rgb('+v+','+(v+7)+','+(v+12)+')';g.fillRect(k,b,2,2)
 }
 }
 const bg=c.toDataURL()
 g.font=(i%2?'500 ':'700 ')+size+'px '+(i===1||i===5?'Georgia':'Arial')
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=fill
 const m=g.measureText(label)
 const box=[Math.floor(x-m.actualBoundingBoxLeft),Math.floor(y-m.actualBoundingBoxAscent),Math.ceil(x+m.actualBoundingBoxRight),Math.ceil(y+m.actualBoundingBoxDescent)]
 g.fillText(label,x,y)
 return {bg,img:c.toDataURL(),box}
 },{group,label,i})
 for(let k of ['img','bg'])fs.writeFileSync(dir+'/'+id+'-'+k+'.png',Buffer.from(data[k].split(',')[1],'base64'))
 records.push({id,group,label,box:data.box})
 }}
 fs.writeFileSync(dir+'/manifest.json',JSON.stringify(records,null,2))
 console.log('Created',records.length,'paired fixtures')
 }finally{await browser.close()}
}
if(process.argv[1].endsWith('fixtures.mjs'))await generate()
