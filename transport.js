'use strict';
let nextRequest=0,queue=Promise.resolve(),worker,serial=0,paused=false;
const pending=new Map(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function summarize(files){
 if(!Array.isArray(files))throw Error('Invalid file listing');
 let bytes=null;const types={};const stack=[...files];while(stack.length){const f=stack.pop();if(Array.isArray(f.children)){for(const x of f.children)stack.push(x);continue}if(!Number.isFinite(f.size)||f.size<0)continue;
 const ext=(f.name||'').split('.').pop().toLowerCase();const type=/^(js|ts|jsx|tsx|mjs|cjs|wasm)$/.test(ext)?'Scripts':/^(png|webp|jpg|gif|svg|avif|jpeg|mp4|mp3|webm)$/.test(ext)?'Media':/^(css|html|scss)$/.test(ext)?'Markup & styles':/^(woff2?|ttf|otf)$/.test(ext)?'Fonts':/^(json|csv|xml)$/.test(ext)?'Data':'Other';types[type]=(types[type]||0)+f.size;bytes=(bytes||0)+f.size}
 return {bytes,types};
}
async function request({path,method,body,team,token},notify){
 const url=new URL('https://api.vercel.com/'+path);if(url.origin!=='https://api.vercel.com')throw Error('Invalid endpoint');if(team)url.searchParams.set('teamId',team);
 for(let attempt=0;;attempt++){
 const wait=nextRequest-Date.now();if(method!=='GET'&&wait>1500)throw Error('Rate limit pause. Check status and review again after '+new Date(nextRequest).toLocaleTimeString());if(wait>120000)throw Error('Rate limit reached. Resume after '+new Date(nextRequest).toLocaleTimeString());if(wait>1500)notify('Waiting for API capacity until '+new Date(nextRequest).toLocaleTimeString());if(wait>0)await sleep(wait);
 nextRequest=Date.now()+360;let res;
 try{res=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(45000)})}catch{if(method==='GET'&&attempt<2){nextRequest=Date.now()+1500*(attempt+1);continue}throw Error('No response from Vercel. Check your network and CORS permissions. Refresh before retrying changes.')}
 const data=await res.json().catch(()=>null),reset=Number(res.headers.get('x-ratelimit-reset'))*1000;
 if(res.headers.get('x-ratelimit-remaining')==='0'&&reset>Date.now())nextRequest=Math.max(nextRequest,reset+1000);
 if(res.status===429||res.status>=500){const retry=res.headers.get('retry-after');const deadline=retry?(Number.isFinite(+retry)?Date.now()+Number(retry)*1000:Date.parse(retry)):0;nextRequest=Math.max(nextRequest,deadline||0,res.status===429?reset:0,Date.now()+Math.min(60000,(res.status===429?5000:1000)*2**attempt))+Math.random()*600;
 if(method==='GET'&&attempt<4)continue}
 if(!res.ok)throw Error(`${res.status}: ${data?.error?.message||'Vercel rejected this request.'}`.replaceAll(token,'[redacted]')+(res.status===429?' Retry after '+new Date(nextRequest).toLocaleTimeString():''));
 if(!data&&![204,202].includes(res.status))throw Error('Unexpected response. Refresh to verify.');
 return path.endsWith('/files')?summarize(data):data;
 }
}
function enqueue(options,notify){const result=queue.then(()=>request(options,notify));queue=result.catch(()=>{});return result}
if(typeof document==='undefined')self.onmessage=async({data:{id,options}})=>{try{const value=await enqueue(options,message=>postMessage({id,message}));postMessage({id,value})}catch(e){postMessage({id,error:e.message})}};
function report(message){const out=document.getElementById('progress');if(out)out.textContent=message}
function shutdown(){worker?.terminate();worker=null;for(const job of pending.values())job.reject(Error('Session ended'));pending.clear()}
function fallback(){paused=true;worker?.terminate();worker=null;document.getElementById('engine').textContent='Browser fallback';for(const {options,resolve,reject} of pending.values()){if(options.method==='GET')enqueue(options,report).then(resolve,reject);else reject(Error('Worker stopped. Verify the operation in Vercel before retrying.'))}pending.clear()}
function dispatch(options){if(!worker&&!paused){try{worker=new Worker('transport.js');worker.onerror=fallback;worker.onmessageerror=fallback;worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;if(data.message)return report(data.message);pending.delete(data.id);if(data.error)job.reject(Error(data.error));else job.resolve(data.value)};document.getElementById('engine').textContent='Worker active'}catch{fallback()}}
 if(!worker)return enqueue(options,report);
 return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{options,resolve,reject});try{worker.postMessage({options,id})}catch{fallback()}})}
let saveView=()=>{};
