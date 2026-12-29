import {maskFor,restore} from './engine.mjs'
self.onmessage=({data:{image,items}})=>{
 try{
 for(const item of items)restore(image,maskFor(image,item))
 self.postMessage({image},[image.data.buffer])
 }catch{self.postMessage({failed:true})}
}
