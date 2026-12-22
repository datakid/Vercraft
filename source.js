import {node} from './control.js'

async function tree(api,id){
 const files=new Map()
 let skipped=0
 function visit(entries,prefix){
  if(!Array.isArray(entries))throw Error('Incomplete file tree')
  for(const {type,name,children,uid,mode} of entries){
   if(typeof name!=='string'||!name||name.split('/').some(s=>!s||s==='.'||s==='..'||/[\\:\x00-\x1f]/.test(s)))throw Error('Unsafe file path')
   const path=prefix+name
   if(type==='directory')visit(children,path+'/')
   else if(type==='file'&&typeof uid==='string'&&uid&&uid!=='.'&&uid!=='..'){
    if(files.has(path))throw Error('Duplicate file path')
    files.set(path,{uid,mode})
   }else skipped++
  }
 }
 let listing
 try{listing=await api.files(id)}catch(e){
  if(/file tree not found/i.test(e.message))throw Error('Vercel keeps a file tree only for deployments uploaded with the Vercel CLI or API; this one has none')
  throw e
 }
 visit(listing,'')
 if(!files.size)throw Error('No downloadable files exposed for '+id)
 return {files,skipped}
}

function decode(bytes){
 let text
 try{
  const data=JSON.parse(new TextDecoder().decode(bytes))?.data
  if(typeof data!=='string')return bytes
  text=atob(data)
 }catch{return bytes}
 const out=new Uint8Array(text.length)
 for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i)
 return out
}

async function compare(api,d,task){
 const page=await api.deployments(d.project,{until:d.created})
 const prev=page.items.find(row=>row.created<d.created&&row.id!==d.id)
 if(!prev)throw Error('No older deployment found')
 const [now,old]=await Promise.all([tree(api,d.id),tree(api,prev.id)])
 const added=[],removed=[],changed=[]
 for(const [path,file] of now.files){
  const before=old.files.get(path)
  if(!before)added.push('+ '+path)
  else if(file.uid!==before.uid||file.mode!==before.mode)changed.push('~ '+path)
 }
 for(const path of old.files.keys())if(!now.files.has(path))removed.push('- '+path)
 task.box.append(node('pre',['Compared with '+prev.id,...added,...removed,...changed].join('\n')))
 return `${added.length} added · ${removed.length} removed · ${changed.length} changed · ${now.skipped+old.skipped} skipped`
}

function block(size,signature){
 const view=new DataView(new ArrayBuffer(size))
 view.setUint32(0,signature,true)
 return view
}

async function download(api,d,task){
 const {files,skipped}=await tree(api,d.id)
 if(files.size>65534)throw Error('Too many files for ZIP32')
 const table=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
 })
 const encoder=new TextEncoder(),parts=[],directory=[],queue=files.entries()
 let offset=0,size=0,done=0,failed=false
 async function worker(){
  for(const [path,{uid}] of queue){
   if(failed)return
   const name=encoder.encode(path)
   if(name.length>65535)throw Error('Path too long')
   const bytes=decode(await api.files(d.id,uid,path))
   if(failed)return
   if(offset+bytes.length+name.length+30>268435456)throw Error('Archive exceeds 256 MiB source limit')
   let crc=-1
   for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^table[(crc^bytes[i])&255]
   const local=block(30,0x04034b50),central=block(46,0x02014b50)
   local.setUint16(4,20,true)
   local.setUint16(6,2048,true)
   local.setUint16(12,33,true)
   local.setUint32(14,~crc,true)
   local.setUint32(18,bytes.length,true)
   local.setUint32(22,bytes.length,true)
   local.setUint16(26,name.length,true)
   central.setUint16(4,20,true)
   new Uint8Array(central.buffer,6,26).set(new Uint8Array(local.buffer,4))
   central.setUint32(42,offset,true)
   parts.push(local,name,new Blob([bytes]))
   directory.push(central,name)
   offset+=30+name.length+bytes.length
   size+=46+name.length
   task.update(`${++done} / ${files.size}`)
  }
 }
 try{await Promise.all([worker(),worker(),worker()])}catch(e){failed=true;throw e}
 const end=block(22,0x06054b50)
 end.setUint16(8,done,true)
 end.setUint16(10,done,true)
 end.setUint32(12,size,true)
 end.setUint32(16,offset,true)
 const link=node('a',''),url=URL.createObjectURL(new Blob([...parts,...directory,end],{type:'application/zip'}))
 link.href=url;link.download=d.id+'.zip';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 return `ZIP prepared · ${done} files · ${skipped} skipped`
}

let busy=false
export async function run(api,d,zip,task){
 if(busy)throw Error('A source operation is already running')
 busy=true
 try{return await (zip?download:compare)(api,d,task)}finally{busy=false}
}
