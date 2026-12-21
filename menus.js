import {icon} from './icons.js'

let active
function close(restore=false){
 if(!active)return
 const {trigger,list}=active
 active=null
 list.remove()
 trigger.setAttribute('aria-expanded','false')
 if(restore)trigger.focus()
}
document.addEventListener('pointerdown',e=>{
 if(active&&!active.list.contains(e.target)&&!active.trigger.contains(e.target))close()
})
window.addEventListener('resize',()=>close())
document.addEventListener('scroll',e=>{if(active&&e.target!==active.list)close()},true)

function picker(id,title,items=[],initial=0){
 const trigger=document.getElementById(id)
 trigger.classList.add('picker')
 trigger.setAttribute('aria-haspopup','menu')
 trigger.setAttribute('aria-expanded','false')
 function label(el,[value,text]){
  const span=document.createElement('span');span.textContent=text
  el.replaceChildren(span)
  if(id==='theme'){
   const i=document.createElement('i');icon(i,value);el.prepend(i)
  }
 }
 function choose(index,notify=false){
  const item=items[index]
  if(!item)return
  const changed=trigger.value!==item[0]
  trigger.value=item[0]
  label(trigger,item)
  trigger.setAttribute('aria-label',`${title}: ${item[1]}`)
  if(changed&&notify)trigger.dispatchEvent(new Event('change'))
 }
 function open(){
  if(active?.trigger===trigger)return close(true)
  close()
  const list=document.createElement('div')
  list.className='menu';list.setAttribute('role','menu');list.setAttribute('aria-label',title)
  active={trigger,list};trigger.setAttribute('aria-expanded','true')
  function append(item,index){
   const option=document.createElement('button')
   option.tabIndex=-1;option.setAttribute('role','menuitemradio');option.setAttribute('aria-checked',item[0]===trigger.value)
   label(option,item);option.onclick=()=>{close(true);choose(index,true)}
   list.append(option)
  }
  active.append=append
  items.forEach(append)
  const r=trigger.getBoundingClientRect()
  list.style.minWidth=Math.min(innerWidth-20,Math.max(146,r.width))+'px'
  document.body.append(list)
  list.style.left=Math.max(10,Math.min(id==='theme'?r.right-list.offsetWidth:r.left,innerWidth-list.offsetWidth-10))+'px'
  const above=r.bottom+list.offsetHeight+10>innerHeight&&r.top>innerHeight-r.bottom
  list.style[above?'bottom':'top']=(above?innerHeight-r.top:r.bottom)+6+'px'
  list.style.maxHeight=Math.min(320,(above?r.top:innerHeight-r.bottom)-16)+'px'
  list.onkeydown=e=>{
   e.stopPropagation()
   if(e.key==='Tab'){close(true);return}
   if(e.key==='Escape'){e.preventDefault();return close(true)}
   const index=Array.prototype.indexOf.call(list.children,e.target),n=items.length
   let next=({ArrowDown:(index+1)%n,ArrowUp:(index+n-1)%n,Home:0,End:n-1})[e.key]
   if(e.key.length===1&&e.key!==' '){
    for(let i=1;i<=n;i++)if(items[(index+i)%n][1].toLowerCase().startsWith(e.key.toLowerCase())){next=(index+i)%n;break}
   }
   if(Number.isInteger(next)){e.preventDefault();list.children[next].focus()}
  }
  list.querySelector('[aria-checked=true]')?.focus()
 }
 trigger.onclick=open
 trigger.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}}
 choose(initial)
 return {reset:()=>choose(0),load(data,append){
  if(!append){items=data;choose(0);return}
  for(const item of data){items.push(item);if(active?.trigger===trigger)active.append(item,items.length-1)}
 }}
}
const themes=[['system','System'],['light','Light'],['dark','Dark']]
picker('theme','Theme',themes,themes.findIndex(([v])=>v===document.documentElement.dataset.theme))
document.getElementById('theme').onchange=e=>document.dispatchEvent(new CustomEvent('appearance',{detail:e.target.value}))
const teams=picker('teams','Workspace')
const target=picker('target','Environment',[['','All environments'],['production','Production'],['preview','Preview']])
const state=picker('state','Status',[['','All states'],...['Ready','Building','Error','Canceled','Queued','Initializing'].map(s=>[s.toUpperCase(),s])])
export function resetFilters(){target.reset();state.reset()}
export function workspaces(data,append=false){teams.load(data.map(t=>[t.id,t.name||t.slug||t.id||'Personal']),append)}
