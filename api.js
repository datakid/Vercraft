const enc=encodeURIComponent
function normalize(d,project){
 const m=d.meta||{},git=d.gitSource||{},k=['github','gitlab','bitbucket'].find(p=>m[p+'CommitRef'])||'github'
 const cap=s=>s[0].toUpperCase()+s.slice(1).toLowerCase()
 const row={id:d.uid||d.id,project:d.projectId||project,name:d.name,url:d.url,created:Number(d.created||d.createdAt),status:cap(d.readyState||d.state||'unknown'),env:d.customEnvironment?.slug||d.customEnvironmentId||cap(d.target||'preview'),custom:d.customEnvironmentId||d.customEnvironment?.id,branch:m[k+'CommitRef']||git.ref||'',message:m[k+'CommitMessage']||m.gitCommitMessage||'',sha:m[k+'CommitSha']||git.sha||''}
 if(!row.id||!row.created||row.project!==project)throw Error('Invalid deployment response')
 row.search=Object.values(row).join(' ').toLowerCase()
 return row
}
export function vercel(net,team=''){
 const call=(path,...args)=>net.request(path+(team?(path.includes('?')?'&':'?')+'teamId='+enc(team):''),...args)
 async function page(path,key,params){
  const query=new URLSearchParams({limit:100})
  for(const [k,v] of Object.entries(params))if(v)query.set(k,v)
  const data=await call(path+'?'+query)
  if(!Array.isArray(data?.[key]))throw Error('Incomplete '+key+' response')
  return {items:data[key],next:data.pagination?.next||null}
 }
 return {
  files:(id,file,path)=>file?call('v8/deployments/'+enc(id)+'/files/'+enc(file)+'?path='+enc(path),'GET',undefined,undefined,true):call('v6/deployments/'+enc(id)+'/files'),
  teams:until=>page('v2/teams','teams',{until}),
  projects:from=>page('v10/projects','projects',{from}),
  project:id=>call('v9/projects/'+enc(id)),
  async deployments(projectId,params){
   const {items,next}=await page('v6/deployments','deployments',{projectId,...params})
   return {items:items.map(d=>normalize(d,projectId)),next}
  },
  logs:async id=>(await call('v3/deployments/'+enc(id)+'/events?limit=1000&follow=0')).map(e=>e.text||e.payload?.text).filter(Boolean).join('\n'),
  remove:(d,stop)=>call('v13/deployments/'+enc(d.id),'DELETE',undefined,stop),
  change(action,d){
   switch(action){
    case 'Redeploy':return call('v13/deployments?forceNew=1','POST',{name:d.name,deploymentId:d.id,...(d.custom?{customEnvironmentSlugOrId:d.custom}:d.env==='Production'?{target:'production'}:{})})
    case 'Rollback':return call('v1/projects/'+enc(d.project)+'/rollback/'+enc(d.id),'POST')
    case 'Promote':return call('v10/projects/'+enc(d.project)+'/promote/'+enc(d.id),'POST')
    default:throw Error('Unsupported action')
   }
  }
 }
}
