const ALTA_FILES={"wasm":{"size":39514754,"paths":["blocks/engine-000.bin","blocks/engine-001.bin","blocks/engine-002.bin","blocks/engine-003.bin","blocks/engine-004.bin","blocks/engine-005.bin","blocks/engine-006.bin","blocks/engine-007.bin","blocks/engine-008.bin","blocks/engine-009.bin","blocks/engine-010.bin","blocks/engine-011.bin","blocks/engine-012.bin","blocks/engine-013.bin","blocks/engine-014.bin"]},"pck":{"size":38172196,"paths":["r2/lm-000.bin","r2/lm-001.bin","r2/lm-002.bin","r2/lm-003.bin","r2/lm-004.bin","r2/lm-005.bin","r2/lm-006.bin","r2/lm-007.bin","r2/lm-008.bin","r2/lm-009.bin","r2/lm-010.bin","r2/lm-011.bin","r2/lm-012.bin","r2/lm-013.bin","r2/lm-014.bin","r2/lm-015.bin","r2/lm-016.bin","r2/lm-017.bin","r2/lm-018.bin","r2/lm-019.bin","r2/lm-020.bin","r2/lm-021.bin","r2/lm-022.bin","r2/lm-023.bin","r2/lm-024.bin","r2/lm-025.bin","r2/lm-026.bin","r2/lm-027.bin","r2/lm-028.bin","r2/lm-029.bin","r2/lm-030.bin","r2/lm-031.bin","r2/lm-032.bin","r2/lm-033.bin","r2/lm-034.bin","r2/lm-035.bin","r2/lm-036.bin","r2/lm-037.bin","r2/lm-038.bin","r2/lm-039.bin","r2/lm-040.bin","r2/lm-041.bin","r2/lm-042.bin","r2/lm-043.bin","r2/lm-044.bin","r2/lm-045.bin","r2/lm-046.bin","r2/lm-047.bin","r2/lm-048.bin","r2/lm-049.bin","r2/lm-050.bin","r2/lm-051.bin"]},"region":{"size":27716708,"paths":["r2/tc-000.bin","r2/tc-001.bin","r2/tc-002.bin","r2/tc-003.bin","r2/tc-004.bin","r2/tc-005.bin","r2/tc-006.bin","r2/tc-007.bin","r2/tc-008.bin","r2/tc-009.bin","r2/tc-010.bin","r2/tc-011.bin","r2/tc-012.bin","r2/tc-013.bin","r2/tc-014.bin","r2/tc-015.bin","r2/tc-016.bin","r2/tc-017.bin","r2/tc-018.bin","r2/tc-019.bin","r2/tc-020.bin","r2/tc-021.bin","r2/tc-022.bin","r2/tc-023.bin","r2/tc-024.bin","r2/tc-025.bin","r2/tc-026.bin","r2/tc-027.bin","r2/tc-028.bin","r2/tc-029.bin","r2/tc-030.bin","r2/tc-031.bin","r2/tc-032.bin","r2/tc-033.bin","r2/tc-034.bin","r2/tc-035.bin","r2/tc-036.bin","r2/tc-037.bin"]}};

(() => {
 const directFetch = window.fetch.bind(window);
 const boot = new URL(location.href);
 async function compressedResponse(desc, type, signal) {
   if (typeof DecompressionStream !== 'function') throw new Error('Обнови браузер или открой игру в Chrome, Edge или Firefox.');
   let cursor=0;
   const backlog = new Map();
   function prime() {
     for(let i=cursor; i<Math.min(desc.paths.length,cursor+4); i++) {
       if (backlog.has(i)) continue;
       const pending = async () => {
         let issue;
         for(let retry=0; retry<3; retry++) {
           try {
             const reply = await directFetch(new URL(desc.paths[i],boot), { signal });
             if(!reply.ok) throw new Error('HTTP '+reply.status);
             const buf = await reply.arrayBuffer(); if(type==="region") {reg.loaded++; reg.progress=Math.min(98,Math.round(reg.loaded/desc.paths.length*100));} return buf;
           } catch(e) {
             if(signal?.aborted) throw e;
             issue=e;
             if(retry<2) await new Promise(r=>setTimeout(r,350*(retry+1)));
           }
         }
         throw new Error('Не загрузилась часть игры. Обнови страницу. '+issue.message);
       };
       const task = pending();
       task.catch(()=>{});
       backlog.set(i, task);
     }
   }
   const chunks = new ReadableStream({
     start: prime,
     async pull(controller) {
       const i = cursor;
       if (i===desc.paths.length) {controller.close(); return;}
       try {
         const buf=await backlog.get(i);
         backlog.delete(i);
         cursor++;
         prime();
         controller.enqueue(new Uint8Array(buf));
       } catch (e) {controller.error(e);}
     }
   });
   return new Response(chunks.pipeThrough(new DecompressionStream('gzip')), {
     headers: {'Content-Type':type==='wasm'?'application/wasm':'application/octet-stream','Content-Length':String(desc.size)}
   });
 }
 
 const reg={status:0,progress:0,loaded:0,bytes:null,start() {
    if (reg.status===1) return;
    reg.status=1; reg.progress=0; reg.loaded=0; reg.bytes=null;
    const ac=new AbortController();
    const timer=setTimeout(()=>ac.abort(),160000);
    compressedResponse(ALTA_FILES.region,"region",ac.signal).then(r=>r.arrayBuffer()).then(buffer=>{
       if (buffer.byteLength!==ALTA_FILES.region.size) throw new Error("Invalid map size");
       reg.bytes=new Uint8Array(buffer);reg.status=2;reg.progress=100;
    }).catch(err=>{ console.warn(err.message);reg.status=-1; }).finally(()=>clearTimeout(timer));
 },release(){ reg.bytes=null;reg.status=0; }};
 window.altaRegionPack=reg;
 window.fetch = (input, opts) => {
   const name = new URL(input instanceof Request ? input.url : input, boot);
   if(name.href===new URL('index.wasm',boot).href) return compressedResponse(ALTA_FILES.wasm,'wasm',opts?.signal);
   if(name.href===new URL('index.pck',boot).href) return compressedResponse(ALTA_FILES.pck,'pck',opts?.signal);
   return directFetch(input,opts);
 };
})();
