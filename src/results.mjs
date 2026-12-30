// Store type settings and small previews only. All versions share one background.
export function layouts(changes,measure){
 if(changes.every(b=>b.erase))return [changes]
 const versions=[[],[],[],[]]
 for(const b of changes){
  if(b.erase){for(const list of versions)list.push(b);continue}
  // Resolve the requested size once per edit. Keep the same family, angle
  // and baseline across versions, including when a user chose a custom font.
  const {size,mode}=measure(b)
  const base={...b,renderSize:size}
  const noSpacing=mode==='vertical'||/[\p{Script=Arabic}]/u.test(b.value)||Array.from(b.value.trim()).length<2
  const weight=+b.weight>=700?'600':'700'
  versions[0].push(base)
  if(noSpacing){
   // Do not break joined letters by inserting space between them.
   const stroke={edge:b.outline?b.edge:b.color,outline:(b.outline||0)+Math.max(.5,size*.018)}
   versions[1].push({...base,weight})
   versions[2].push({...base,...stroke})
   versions[3].push({...base,weight,...stroke})
  }else{
   const delta=b.tracking>=35?-3:3
   versions[1].push({...base,tracking:b.tracking+delta})
   versions[2].push({...base,weight,tracking:b.tracking+2*delta})
   const third=b.tracking< -5||b.tracking>37?3*delta:-delta
   versions[3].push({...base,weight,tracking:b.tracking+third})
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
