'use strict';
const prefix='vercraft.tab.',read=k=>{try{return JSON.parse(sessionStorage.getItem(prefix+k))}catch{return null}};
let warned=false,persist=false,identity='',sizes=new Map(),checkpoint=null;
function store(k,value){try{sessionStorage.setItem(prefix+k,JSON.stringify(value))}catch{if(!warned){warned=true;toast('Tab storage unavailable or full. Progress may not survive reload.')}}}
function forget(){for(const k of ['history','sizes','saved','live'])try{sessionStorage.removeItem(prefix+k)}catch{}$('resume').hidden=true}
function saveSize(d){sizes.set(d.id,{bytes:d.bytes,types:d.types});if(persist)store('sizes',{identity,entries:[...sizes]})}
function restore(data){if(!data)return;filters=data.filters||{};page=data.page||0;reverse=!!data.reverse;selected=new Set(data.selected);$('query').value=data.query||'';view=['Projects','Storage'].includes(data.view)?data.view:'Deployments';$('sort').querySelector('svg').style.transform=reverse?'rotate(180deg)':''}
saveView=()=>{store('theme',theme);if(api&&!persist)return;const state={filters,page,reverse,selected:[...selected],query:$('query').value,view,identity};if(api)store('live',state);else store('demo',{...state,projects,rows})};
function promptResume(){const saved=read('saved');$('resume').hidden=!saved;if(!saved)return;$('resume').innerHTML=`${icon('shield')} Tab progress saved. Reconnect with the same token and workspace to resume.<div class="grow"></div><button id="resumeBtn">Reconnect</button><button id="forget">Forget</button>`;$('resumeBtn').onclick=connect;$('forget').onclick=forget}
function init(){const demo=read('demo');if(demo){projects=demo.projects;rows=demo.rows;restore(demo)}theme=read('theme')||'Dark';applyTheme();promptResume();render()}
async function historyFor(client,id,groups){
 const key=crypto.subtle?await client.identity():'';if(!key&&persist){persist=false;toast('HTTPS is needed to save workspace progress.')}
 const saved=persist?read('history'):checkpoint,partial=key&&saved?.identity===key&&Date.now()-saved.time<1800000?saved:null;
 const cached=persist?read('sizes'):null;const measurements=client===api?sizes:new Map(key&&cached?.identity===key?cached.entries:[]);
 const ps=await client.projects();if(persist)store('saved',{id});
 const ds=await client.deployments((history,cursor)=>{if(refreshing)$('notice').textContent=`Refreshing · ${history.size} deployments loaded…`;else report(`Loaded ${history.size} deployments…`);if(cursor&&history.size<=6000){checkpoint={items:[...history.values()],cursor,identity:key,time:Date.now()};if(persist)store('history',checkpoint)}},partial);
 const ids=new Set(ps.map(p=>p.id));const names=new Map(ps.map(p=>[p.name,p.id]));
 for(const d of ds){if(!d.project)d.project=names.get(d.name);if(!d.id||!d.name||!Number.isFinite(d.created))throw Error('Invalid deployment metadata.');if(measurements.has(d.id)&&!active(d))Object.assign(d,measurements.get(d.id))}
 const previous=client===api?{filters,page,reverse,selected:[...selected],query:$('query').value,view}:persist?read('live'):null;
 const same=client===api||key&&previous?.identity===key;
 projects=ps;rows=ds.sort((a,b)=>b.created-a.created);api=client;scope=id;teams=groups;stale=!!partial;identity=key;sizes=measurements;checkpoint=null;if(persist){store('history',null);store('sizes',{identity,entries:[...sizes]})}
 restore(same?previous:{});if(filters.project&&!ids.has(filters.project))delete filters.project;const current=new Set(rows.map(d=>d.id));selected=new Set([...selected].filter(i=>current.has(i)));$('resume').hidden=true;
}
