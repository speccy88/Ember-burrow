// Only a user-selected Blob is stored. Never send an MPQ to a server.
// The classic engine keeps its small save files on a separate IDBFS mount.
window.Archive = (()=>{
 const problem=globalThis.EmberLocale?.problem||((fr)=>Error(fr));
  let open;
  function db(){
    if(!open)open=new Promise((ok,fail)=>{
      const q=indexedDB.open('Emberburrow-local-library',1);
      q.onupgradeneeded=()=>q.result.createObjectStore('game');
      q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();open=null};ok(q.result)};
      q.onerror=()=>fail(q.error);q.onblocked=()=>fail(Error('Storage is busy.'));
    });
    return open;
  }
  async function store(op,mode='readonly'){
    const data=await db();
    return new Promise((ok,fail)=>{
      const tx=data.transaction('game',mode);
      tx.oncomplete=()=>ok(result?.result);
      tx.onabort=()=>fail(tx.error||Error('Storage unavailable'));
      const result=op(tx.objectStore('game'));
    });
  }
  async function check(file){
    if(!file || file.size<200000000 || file.size>1024*1024*1024)
      throw problem('Choisis le fichier DIABDAT.MPQ complet. Le module de Valbois et la version de démonstration ne contiennent pas les données nécessaires.',"Choose the full DIABDAT.MPQ. The Valbois module and demo don’t contain the required data.");
    const h=new DataView(await file.slice(0,32).arrayBuffer());
    if(h.getUint32(0,true)!==0x1a51504d || h.getUint32(4,true)<32)throw problem('Ce fichier est illisible. Extrais DIABDAT.MPQ de ton installation.',"Couldn’t read this file. Extract DIABDAT.MPQ from your installation.");
    if(h.getUint32(8,true)>file.size || h.getUint32(16,true)+16*h.getUint32(24,true)>file.size || h.getUint32(20,true)+16*h.getUint32(28,true)>file.size)
      throw problem('L’archive semble incomplète. Choisis une copie complète.',"The archive seems incomplete. Choose a complete copy.");
    if(!h.getUint32(24,true)||!h.getUint32(28,true)||/^(hellfire|hf[a-z]+|spawn|emberburrow)\.mpq$/i.test(file.name||''))throw problem('Choisis le fichier du jeu de base, DIABDAT.MPQ.',"Choose the base game file, DIABDAT.MPQ.");
    return file;
  }

  const meta=()=>store(s=>s.get('details'));
  const directory=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('emberburrow-local',{create:true});
  async function clean(name){
    if(name)try{await (await directory()).removeEntry(name)}catch(e){if(e.name!=='NotFoundError')throw e}
  }
  async function load(){
    const selected=await meta();
    if(!selected)return null;
    if(!selected.path)return store(s=>s.get('archive'));
    return (await (await directory()).getFileHandle(selected.path)).getFile();
  }
  async function put(file){
    const before=await meta();
    let path=null;
    // Stream large files to the browser's private filesystem. A new name
    // keeps an existing playable copy intact until the new one is complete.
    if(navigator.storage?.getDirectory)try{
      const dir=await directory();
      const name='game-'+crypto.randomUUID()+'.mpq';
      const handle=await dir.getFileHandle(name,{create:true});path=name;
      const out=await handle.createWritable();
      await file.stream().pipeTo(out);
      if((await handle.getFile()).size!==file.size)throw Error('Incomplete copy');
    }catch(e){
      await clean(path).catch(()=>{});path=null;
      if(e.name==='QuotaExceededError')throw e;
    }
    try{
      await store(s=>{
        if(path)s.delete('archive');
        else s.put(new Blob([file],{type:'application/octet-stream'}),'archive');
        return s.put({bytes:file.size,added:Date.now(),path},'details');
      },'readwrite');
    }catch(e){await clean(path).catch(()=>{});throw e}
    await clean(before?.path).catch(()=>{});
  }
  async function remove(){
    const saved=await meta();
    await clean(saved?.path);
    await store(s=>s.clear(),'readwrite');
  }
  return {check,meta,load,put,remove};
})();
