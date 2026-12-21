export const $=id=>document.getElementById(id)
export function node(tag,text,cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;return el
}
export function button(text,click,cls=''){
 const b=node('button',text,cls);b.onclick=click;return b
}
export function modal(title,...content){
 const d=$('dialog');d.replaceChildren(node('h2',title),...content,button('Close',()=>d.close()));d.showModal()
}
let running=0
export function job(title){
 const box=node('article',''),label=node('strong',title),summary=node('div','Running…')
 box.append(label,summary);$('jobs').prepend(box)
 const count=n=>{$('activity').textContent='Activity'+((running+=n)?' · '+running:'')}
 count(1)
 return {box,update:text=>summary.textContent=text,finish(text,error=false){count(-1);summary.textContent=text;summary.className=error?'Error':'';if(error)$('drawer').hidden=false}}
}
export function confirmAction(action,items,execute){
 if(!items.length)return
 const input=node('input',''),ok=button(action,()=>{$('dialog').close();execute()},action==='Delete'?'danger':'primary')
 input.placeholder='Type '+action.toUpperCase()+' to confirm';input.autocomplete='off';ok.disabled=true
 input.oninput=()=>ok.disabled=input.value!==action.toUpperCase()
 modal(action+' '+items.length+' deployment'+(items.length===1?'':'s')+'?',node('p',action==='Delete'?'Permanent deletion breaks URLs and removes rollback options. Avoid concurrent production changes.':'This may change production traffic. Check the deployment before continuing.'),node('pre',items.map(d=>`${d.name} · ${d.env} · ${d.branch}\n${d.id}`).join('\n\n')),input,ok)
 input.focus()
}
export function eligible(p,d){return d.id!==p.live&&['Ready','Error','Canceled'].includes(d.status)}
export async function deleteBatch(api,p,items,changed,retry){
 const task=job('Delete · '+p.name),list=node('details',''),lines=node('div',''),stop=button('Stop pending',()=>{stopped=true;stop.disabled=true})
 let stopped=false,reason='',done=0
 const counts={deleted:0,gone:0,failed:0,protected:0,stopped:0},failed=[],removed=new Map()
 const entries=items.map(d=>{const el=node('div',d.id+' · queued','id');lines.append(el);return {d,el}})
 list.append(node('summary',items.length+' deployments'),lines);task.box.append(stop,list);$('drawer').hidden=false
 function mark({d,el},text){el.textContent=d.id+' · '+text}
 function finish(entry,state,text=state){counts[state]++;mark(entry,text);if(state==='failed')failed.push(entry.d);task.update(++done+' / '+items.length)}
 try{
  task.update('Checking production target…')
  const project=await api.project(p.id),live=project.targets?.production?.id
  if(project.id!==p.id||(!live&&(project.targets?.production||p.live||items.some(d=>d.env==='Production'&&d.status==='Ready'))))throw Error('Production target unavailable. Deletion blocked.')
  p.live=live;changed(p)
 }catch(e){reason=e.message;stopped=true}
 let index=0
 async function worker(){
  while(index<entries.length){
   const entry=entries[index++],{d}=entry
   if(stopped){finish(entry,reason?'failed':'stopped',reason||'stopped');continue}
   if(!eligible(p,d)){finish(entry,'protected');continue}
   mark(entry,'deleting')
   try{await api.remove(d,()=>stopped)}catch(e){
    if(e.status===403){reason='403 · batch stopped';stopped=true}
    if(e.status!==404){finish(entry,e.message==='Stopped'&&!reason?'stopped':'failed',e.message);continue}
    finish(entry,'gone','already gone');changed(p,d);continue
   }
   removed.set(d.id,entry);finish(entry,'deleted');changed(p,d)
  }
 }
 await Promise.all(Array.from({length:4},worker));stop.remove()
 let warning=''
 if(removed.size){
  task.update('Verifying affected dates…')
  const dates=[...removed.values()].map(e=>e.d.created),since=Math.min(...dates)-1,seen=new Set()
  let until=Math.max(...dates)+1
  try{
   while(until&&Number(until)>since){
    if(seen.has(String(until)))throw Error('Repeated cursor')
    seen.add(String(until))
    const page=await api.deployments(p.id,{since,until})
    for(const row of page.items){const entry=removed.get(row.id);if(!entry)continue
     removed.delete(row.id);counts.deleted--;counts.failed++;failed.push(row);mark(entry,'Still listed after deletion');changed(p,row,true)
    }
    until=page.next
   }
  }catch(e){warning='Verification incomplete: '+e.message}
 }
 const parts=[counts.deleted+' deleted',counts.gone+' already gone',counts.failed+' failed']
 for(const k of ['protected','stopped'])if(counts[k])parts.push(counts[k]+' '+k)
 task.finish([...parts,reason,warning].filter(Boolean).join(' · '),!!(failed.length||warning))
 if(failed.length)task.box.append(button('Retry failed',()=>retry(failed)))
}
