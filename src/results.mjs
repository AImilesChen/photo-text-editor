// Keep the user's exact spelling in A, C and D. Case matching only affects B.
function matchCase(source,value){
 const sample=source.trim()
 if(!sample||sample.toUpperCase()===sample.toLowerCase())return value
 if(sample===sample.toUpperCase())return value.toUpperCase()
 if(sample===sample.toLowerCase())return value.toLowerCase()
 if(/^\p{Lu}\p{Ll}*(?:\s+\p{Lu}\p{Ll}*)+$/u.test(sample))
  return value.toLowerCase().replace(/(^|\s)\p{Ll}/gu,s=>s.toUpperCase())
 return value
}
function alternate(b){
 const choices=b.variants||[]
 const other=choices.find(v=>v.font!==b.font&&!(v.font==='Bebas Neue'&&/\p{Ll}/u.test(b.value)))
 if(other)return other
 const font=/\p{Script=Arabic}/u.test(b.value)?'Amiri':
  /\p{Script=Han}/u.test(b.value)?'KaiTi':
  /\p{Script=Hangul}/u.test(b.value)?'Malgun Gothic':
  /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(b.value)?'Yu Gothic':'DM Sans'
 return {font:b.font===font?'Arial':font,weight:b.weight,tracking:b.tracking}
}

export function resultName(versions,i){
 if(versions.length===1)return 'Result'
 if(versions[i].label)return 'ABCD'[i]+' · '+versions[i].label
 const adjusted=versions[1]?.some((b,j)=>!b.erase&&b.value!==versions[0][j].value)
 return 'ABCD'[i]+' · '+['Font match',adjusted?'Original case':'Weight','Similar font','Fine spacing'][i]
}

export function layouts(changes,measure){
 if(changes.every(b=>b.erase))return [changes]
 const versions=[[],[],[],[]]
 const hasTitle=changes.some(b=>b.display&&!b.erase)
 for(const b of changes){
  if(b.erase){for(const list of versions)list.push(b);continue}
  const {size,mode,cap,width,w}=measure(b)
  const base={...b,renderSize:size}
  versions[0].push(base)
  const value=matchCase(b.text,b.value)
  // When varying a display title, keep its supporting labels consistent.
  if(hasTitle&&b.caption){
   versions[1].push(value===b.value?base:{...base,value})
   versions[2].push(base)
   versions[3].push(base)
   continue
  }
  const weight=+b.weight>=600?'400':'700'
  const variant=value!==b.value?{...base,value}:{...base,weight}
  if(!b.display&&!b.caption&&b.frame){
   const next=measure(variant)
   variant.renderSize=Math.min(size*cap/next.cap,1.22*b.size/100*next.w*next.size/Math.max(1,next.width))
  }
  versions[1].push(variant)
  // Normalize visible letter height across families rather than assuming
  // one CSS font size gives equal cap heights in two different faces.
  const other={...b,...alternate(b)}
  const ratio=b.display?measure(other).size/size:cap/measure(other).cap
  versions[2].push({...other,renderSize:size*ratio})
  // Tighten a full line or open up a short one. Avoid breaking cursive joins.
  const fixed=mode==='vertical'||/[\p{Script=Thai}\p{M}]/u.test(b.value)||/[\p{Script=Arabic}]/u.test(b.value)||Array.from(b.value.trim()).length<2
  if(b.display){
   versions[3].push({...base,tracking:-1})
  }else if(fixed){
   versions[3].push({...base,edge:b.outline?b.edge:b.color,outline:(b.outline||0)+Math.max(.5,size*.018)})
  }else{
   const fill=width/w
   const change=fill>.88||b.tracking>34?-3:Math.max(2,Math.min(6,Math.round((1-fill)*10)))
   versions[3].push({...base,tracking:b.tracking+change< -8?b.tracking+2:b.tracking+change})
  }
 }
 return versions
}

export function saveFile(file,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file)
 a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

// PNGs are compressed already. Store them directly in a browser-built ZIP.
const crcTable=Uint32Array.from({length:256},(_,x)=>{
 for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0)
 return x
})
export async function bundle(files){
 const payload=[],directory=[]
 let offset=0,total=0
 for(const {name,file} of files){
  const label=new TextEncoder().encode(name)
  let crc=0xffffffff
  for(const byte of new Uint8Array(await file.arrayBuffer()))crc=(crc>>>8)^crcTable[(crc^byte)&255]
  const local=new DataView(new ArrayBuffer(30)),entry=new DataView(new ArrayBuffer(46))
  local.setUint32(0,0x04034b50,true)
  local.setUint16(4,20,true)
  local.setUint16(12,33,true)
  local.setUint32(14,~crc,true)
  local.setUint32(18,file.size,true)
  local.setUint32(22,file.size,true)
  local.setUint16(26,label.length,true)
  entry.setUint32(0,0x02014b50,true)
  entry.setUint16(4,20,true)
  new Uint8Array(entry.buffer,6,26).set(new Uint8Array(local.buffer,4))
  entry.setUint32(42,offset,true)
  payload.push(local,label,file)
  directory.push(entry,label)
  offset+=30+label.length+file.size
  total+=46+label.length
 }
 const end=new DataView(new ArrayBuffer(22))
 end.setUint32(0,0x06054b50,true)
 end.setUint16(8,files.length,true)
 end.setUint16(10,files.length,true)
 end.setUint32(12,total,true)
 end.setUint32(16,offset,true)
 return new Blob([...payload,...directory,end],{type:'application/zip'})
}

// Check the actual raster. Several CSS weights or missing script fonts
// can resolve to the same face. Stream strips to bound scratch memory.
export function rasterKey(ctx){
 const {width,height}=ctx.canvas
 let a=2166136261,b=0
 for(let y=0;y<height;y+=96){
  const pixels=new Uint32Array(ctx.getImageData(0,y,width,Math.min(96,height-y)).data.buffer)
  for(let j=0;j<pixels.length;j++){
   a=Math.imul(a^pixels[j],16777619)
   b=Math.imul(b,33)+pixels[j]|0
  }
 }
 return a+'-'+b
}

export function alternateInk(rows,measure){
 return rows.map(b=>{
  if(b.erase||b.caption)return b
  const size=b.renderSize||measure(b).size
  const outline=(b.outline||0)+Math.min(4,Math.max(.55,size*.019))
  return {...b,outline,edge:b.outline?b.edge:b.color}
 })
}
