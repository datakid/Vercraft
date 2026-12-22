import {workspaces,resetFilters} from './menus.js'
import {transport} from './transport.js'
import {vercel} from './api.js'
import {$,node,button,modal,job,confirmAction,eligible,deleteBatch} from './control.js'


$('show').onclick=()=>{const show=$('token').type==='password';$('token').type=show?'text':'password';$('show').setAttribute('aria-label',show?'Hide token':'Show token');$('show').style.color=show?'var(--blue)':''}
$('help').onclick=()=>modal('Keyboard shortcuts',node('pre','/        Search deployments\nj / k    Next / previous row\nx        Toggle selection\nShift    Click to select a range\nd        Download source ZIP\nc        Compare with previous deployment\nDelete   Review selected deletions\nEsc      Close dialog or drawer'),node('p','Connect and select a project to use these shortcuts. Presets replace your selection. Only loaded matches are selected.'))
$('activity').onclick=()=>$('drawer').hidden=!$('drawer').hidden
$('close').onclick=()=>$('drawer').hidden=true
let net,workspace,p,view,rows=[],focus,anchor,query='',searchTimer,mutating=false,selectable=0,checked=0
const spaces=new Map(),day=86400000
function activate(){
 $('entry').hidden=true;document.body.classList.add('connected')
 for(const id of ['console','activity','teams','exit'])$(id).hidden=false
 $('status').className='online';$('status').textContent='Connected';$('token').value=''
}
$('connect').onsubmit=async e=>{
 e.preventDefault();if($('submit').disabled)return
 const token=$('token').value.trim(),id=$('team').value.trim()
 if(!token)return $('error').textContent='Enter a Vercel access token.'
 $('error').textContent='';$('submit').disabled=true;$('submit').querySelector('span').textContent='Connecting…'
 net=transport(token,s=>$('pause').textContent=s?`Rate limit · ${s}s`:'')
 try{
  const base=vercel(net),first=id?{items:[{id,name:id}]}:await base.teams()
  const teams=first.items.length?first.items:[{id:'',name:'Personal'}]
  workspaces(teams)
  await openSpace(teams[0].id,true)
  if(first.next)moreTeams(base,first.next)
 }catch(err){net.close();spaces.clear();$('error').textContent=err.message}
 finally{$('submit').disabled=false;$('submit').querySelector('span').textContent='Connect to Vercel'}
}
async function moreTeams(api,cursor){
 const task=job('Workspaces'),seen=new Set()
 try{while(cursor&&!seen.has(cursor)){seen.add(cursor);const page=await api.teams(cursor);workspaces(page.items,true);cursor=page.next}task.finish('Loaded')}catch(e){task.finish(e.message,true)}
}
$('exit').onclick=()=>{if(!mutating||confirm('Disconnect? Pending work will stop. Submitted operations may still complete.')){net.close();location.reload()}}
$('teams').onchange=()=>openSpace($('teams').value,false)
async function openSpace(id,initial){
 p=view=focus=null;rows=[];$('filter').value='';$('console').classList.remove('chosen');$('details').classList.remove('open')
 if(!spaces.has(id))spaces.set(id,{api:vercel(net,id),projects:new Map()})
 const w=workspace=spaces.get(id);projects();update()
 if(w.loaded||w.busy)return
 w.busy=true;const task=job('Projects · '+$('teams').textContent)
 const seen=new Set()
 try{
  do{
   const page=await w.api.projects(w.cursor)
   for(const data of page.items)if(!w.projects.has(data.id))w.projects.set(data.id,{id:data.id,name:data.name,live:data.targets?.production?.id,api:w.api,views:new Map(),removed:new Set(),selected:new Map()})
   if(initial){activate();initial=false}
   w.loaded=true;w.cursor=page.next
   if(w===workspace)projects()
   task.update(w.projects.size+' projects');if(w.cursor&&seen.has(w.cursor))throw Error('Repeated projects cursor');seen.add(w.cursor)
  }while(w.cursor)
  task.finish(w.projects.size+' projects')
 }catch(e){task.finish(e.message,!initial);if(initial){task.box.remove();throw e}w.loaded=false;task.box.append(button('Retry projects',()=>{if(w===workspace)openSpace(id,false);else $('teams').focus()}))}
 finally{w.busy=false}
}
function projects(){
 const q=$('filter').value.toLowerCase(),list=[]
 for(const item of workspace.projects.values())if(item.name.toLowerCase().includes(q))list.push(button(item.name,()=>choose(item),item===p?'active':''))
 $('projects').replaceChildren(...list.length?list:[node('p',workspace.loaded?'No matching projects':'Loading…')])
}
$('filter').oninput=projects
$('browse').onclick=()=>$('console').classList.remove('chosen')
function choose(item){
 p=item;projects();$('console').classList.add('chosen');$('details').classList.remove('open')
 $('search').value=$('days').value='';resetFilters()
 query='';switchView()
}
function switchView(){
 if(!p||!$('days').checkValidity())return
 const target=$('target').value,state=$('state').value,days=Number($('days').value),key=[target,state,days].join(':')
 focus=anchor=null;$('viewport').scrollTop=0
 if(!p.views.has(key))p.views.set(key,{key,params:{target,state,until:days?Date.now()-days*day:null},items:new Map()})
 view=p.views.get(key);update();if(!view.loaded&&!view.busy)load(p,view)
}
for(const k of ['target','state','days'])$(k).onchange=switchView
async function load(project,v,refresh=false){
 if(v.busy)return
 const t=job((refresh?'Refresh':'Deployments')+' · '+project.name)
 v.busy=true;v.error='';if(view===v)update()
 try{
  const seen=new Set()
  do{
   const until=refresh?v.params.until:v.next||v.params.until
   if(seen.has(String(until)))throw Error('Repeated deployment cursor');seen.add(String(until))
   const result=await project.api.deployments(project.id,{...v.params,until})
   if(refresh){
    const boundary=result.next?Math.min(...result.items.map(d=>d.created)):-Infinity
    for(const old of v.items.values())if(old.created>boundary&&!result.items.some(d=>d.id===old.id)){
     v.items.delete(old.id);project.selected.delete(old.id)
    }
   }
   for(const d of result.items)if(!project.removed.has(d.id)){
    v.items.set(d.id,d);if(project.selected.has(d.id))project.selected.set(d.id,d)
   }
   if(!refresh){v.next=result.next;v.loaded=true}
   t.update(v.items.size+' loaded');if(v===view)update()
   if(refresh||!v.next)break
   await new Promise(resolve=>setTimeout(resolve,16))
  }while(true)
  t.finish(v.items.size+' loaded')
 }catch(e){v.error=e.message;t.finish(e.message,true)}
 finally{v.busy=false;if(view===v)update()}
}
async function refresh(project){
 const task=job('Production target · '+project.name)
 if(project===p&&view&&!view.busy)load(p,view,view.loaded&&!view.next)
 try{
  const data=await project.api.project(project.id)
  project.live=data.targets?.production?.id;project.selected.delete(project.live)
  if(p===project)update()
  task.finish('Updated')
 }catch(e){task.finish(e.message,true)}
}
$('refresh').onclick=()=>{if(p&&view)refresh(p)}
$('search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{query=$('search').value.trim().toLowerCase();anchor=null;$('viewport').scrollTop=0;update()},120)}
function update(){
 rows=view?[...view.items.values()].filter(d=>!query||d.search.includes(query)).sort((a,b)=>b.created-a.created):[]
 if(!rows.some(d=>d.id===focus))focus=rows[0]?.id
 $('title').textContent=p?.name||'Deployments';$('hint').textContent=view?`${rows.length} matches · ${view.items.size} loaded${view.busy?' · Loading…':view.error?' · '+view.error:''}`:'Choose a project to view deployments.'
 $('refresh').disabled=!view||view.busy
 for(const k of ['search','state','target','days'])$(k).disabled=!p
 $('rows').style.height=rows.length*36+'px';draw();totals();details()
}
function ago(d){const s=Math.max(0,(Date.now()-d.created)/1000);return s<60?'now':s<3600?Math.floor(s/60)+'m':s<86400?Math.floor(s/3600)+'h':Math.floor(s/86400)+'d'}
function draw(){
 const box=$('viewport'),start=Math.max(0,Math.floor(box.scrollTop/36)-2),end=Math.min(rows.length,start+Math.ceil(box.clientHeight/36)+5),frag=document.createDocumentFragment()
 for(let i=start;i<end;i++){
  const d=rows[i],el=node('div','','row'+(d.id===focus?' focus':'')),check=node('input','')
  el.style.top=i*36+'px';el.dataset.i=i;check.type='checkbox';check.checked=p.selected.has(d.id);check.disabled=!eligible(p,d);check.setAttribute('aria-label','Select '+d.id)
  el.append(check,node('i','',d.id===p.live?'rail live':'rail'),node('span',d.status,d.status),node('span',d.message||d.sha||d.id),node('span',d.branch||'—'),node('span',d.env),node('span',ago(d)))
  frag.append(el)
 }
 $('rows').replaceChildren(frag)
}
let frame
$('viewport').onscroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
new ResizeObserver(draw).observe($('viewport'))
function totals(recount=true){
 if(recount){selectable=checked=0;for(const d of rows)if(eligible(p,d)){selectable++;if(p.selected.has(d.id))checked++}}
 const count=p?.selected.size||0
 $('count').textContent=count+' selected'+(count>checked?` (${count-checked} hidden)`:'')
 $('all').checked=!!selectable&&checked===selectable;$('all').indeterminate=checked>0&&checked<selectable;$('all').disabled=!selectable
 $('delete').disabled=!count||mutating;$('clear').disabled=!count
 for(const k of ['keep','failed','older'])$(k).disabled=!rows.length
}
function toggle(i,range){
 const d=rows[i];if(!d||!eligible(p,d))return
 const value=!p.selected.has(d.id),a=range?rows.findIndex(r=>r.id===anchor):-1
 for(let j=a<0?i:Math.min(a,i);j<=Math.max(i,a);j++){
  const r=rows[j];if(!eligible(p,r)||value===p.selected.has(r.id))continue
  if(value)p.selected.set(r.id,r);else p.selected.delete(r.id)
  checked+=value?1:-1
  const el=$('rows').querySelector(`[data-i="${j}"] input`);if(el)el.checked=value
 }
 anchor=d.id;totals(false)
}
$('rows').onclick=e=>{const el=e.target.closest('.row');if(!el)return;const i=+el.dataset.i;if(e.target.matches('input')||e.shiftKey)toggle(i,e.shiftKey);else{focus=rows[i].id;draw();details();$('details').classList.add('open')}}
function select(test){p.selected.clear();for(const [i,d] of rows.entries())if(eligible(p,d)&&test(d,i))p.selected.set(d.id,d);anchor=null;draw();totals()}
$('all').onchange=()=>select(()=>$('all').checked)
$('clear').onclick=()=>select(()=>false)
$('failed').onclick=()=>select(d=>d.status==='Error')
$('older').onclick=()=>{const n=+$('age').value;if(n>0&&$('age').reportValidity())select(d=>d.env==='Preview'&&d.created<Date.now()-n*day)}
$('keep').onclick=()=>{const n=+$('latest').value;if(n>0&&$('latest').reportValidity())select((d,i)=>i>=n)}
function details(){
 const box=$('details'),d=rows.find(r=>r.id===focus),project=p
 box.replaceChildren(button('Back to list',()=>box.classList.remove('open')));box.firstChild.id='hideDetail'
 box.append(node('h2','Deployment details'))
 if(!d){box.append(node('p','Select a deployment to inspect its build and actions.'));return}
 box.append(node('strong',d.message||d.name),node('div',d.id,'id'))
 const dl=node('dl','');box.append(dl)
 for(const [k,v] of Object.entries({Status:d.status,Environment:d.env+(d.id===p.live?' · Live':''),Branch:d.branch,Commit:d.sha,Created:new Date(d.created).toLocaleString()}))dl.append(node('dt',k),node('dd',v||'—',k==='Commit'?'id':''))
 if(/^[a-z0-9.-]+$/i.test(d.url||'')){const link=node('a','Open ↗');link.href='https://'+d.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link)}
 box.append(button('Logs',async()=>{
  const task=job('Logs · '+d.id);$('drawer').hidden=false
  try{const text=await project.api.logs(d.id);task.finish('Loaded');task.box.append(node('pre',text||'No logs available'))}catch(e){task.finish(e.message,true)}
 }))
 box.append(button('Download source',()=>source(project.api,d,true),'accent'),button('Compare with previous',()=>source(project.api,d,false),'quiet'))
 const actions=['Redeploy'];if(d.id!==p.live&&d.status==='Ready')actions.unshift(d.env==='Production'?'Rollback':'Promote')
 if(eligible(p,d))actions.push('Delete')
 for(const a of actions){const b=button(a,()=>review(project,a,[d]),a==='Delete'?'danger':'');b.disabled=mutating;box.append(b)}
}
function source(api,d,zip){
 const task=job((zip?'Source ZIP':'Compare')+' · '+d.id)
 $('drawer').hidden=false
 import('./source.js').then(m=>m.run(api,d,zip,task)).then(text=>task.finish(text),err=>task.finish(err.message,true))
}
function changed(project,d,restore=false){
 if(d){
  project.selected.delete(d.id)
  if(restore)project.removed.delete(d.id);else project.removed.add(d.id)
  for(const v of project.views.values()){
   v.deleted??=new Set()
   if(restore){if(v.deleted.delete(d.id))v.items.set(d.id,d)}else if(v.items.delete(d.id))v.deleted.add(d.id)
  }
 }
 if(project===p){
  if(!d||restore)update()
  else if(!project.pending){project.pending=requestAnimationFrame(()=>{project.pending=0;if(project===p)update()})}
 }
}
$('delete').onclick=()=>review(p,'Delete',[...p.selected.values()])
function review(project,action,items){
 if(mutating||!items.length)return
 if(project.api!==workspace.api)return modal('Different workspace',node('p','Switch back to the original workspace before retrying.'))
 confirmAction(action,items,async()=>{
  if(mutating)return
  mutating=true;$('teams').disabled=true;totals();details();$('drawer').hidden=false
  try{
   if(action==='Delete')await deleteBatch(project.api,project,items,changed,failed=>review(project,'Delete',failed))
   else{
    const d=items[0],task=job(action+' · '+d.id)
    try{await project.api.change(action,d);task.finish('Submitted');refresh(project)}catch(e){task.finish(e.message,true)}
   }
  }finally{mutating=false;$('teams').disabled=false;totals();details()}
 })
}
document.addEventListener('keydown',e=>{
 if($('dialog').open)return
 if(e.key==='Escape'){$('drawer').hidden=true;$('details').classList.remove('open');document.activeElement.blur();return}
 if(!p||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input:not([type=checkbox]),.picker,.menu button'))return
 const i=rows.findIndex(d=>d.id===focus)
 if(e.key==='/'){e.preventDefault();$('search').focus()}
 if(e.key==='Delete')$('delete').click()
 if(e.key==='x')toggle(i,false)
 if(i>=0&&!e.repeat&&['d','D','c','C'].includes(e.key)){
  source(p.api,rows[i],e.key.toLowerCase()==='d')
 }
 if((e.key==='j'||e.key==='k')&&rows.length){
  const next=Math.max(0,Math.min(rows.length-1,i+(e.key==='j'?1:-1))),box=$('viewport');focus=rows[next].id
  if(next*36<box.scrollTop)box.scrollTop=next*36
  else if((next+2)*36>box.scrollTop+box.clientHeight)box.scrollTop=(next+2)*36-box.clientHeight
  draw();details()
 }
})
