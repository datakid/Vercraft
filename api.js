'use strict';
const enc=encodeURIComponent;
function normalize(d){
 const m=d.meta||{},git=d.gitSource||{},k=['github','gitlab','bitbucket'].find(p=>m[p+'CommitRef'])||'github';
 const cap=s=>s[0].toUpperCase()+s.slice(1).toLowerCase();
 return {id:d.uid||d.id,project:d.projectId,name:d.name,url:d.url,created:d.created||d.createdAt,status:cap(d.readyState||d.state||'unknown'),env:d.customEnvironment?.slug||d.customEnvironmentId||cap(d.target||'preview'),custom:d.customEnvironmentId||d.customEnvironment?.id,branch:m[k+'CommitRef']||git.ref||'',message:m[k+'CommitMessage']||m.gitCommitMessage||'',sha:m[k+'CommitSha']||git.sha||''};
}
function vercel(token,team=''){
 const call=(path,method='GET',body)=>dispatch({path,method,body,team,token});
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
  identity:async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token+'\n'+team)))).join('.'),
  deployments:async (progress,unfinished)=>{
   const history=new Map((unfinished?.items||[]).map(d=>[d.id,d])),seen=new Set();let cursor=unfinished?.cursor;
   do{const result=await call('v7/deployments?limit=100'+(cursor?'&until='+enc(cursor):''));if(!Array.isArray(result?.deployments))throw Error('Incomplete history response');
    for(const raw of result.deployments){const d=normalize(raw);history.set(d.id,d)}
    cursor=result.pagination?.next;if(cursor&&seen.has(cursor))throw Error('Repeated deployment cursor');seen.add(cursor);progress(history,cursor);
   }while(cursor);return [...history.values()]
  },
  project:id=>call('v9/projects/'+enc(id)),
  domains:async id=>(await pages('v9/projects/'+enc(id)+'/domains','domains')).map(x=>x.name+'  '+(x.verified?'verified':'unverified')).join('\n'),
  logs:async id=>(await call('v3/deployments/'+enc(id)+'/events?limit=1000&follow=0')).map(e=>e.text||e.payload?.text).filter(Boolean).join('\n'),
  bytes:async id=>{try{return await call('v6/deployments/'+enc(id)+'/files')}catch(e){if(/^404:/.test(e.message))return {bytes:null,types:{}};throw e}},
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
 const rows=Array.from({length:248},(_,i)=>{const p=projects[i%6],[branch,message]=entries[i%12],sha=((789425121+i*184957237)%4294967295).toString(16).padStart(8,'0'),id='dpl_'+['Qm7xK','Bv9nP','Gk3wZ','Tp5sL','Rx2cM','Yj8aD'][i%6]+sha.slice(-4),env=branch==='main'?'Production':'Preview',status=i===1||i===12?'Building':i%8===2?'Error':i%12===5?'Canceled':'Ready';if(env==='Production'&&status==='Ready'&&!p.live)p.live=id;return {project:p.id,name:p.name,id,env,status,branch,message,sha,created:Date.now()-60000*([2,5,12,28,45,60,120,180,245,320][i]||Math.round((i-7)*139+Math.sin(i/4)*430)),url:p.name+'-'+sha+'.vercel.app',bytes:Math.round((1+i%11)*1442000),types:{Scripts:Math.round((1+i%11)*812000),Media:Math.round((1+i%11)*500000),Other:Math.round((1+i%11)*130000)}}});
 return {projects,rows};
}
