const ALTA_FILES={"wasm":{"size":39514754,"paths":["blocks/engine-000.bin","blocks/engine-001.bin","blocks/engine-002.bin","blocks/engine-003.bin","blocks/engine-004.bin","blocks/engine-005.bin","blocks/engine-006.bin","blocks/engine-007.bin","blocks/engine-008.bin","blocks/engine-009.bin","blocks/engine-010.bin","blocks/engine-011.bin","blocks/engine-012.bin","blocks/engine-013.bin","blocks/engine-014.bin"]},"pck":{"size":79272576,"paths":["blocks/pack-000.bin","blocks/pack-001.bin","blocks/pack-002.bin","blocks/pack-003.bin","blocks/pack-004.bin","blocks/pack-005.bin","blocks/pack-006.bin","blocks/pack-007.bin","blocks/pack-008.bin","blocks/pack-009.bin","blocks/pack-010.bin","blocks/pack-011.bin","blocks/pack-012.bin","blocks/pack-013.bin","blocks/pack-014.bin","blocks/pack-015.bin","blocks/pack-016.bin","blocks/pack-017.bin","blocks/pack-018.bin","blocks/pack-019.bin","blocks/pack-020.bin","blocks/pack-021.bin","blocks/pack-022.bin","blocks/pack-023.bin","blocks/pack-024.bin","blocks/pack-025.bin","blocks/pack-026.bin","blocks/pack-027.bin","blocks/pack-028.bin","blocks/pack-029.bin","blocks/pack-030.bin","blocks/pack-031.bin","blocks/pack-032.bin","blocks/pack-033.bin","blocks/pack-034.bin","blocks/pack-035.bin","blocks/pack-036.bin","blocks/pack-037.bin","blocks/pack-038.bin","blocks/pack-039.bin","blocks/pack-040.bin","blocks/pack-041.bin","blocks/pack-042.bin","blocks/pack-043.bin","blocks/pack-044.bin","blocks/pack-045.bin","blocks/pack-046.bin","blocks/pack-047.bin","blocks/pack-048.bin","blocks/pack-049.bin","blocks/pack-050.bin","blocks/pack-051.bin","blocks/pack-052.bin","blocks/pack-053.bin","blocks/pack-054.bin","blocks/pack-055.bin","blocks/pack-056.bin","blocks/pack-057.bin","blocks/pack-058.bin","blocks/pack-059.bin","blocks/pack-060.bin","blocks/pack-061.bin","blocks/pack-062.bin","blocks/pack-063.bin","blocks/pack-064.bin","blocks/pack-065.bin","blocks/pack-066.bin","blocks/pack-067.bin","blocks/pack-068.bin","blocks/pack-069.bin","blocks/pack-070.bin","blocks/pack-071.bin","blocks/pack-072.bin","blocks/pack-073.bin","blocks/pack-074.bin","blocks/pack-075.bin","blocks/pack-076.bin","blocks/pack-077.bin","blocks/pack-078.bin","blocks/pack-079.bin","blocks/pack-080.bin","blocks/pack-081.bin","blocks/pack-082.bin","blocks/pack-083.bin","blocks/pack-084.bin","blocks/pack-085.bin","blocks/pack-086.bin","blocks/pack-087.bin","blocks/pack-088.bin","blocks/pack-089.bin","blocks/pack-090.bin","blocks/pack-091.bin","blocks/pack-092.bin","blocks/pack-093.bin","blocks/pack-094.bin","blocks/pack-095.bin","blocks/pack-096.bin","blocks/pack-097.bin","blocks/pack-098.bin","blocks/pack-099.bin","blocks/pack-100.bin","blocks/pack-101.bin","blocks/pack-102.bin","blocks/pack-103.bin","blocks/pack-104.bin","blocks/pack-105.bin","blocks/pack-106.bin"]}};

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
             return await reply.arrayBuffer();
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
 window.fetch = (input, opts) => {
   const name = new URL(input instanceof Request ? input.url : input, boot);
   if(name.href===new URL('index.wasm',boot).href) return compressedResponse(ALTA_FILES.wasm,'wasm',opts?.signal);
   if(name.href===new URL('index.pck',boot).href) return compressedResponse(ALTA_FILES.pck,'pck',opts?.signal);
   return directFetch(input,opts);
 };
})();
