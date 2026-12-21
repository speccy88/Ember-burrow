// Fetch only after the player chooses a world. No user files are written to the deployment.
window.CloudGame=(()=>{
 const tr=globalThis.EmberLocale?.pick||((fr)=>fr);
 const problem=globalThis.EmberLocale?.problem||((fr)=>Error(fr));
 const endpoint='/api/archive';
 // Retain only verified ranges in the open launcher after a transient failure.
 // A retry must first receive fresh release metadata for the same file.
 let partial=null;
 function release(buffer){
   // WebKit can retain hundreds of MiB of completed response buffers until
   // a later collection. Only release private, already copied bytes.
   try{buffer.transfer?.(0)}catch{}
 }
 function discard(){if(partial)release(partial.buffer);partial=null}
 globalThis.addEventListener?.('pagehide',discard);
 async function info(){
   try{
     const r=await fetch(endpoint,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
     if(!r.ok){discard();return null}
     const data=await r.json();
     if(!data.available||!Number.isSafeInteger(data.bytes)||data.bytes<200000000||data.bytes>1073741824||
       !Number.isSafeInteger(data.chunkSize)||data.chunkSize<1048576||data.chunkSize>16777216||typeof data.version!=='string'||!/^[a-f0-9]{64}$/.test(data.version)){discard();return null}
     return data;
   }catch{return null}
 }
 async function readRange(r,out,offset,len){
   if(!r.body?.getReader){
     const bytes=await r.arrayBuffer();
     try{
       if(bytes.byteLength!==len)throw Error('Incomplete part');
       out.set(new Uint8Array(bytes),offset);
     }finally{release(bytes)}
     return;
   }
   const reader=r.body.getReader();
   let filled=0;
   try{
     for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       // A malformed range must never overwrite a neighbouring part.
       const n=value.byteLength;
       if(n>len-filled)throw Error('Long part');
       out.set(value,offset+filled);
       filled+=n;
       if(!value.byteOffset&&value.buffer.byteLength===n)release(value.buffer);
     }
     if(filled!==len)throw Error('Incomplete part');
   }catch(e){await reader.cancel().catch(()=>{});throw e}
   finally{reader.releaseLock()}
 }
 async function load(meta,library,progress,signal){
   if(signal.aborted)throw Error('Cancelled');
   const existing=library?.cachedCloud(meta.version);
   if(existing&&existing.byteLength===meta.bytes){discard();return existing}
   const chunks=Math.ceil(meta.bytes/meta.chunkSize);
   if(partial&&(partial.version!==meta.version||partial.buffer.byteLength!==meta.bytes||partial.chunkSize!==meta.chunkSize))discard();
   const state=partial||{version:meta.version,chunkSize:meta.chunkSize,
     buffer:library?library.allocate(meta.bytes):new ArrayBuffer(meta.bytes),
     complete:new Uint8Array(chunks),done:0};
   partial=null;
   const {buffer,complete}=state,out=new Uint8Array(buffer);
   let next=0,failed=false,invalid=false;
   function note(){
     progress(tr('Chargement du jeu · ',"Loading game · ")+Math.round(state.done/1048576)+tr(' sur '," of ")+Math.round(meta.bytes/1048576)+tr(' Mo'," MB"),state.done,meta.bytes);
   }
   note();
   async function lane(){
     while(!failed&&!signal.aborted&&next<chunks){
       const id=next++;
       if(complete[id])continue;
       const offset=id*meta.chunkSize,len=Math.min(meta.chunkSize,meta.bytes-offset);
       for(let attempt=0;attempt<4;attempt++){
         if(signal.aborted||failed)return;
         const ac=new AbortController(),cancel=()=>ac.abort();
         signal.addEventListener('abort',cancel,{once:true});
         const timer=setTimeout(cancel,90000);
         try{
           const r=await fetch(endpoint+'/'+id+'?v='+encodeURIComponent(meta.version),{credentials:'omit',cache:attempt?'reload':'default',redirect:'error',signal:ac.signal});
           if([401,403,404].includes(r.status)||r.ok&&(r.headers.get('X-Archive-Version')!==meta.version||r.headers.get('X-Archive-Offset')!==String(offset))){
             invalid=failed=true;cancel();return;
           }
           if(!r.ok)throw Error('Unavailable');
           await readRange(r,out,offset,len);
           if(ac.signal.aborted)throw Error('Interrupted');
           complete[id]=1;state.done+=len;note();break;
         }catch(e){
           cancel();
           if(signal.aborted||failed)return;
           if(attempt===3){failed=true;return}
           await new Promise(resolve=>setTimeout(resolve,500*2**attempt));
         }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
       }
     }
   }
   // Let every writer finish before publishing, dropping or reusing memory.
   await Promise.all([lane(),lane(),lane()]);
   if(signal.aborted){release(buffer);throw Error('Cancelled')}
   if(invalid){release(buffer);throw problem('Les données du jeu ont changé ou sont indisponibles. Relance le jeu.',"Game data changed or is unavailable. Restart the game.")}
   if(failed){
     partial=state;
     throw problem('Chargement interrompu. Clique sur « Jouer » pour reprendre.',"Loading interrupted. Select Play to resume.");
   }
   if(state.done!==meta.bytes||out[0]!==77||out[1]!==80||out[2]!==81||out[3]!==26){
     release(buffer);throw problem('La copie en ligne est incomplète.','The online copy is incomplete.');
   }
   library?.saveCloud(meta.version,buffer);
   return buffer;
 }
 return {info,load,discard};
})();
