(() => {
 const key='vercraft.tab.theme', media=matchMedia('(prefers-color-scheme: dark)'), root=document.documentElement
 let mode='system'
 try{mode=sessionStorage.getItem(key)||mode}catch{}
 function apply(value){
   root.dataset.theme=['light','dark'].includes(value)?value:'system'
   root.classList.toggle('dark',root.dataset.theme==='system'?media.matches:root.dataset.theme==='dark')
 }
 apply(mode)
 media.addEventListener('change',()=>apply(root.dataset.theme))
 document.addEventListener('appearance',e=>{apply(e.detail);try{sessionStorage.setItem(key,root.dataset.theme)}catch{}})
})()
