'use strict';
const load=historyFor;
let refreshing=false;
async function refreshCurrent(){
 if(refreshing||busy)return;
 refreshing=true;$('workspace').disabled=$('account').disabled=$('refresh').disabled=true;$('notice').textContent='Refreshing workspace…';
 try{await load(api,scope,teams);refreshing=false;render();toast('Workspace updated')}catch(e){stale=true;render();$('notice').textContent='Refresh paused. '+e.message}finally{refreshing=false;$('workspace').disabled=$('account').disabled=$('refresh').disabled=false}
}
async function sync(client=api,id=scope,groups=teams){
 lock('Loading workspace…');try{await load(client,id,groups);render();dialog.close();toast('Workspace updated')}catch(e){modal('Could not refresh',`<p>${esc(e.message)}</p>`)}finally{busy=false}
}
function connect(){modal('Connect Vercel',`<p>Use a short-lived <a href="https://vercel.com/account/tokens" target="_blank" rel="noreferrer noopener">Vercel access token ↗</a> scoped to the workspace you need. Only Vercel receives it. It stays in memory until you disconnect or reload.</p><label>Access token<input id="key" class="field" placeholder="Paste your token" autocomplete="off" spellcheck="false" type="password"></label><label>Team ID (optional)<input id="teamId" placeholder="Auto-detect teams" autocomplete="off" class="field" spellcheck="false"></label><label class="flex"><input type="checkbox" id="remember" ${read('saved')?'checked':''}> Save progress in this tab</label><p>Optional: keeps filters, selections, file sizes and unfinished history metadata in session storage, readable by this origin. Never saves your token or logs. Reconnect after reload. Disconnect clears saved workspace data.</p><p class="danger" id="error"></p><div class="flex actions"><button id="submit" class="primary">Connect Vercel</button></div>`);
 $('teamId').value=read('saved')?.id||'';$('key').focus();$('key').onkeydown=e=>{if(e.key==='Enter')$('submit').click()};
 $('submit').onclick=async()=>{
  const id=$('teamId').value.trim();if(!$('key').value.trim())return $('error').textContent='Enter a Vercel token.';
  persist=$('remember').checked;const client=vercel($('key').value.trim());$('key').value='';lock('Connecting directly to Vercel…');
  try{
   const groups=id?[{name:id,id}]:await client.teams();
   if(groups.length>1){busy=false;modal('Choose workspace','<p>Select a team to load its projects and deployments.</p><div id="teams"></div>');for(const group of [...groups,{id:'',name:'Personal account'}]){const b=document.createElement('button');b.className='option';b.textContent=group.name;$('teams').append(b);b.onclick=()=>sync(client.scoped(group.id),group.id,groups)}return}
   const chosen=groups[0]?.id||'';await load(client.scoped(chosen),chosen,groups);render();dialog.close();toast('Connected to '+workspace());
  }catch(e){connect();$('error').textContent=e.message}finally{busy=false}
 };
}
function disconnect(){shutdown();forget();checkpoint=null;identity='';persist=false;sizes.clear();view='Deployments';$('engine').textContent='';menu.hidden=true;menu.replaceChildren();api=null;teams=[];scope='';stale=false;const demo=read('demo')||sample();({projects,rows}=demo);restore(demo);render();dialog.close();toast('Disconnected · Demo workspace')}
$('account').onclick=()=>api?disconnect():connect();
$('workspace').onclick=()=>popup($('workspace'),api?[...teams,{name:'Personal account',id:''}].map(g=>[g.name,()=>sync(api.scoped(g.id),g.id),g.id===scope?icon('check'):'']):[['Connect Vercel',connect],['Reset demo data',()=>{({projects,rows}=sample());reset()}],['Privacy & help',help]]);
$('refresh').onclick=()=>{if(api)return refreshCurrent();render();toast('Demo data refreshed')};
function help(){modal('Privacy & help',`<p>Vercraft is an independent browser client. Demo data is simulated. Connect to work with real deployments. Use a trusted copy and a limited token; your browser extensions can also access page content.</p><p>No analytics, CDN, proxy or saved credentials. After the local files load, the only app requests go directly to api.vercel.com. Opening the token link visits Vercel separately. Reload forgets credentials. Optional session storage retains workspace progress on this origin until you disconnect, forget it or the browser ends the tab session. Demo changes and theme use session storage too.</p><p>Search by project, branch, ID or commit. The header checkbox covers every filtered page. Smart select replaces your selection. Keep latest counts the newest deployments in each entire project, including failed builds. Current production is checked again before deletion.</p><p>Terminal supports specific API-backed commands, not a shell. File sizes are estimates, not billing data. Browser CORS restrictions, token scope, rate limits and plan permissions may limit actions.</p><button id="openTerm">${icon('terminal')} Open terminal</button>`);$('openTerm').onclick=()=>terminal()}
$('privacy').onclick=help;
function review(action,items){
 if(refreshing||items.some(d=>!rows.includes(d)))return modal('Refresh in progress or complete','<p>Review the updated deployments before continuing.</p>');
 if(items.some(d=>!projectOf(d)))return modal('Project not found','<p>Refresh the workspace and select deployments associated with a known project.</p>');
 if(stale)return modal('Refresh required','<p>Refresh this workspace before making changes.</p>');
 const deleting=action==='Delete',targets=deleting?items.filter(eligible):items;
 if(!targets.length)return modal('No eligible deployments','<p>Current production, active builds, unknown states and unmatched projects are excluded.</p>');
 const title=deleting?`Delete ${targets.length} deployment${targets.length>1?'s':''}?`:action+'?';
 const warning=deleting?'Permanent deletion can break deployment URLs and removes rollback options.':action==='Cancel build'?'This stops the active build.':action==='Redeploy'?'This starts a new build in the same environment and may change production traffic.':'This changes production traffic. Check the target carefully.';
 const confirm=api&&(deleting||['Rollback','Promote'].includes(action)||action==='Redeploy'&&targets[0].env==='Production');
 modal(title,`<p>${api?esc(workspace()):'Demo workspace · Simulation only'} — ${warning}</p>${targets.length<items.length?`<p>${items.length-targets.length} protected or ineligible skipped.</p>`:''}<div class="review">${esc(targets.map(d=>`${d.name} · ${d.env} · ${d.status}\n${d.id} · ${ago(d)} · ${d.branch}`).join('\n\n'))}</div>${confirm?`<label>Type ${action.toUpperCase()} to confirm<input id="verify" class="field" autocomplete="off" spellcheck="false"></label>`:''}<div class="actions flex"><button id="back">Go back</button><button id="execute" class="primary ${deleting?'danger':''}" ${confirm?'disabled':''}>${api?'':'Simulate '}${action}</button></div>`);
 $('back').onclick=()=>dialog.close();if(confirm)$('verify').oninput=e=>$('execute').disabled=e.target.value!==action.toUpperCase();$('execute').onclick=()=>execute(action,targets);
}
function simulate(action,d){const p=projectOf(d);if(action==='Delete')rows=rows.filter(r=>r!==d);else if(action==='Cancel build')d.status='Canceled';else if(action==='Redeploy')rows.unshift({...d,id:'dpl_'+Date.now(),created:Date.now(),status:'Building'});else{p.live=d.id;d.env='Production'}}
async function execute(action,targets){if(action==='Delete'){selected=new Set(targets.map(d=>d.id));saveView()}let stop=false,done=0,problem='';lock('Checking targets…',targets.length>1?()=>stop=true:null);
 for(const d of targets){if(stop)break;try{
  $('progress').textContent=`${action} · ${done+1} of ${targets.length} · ${d.name}`;
  if(api){
   if(action==='Delete'){
    const p=await api.project(d.project);if(stop)break;
    if(p.id!==d.project)throw Error('Project could not be verified.');
    const current=p.targets?.production?.id;
    if(!current&&(p.targets?.production||rows.some(x=>x.project===d.project&&x.env==='Production'&&x.status==='Ready')))throw Error('Production target unavailable. Deletion blocked.');
    if(current===d.id)throw Error('Current production deployment protected.');
   }
   await api.change(action,d);
  }else simulate(action,d);
  done++;if(action==='Delete'){selected.delete(d.id);saveView()}
 }catch(e){problem=d.id+': '+e.message;break}}
 if(api){try{$('progress').textContent='Refreshing workspace…';await load(api,scope,teams)}catch(e){stale=true;problem+=' Refresh failed: '+e.message}}
 if(action!=='Delete')selected.clear();render();busy=false;modal(action+' · '+(problem||stop?'Stopped':'Complete'),`<p>${done} of ${targets.length} ${api?'requests accepted by Vercel. Refresh to check final status.':'actions simulated.'}</p><p class="danger">${esc(problem)}</p>`);
}
const usage=`Commands · optional vc or vercel prefix
  ls [project]           List deployments
  projects ls            List project names
  inspect <id>           Deployment details
  logs <id>              Build logs
  domains ls <project>   Project domains
  rm <id> [id …]         Review deletion
  rollback <id>          Previous production release
  promote <id>           Promote a preview
  redeploy <id>          Start a new build
  cancel <id>            Stop a build
  keep <n>               Select older filtered deployments per project
  refresh                Reload workspace
Use an exact ID or deployment hostname. No shell or arbitrary flags.`;
function terminal(){modal('Terminal',`<p>${esc(workspace())} · Vercel API commands</p><pre id="output">${esc(usage)}</pre><div class="flex"><input class="field" id="cmd" placeholder="vc ls" spellcheck="false" autocomplete="off"><button class="primary" id="run">Run</button></div>`,true);const cmd=$('cmd'),out=$('output'),run=$('run');cmd.focus();cmd.onkeydown=e=>{if(e.key==='Enter')run.click()};run.onclick=async()=>{
 const [op,...args]=cmd.value.trim().replace(/^(vc|vercel)\s+/,'').split(/\s+/);cmd.value='';run.disabled=true;out.textContent='Running…';
 try{
 const id=args[0];const project=name=>projects.find(p=>p.id===name||p.name===name);
 if(op==='help'||!op)out.textContent=usage;
 else if(op==='ls'&&args.length<=1)out.textContent=rows.filter(d=>!id||d.name===id).map(d=>`${d.name}  ${d.id}  ${d.env}  ${d.status}`).join('\n')||'No matches';
 else if(op==='projects'&&args.join(' ')==='ls')out.textContent=projects.map(p=>p.name).join('\n')||'No projects';
 else if(op==='domains'&&id==='ls'&&args.length===2&&project(args[1]))out.textContent=api?(await api.domains(project(args[1]).id)||'No domains'):'Connect to load domains.';
 else if(op==='keep'&&args.length===1&&Number.isSafeInteger(+id)&&+id>0)keep(+id);
 else if(op==='refresh'&&!args.length){dialog.close();$('refresh').click()}
 else if(['inspect','logs','rm','redeploy','cancel','promote','rollback'].includes(op)&&id&&(args.length===1||op==='rm')){
 const items=[...new Set(args.map(x=>byId(x)||rows.find(d=>d.url===x)))];if(items.includes(undefined))throw Error('Unknown deployment. Run ls for exact IDs.');const d=items[0];
 if(op==='inspect')out.textContent=info(d);
 else if(op==='logs')return logs(d);
 else if(op==='rm')review('Delete',items);
 else if(op==='redeploy'&&!active(d))review('Redeploy',items);
 else if(op==='cancel'&&active(d))review('Cancel build',items);
 else if(['promote','rollback'].includes(op)&&d.status==='Ready'&&!live(d)&&!!d.project&&(op==='rollback')===(d.env==='Production'))review(op==='rollback'?'Rollback':'Promote',items);
 else throw Error('This deployment is not eligible for that action.');
 }else throw Error('Unsupported command or arguments. Type help.');
 }catch(e){out.textContent=e.message}finally{run.disabled=false;cmd.focus()}
}}
$('terminal').onclick=terminal;document.addEventListener('keydown',e=>{if(dialog.open||busy)return;if(e.key==='Escape')menu.hidden=true;if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();terminal()}else if(e.key==='/'&&e.target.tagName!=='INPUT'){e.preventDefault();menu.hidden=true;if(view!=='Deployments')navigate('Deployments');$('query').focus()}});
window.addEventListener('pagehide',()=>{shutdown();if(dialog.open){dialog.close();dialog.replaceChildren()}api=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});init();
