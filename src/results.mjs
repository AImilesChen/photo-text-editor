// Store type settings and small previews only. All versions share one background.
export function layouts(changes){
 if(changes.every(b=>b.erase))return [changes]
 const versions=[changes,[],[],[]]
 for(const b of changes){
  if(b.erase){for(const list of versions.slice(1))list.push(b);continue}
  const fonts=(b.variants||[]).filter(v=>v.font!==b.font)
  const latin=/^[\p{Script=Latin}\p{P}\p{N}\s]+$/u.test(b.value)
  if(latin)for(const font of ['Lora','Oswald','Georgia','DM Sans']){
   if(font!==b.font&&!fonts.some(f=>f.font===font))fonts.push({font,weight:b.weight,tracking:b.tracking})
  }
  const spacing=b.flow==='vertical'||/[\p{Script=Arabic}]/u.test(b.value)?0:4
  versions[1].push({...b,...fonts[0],size:b.size*.96,tracking:Math.min(40,b.tracking+spacing)})
  versions[2].push({...b,...fonts[1],size:b.size*.90,tracking:Math.max(-8,b.tracking-spacing)})
  versions[3].push({...b,size:b.size*.83,tracking:Math.min(40,b.tracking+2*spacing),weight:+b.weight<600?'700':'400'})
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
