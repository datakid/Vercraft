const paths={
 system:'M2 4h20v13H2zM12 17v4m-5 0h10',light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',dark:'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
 git:'M9 22v-3c-4 1-4-2-6-2m12 5v-4a4 4 0 0 0-1-2c4-.5 7-2 7-7a5 5 0 0 0-1.5-3.5A5 5 0 0 0 19 2l-4 1.5a15 15 0 0 0-6 0L5 2a5 5 0 0 0-.5 3.5A5 5 0 0 0 3 9c0 5 3 6.5 7 7a4 4 0 0 0-1 2v2',
 external:'M5 19 19 5M6 5h13v13',moon:'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 key:'M10 10a6 6 0 1 1 4 4l-3 3H8v3H3v-4zM17 7h.2',eye:'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',users:'M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2q0-5 7-5t7 5v2M16 3q7 4 0 8m2 4q4 1 4 6',triangle:'M2 20 12 3l10 17Z',arrow:'M3 12h18m-7-7 7 7-7 7',lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',keyboard:'M2 5h20v14H2Zm4 4h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8'
}
export function icon(el,name){const size=({external:14,lock:15,moon:21,sun:21})[name]||19;el.innerHTML=`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="${name==='triangle'?'currentColor':'none'}"><path d="${paths[name]}"/></svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
