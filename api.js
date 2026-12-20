'use strict';
const enc=encodeURIComponent;
function normalize(d){
 const m=d.meta||{},git=d.gitSource||{},k=['github','gitlab','bitbucket'].find(p=>m[p+'CommitRef'])||'github';
 const cap=s=>s[0].toUpperCase()+s.slice(1).toLowerCase();
 return {id:d.uid||d.id,project:d.projectId,name:d.name,url:d.url,created:d.created||d.createdAt,status:cap(d.readyState||d.state||'unknown'),env:d.customEnvironment?.slug||d.customEnvironmentId||cap(d.target||'preview'),custom:d.customEnvironmentId||d.customEnvironment?.id,branch:m[k+'CommitRef']||git.ref||'',message:m[k+'CommitMessage']||m.gitCommitMessage||'',sha:m[k+'CommitSha']||git.sha||''};
}
function vercel(token,team=''){
 async function call(path,method='GET',body){
  const url=new URL('https://api.vercel.com/'+path);
  if(team)url.searchParams.set('teamId',team);
  let res;
  try{res=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(45000)})}catch{throw Error('No response from Vercel. Check network and browser CORS policy. Refresh before retrying any changes.')}
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw Error(`${res.status}: ${data?.error?.message||'Vercel rejected this request.'}`.replaceAll(token,'[redacted]'));
  if(!data&&res.status!==204&&res.status!==202)throw Error('Unexpected response. Refresh to verify.');
  return data;
 }
 async function pages(path,key,progress){let cursor,rows=new Map(),seen=new Set();do{
  const result=await call(path+'?limit=100'+(cursor?'&until='+enc(cursor):''));
  if(!Array.isArray(result?.[key]))throw Error('Incomplete '+key+' response');
  for(const item of result[key])rows.set(item.uid||item.id||item.name,item);
  progress?.(rows.size);cursor=result.pagination?.next;
  if(cursor&&seen.has(cursor))throw Error('Repeated pagination cursor. History not loaded.');seen.add(cursor);
 }while(cursor);return [...rows.values()]}
 return {
  scoped:id=>vercel(token,id),teams:()=>pages('v2/teams','teams'),
  projects:async()=> (await pages('v9/projects','projects')).map(p=>({name:p.name,id:p.id,live:p.targets?.production?.id})),
  deployments:async progress=>(await pages('v7/deployments','deployments',progress)).map(normalize),
  project:id=>call('v9/projects/'+enc(id)),
  domains:async id=>(await pages('v9/projects/'+enc(id)+'/domains','domains')).map(x=>x.name+'  '+(x.verified?'verified':'unverified')).join('\n'),
  logs:async id=>(await call('v3/deployments/'+enc(id)+'/events?limit=1000&follow=0')).map(e=>e.text||e.payload?.text).filter(Boolean).join('\n'),
  bytes:async id=>{const files=await call('v6/deployments/'+enc(id)+'/files');let total=0,known=false;function walk(items){for(const f of items){if(Array.isArray(f.children))walk(f.children);else if(typeof f.size==='number'){total+=f.size;known=true}}}walk(files);return known?total:null},
  change:(action,d)=>{
   const path='v13/deployments/'+enc(d.id);
   switch(action){
    case 'Delete':return call(path,'DELETE');
    case 'Cancel build':return call('v12/deployments/'+enc(d.id)+'/cancel','PATCH');
    case 'Redeploy':return call('v13/deployments?forceNew=1','POST',{name:d.name,deploymentId:d.id,...(d.custom?{customEnvironmentSlugOrId:d.custom}:d.env==='Production'?{target:'production'}:{})});
    case 'Rollback':return call('v1/projects/'+enc(d.project)+'/rollback/'+enc(d.id),'POST');
    case 'Promote':return call('v10/projects/'+enc(d.project)+'/promote/'+enc(d.id),'POST');
    default:throw Error('Unsupported action');
   }
  }
 };
}
function sample(){
 const projects=['atlas-web','orbit-api','ember-docs','wave-studio','pulse-dashboard','prism-ui'].map(name=>({id:name,name}));
 const entries=[['main','Polish landing page hero'],['feat/auth','Add token refresh flow'],['fix/sidebar','Fix mobile navigation'],['main','Update pricing page'],['feat/charts','Add usage breakdown'],['main','Refine button states'],['feat/search','Improve search results'],['main','Update API middleware'],['docs/setup','Clarify installation steps'],['fix/layout','Adjust mobile spacing'],['main','Improve dashboard speed'],['chore/deps','Upgrade dependencies']];
 const rows=Array.from({length:48},(_,i)=>{const p=projects[i%6],[branch,message]=entries[i%12],sha=((789425121+i*184957237)%4294967295).toString(16).padStart(8,'0'),id='dpl_'+['Qm7xK','Bv9nP','Gk3wZ','Tp5sL','Rx2cM','Yj8aD'][i%6]+sha.slice(-4),env=branch==='main'?'Production':'Preview',status=i===1||i===12?'Building':i%8===2?'Error':i%12===5?'Canceled':'Ready';if(env==='Production'&&status==='Ready'&&!p.live)p.live=id;return {project:p.id,name:p.name,id,env,status,branch,message,sha,created:Date.now()-60000*([2,5,12,28,45,60,120,180,245,320][i]||i*i*i),url:p.name+'-'+sha+'.vercel.app',bytes:Math.round((1+i%11)*1442000)}});
 return {projects,rows};
}
