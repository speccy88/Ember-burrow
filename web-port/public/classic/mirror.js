// Emberburrow presentation for the 21cf11243 build. The live DX session is
// authoritative in both worlds. No player, monster, save or map writes here.
'use strict';
function MirrorWorld(){
 let english=globalThis.EmberLocale?.english===true;
 let labelSets,aliasBuffer=0;
 let heap, words, view, arena=0, aliases, colors, keys, spans, land, buttons, palette;
 let hd,catalogue,lighting=0;
 let enabled=false, installed=false, zone=-1, bytes=0, banks=[];
 const sounds=MirrorSound(refresh,()=>typeof Module==='undefined'?null:Module.SDL2?.audioContext,()=>land);
 const packs=['mirror','mirror-ui','mirror-wide','mirror-items','mirror-props','mirror-interface'];
 async function fetchPack(name){
   const response=await fetch('mirror/'+name+(name==='fr.mo'?'?v=41':'?v=36'));
   if(!response.ok)throw Error('Ressource manquante '+name);
   if(name.endsWith('.json'))return response.json();
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(bytes[0]!==31||bytes[1]!==139)return bytes;
   const data=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Uint8Array(await new Response(data).arrayBuffer());
 }
 function refresh(){
   if(heap!==HEAPU8 || heap.buffer!==wasmMemory.buffer){
     if(HEAPU8.buffer!==wasmMemory.buffer)updateMemoryViews();
     heap=HEAPU8;words=new Int32Array(heap.buffer);view=new DataView(heap.buffer);
   }
   return heap;
 }
 function tiles(raw){
   const list=[],v=new DataView(raw.buffer,raw.byteOffset,raw.length);
   for(let i=0;i<raw.length;){
     const w=v.getUint16(i,true),h=v.getUint16(i+2,true);
     if(!w||!h||i+4+w*h>raw.length)throw Error('Décor incomplet');
     list.push({w,h,px:raw.subarray(i+4,i+4+w*h)});i+=4+w*h;
   }
   return list;
 }
 async function preload(){
   const [pairs,both,raw,map,btn,poses,extra,fr,detail]=await Promise.all([
    Promise.all(packs.map(n=>Promise.all([fetchPack(n+'.gz'),fetchPack(n+'-index.gz')]))),
    Promise.all([fetchPack('aliases.json'),fetchPack('aliases.en.json')]),fetchPack('land.gz'),fetchPack('land.json'),fetchPack('buttons.gz'),
    fetchPack('mirror-fallback.gz'),fetchPack('mirror-extra-index.gz'),fetchPack('fr.mo'),loadEmberHD(fetchPack,refresh)]);
   catalogue=fr;hd=detail;labelSets=both;
   const names=both[+english];
   if(both[0].length!==both[1].length)throw Error('Incomplete label bank');
   palette=raw.slice(0,768);
   const frames=tiles(raw.subarray(768));
   if(frames.length!==46||btn.length!==8520||names.length<1900)throw Error('Ressources incomplètes');
   buttons=btn;
   land=EmberLand(refresh,Object.fromEntries(Object.entries(map).map(([k,v])=>[k,frames[v]])));
   keys=new Map();spans=new Set();
   function index(bytes,frames,shift,bank=0){
     if(bytes.byteLength%16!==0)throw Error('Index incomplet');
     const v=new DataView(frames.buffer,frames.byteOffset,frames.byteLength),a=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
     for(let j=0;j<a.length;j+=4){
       const h=a[j], offset=a[j+1], length=a[j+2], source=a[j+3];
       if(length<=6||offset+length>frames.length||v.getUint16(offset,true)!==6)throw Error('Index invalide');
       keys.set(source*4294967296+h,{pos:offset+shift,length,source,addr:0,bank,id:j>>2,w:v.getUint16(offset+2,true),h:v.getUint16(offset+4,true)});spans.add(source);
     }
   }
   banks=[];bytes=0;
   for(const [bank,ids] of pairs){
     index(ids,bank,bytes,banks.length);
     if(bytes===0){index(poses,bank,bytes);index(extra,bank,bytes)}
     banks.push(bank);bytes+=bank.length;
   }
   return names;
 }
 function install(names,light){
   const sourceBytes=bytes;
   const wrappers=(sourceBytes+7)&~7;
   const labels=wrappers+keys.size*8;
   arena=_malloc(labels+65536+8192);
   if(!arena)throw Error('Mémoire insuffisante');
   refresh();
   let offset=arena;
   for(const bank of banks){heap.set(bank,offset);offset+=bank.length}
   banks.length=0;
   let p=arena+wrappers;
   for(const a of keys.values()){
     words[p>>2]=arena+a.pos;words[(p>>2)+1]=a.length-6;a.addr=p;p+=8;
   }
   aliasBuffer=arena+labels;
   aliases=MirrorAliases(names,refresh,aliasBuffer,65536,english);
   colors=MirrorPalette(refresh,arena+labels+65536,palette);
   // CLX originals use different ramps. Keep the hue and black level of
   // the Emberburrow palette as each light index attenuates a replacement.
   lighting=arena+labels+65536+4096;
   for(let level=0;level<16;level++)for(let i=0;i<256;i++){
     heap[lighting+level*256+i]=!i||level===15?0:Math.min((i&240)+15,i+Math.round(level*(18-(i&15))/17))
   }
   installed=true;
   set(light,true);
 }
 // DX builds the panel once into three SDL surfaces. Retain both
 // versions in JS, so switching also updates the cached panel in place.
 const panels=new Map();
 function unpack(start,n,w,h,blank){
   const data=blank.slice();
   let row=0,i=0;
   for(let k=start+6;k<start+n;){
     const c=heap[k++];
     if(c<128){if(!c)return;i+=c;continue}
     const count=c<191?191-c:256-c;
     row=h-1-Math.floor(i/w);
     if(row<0||i%w+count>w)return;
     const pos=row*w+i%w;
     if(c<191)data.fill(heap[k++],pos,pos+count);
     else {data.set(heap.subarray(k,k+count),pos);k+=count}
     i+=count;
   }
   return i===w*h?data:null;
 }
 function cachePanel(out,id,start,n,a){
   const s=words[out>>2]>>2;
   const w=words[s+2],h=w===640?144:88,base=words[s+5];
   if(!s||!base||base+w*h>heap.length||words[s+4]!==w||words[s+3]<h||w!==view.getUint16(start+2,true)||h!==view.getUint16(start+4,true))return;
   const blank=heap.slice(base,base+w*h);
   const dark=unpack(start,n,w,h,blank),light=unpack(arena+a.pos,a.length,w,h,blank);
   if(dark&&light)panels.set(id,{s,base,w,dark,light,lit:false,baked:false});
 }
 function swapPanels(){
   for(const panel of panels.values()){
     const {s,w,base,dark,light,lit}=panel;
     if((lit===enabled&&panel.baked)||words[s+5]!==base||words[s+2]!==w||words[s+4]!==w)continue;
     const from=lit?light:dark,to=enabled?light:dark;
     // Buttons are painted into the outside margins after the initial draw.
     // Skip stale surfaces following unload and preserve all such additions.
     let bad=0;
     for(let i=0;i<from.length;i+=73)if((w!==640||i%w>=85&&i%w<=555)&&heap[base+i]!==from[i])bad++;
     if(bad>from.length/2500)continue;
     if(!panel.baked){
       if(w===640){
         for(let i=0;i<dark.length;i++)if(i%w<83||i%w>555)dark[i]=heap[base+i];
         for(let b=0;b<6;b++)for(let j=0;j<20;j++){
           const a=(20*b+j)*71;
           light.set(buttons.subarray(a,a+71),([25,51,91,117,25,51][b]+j)*640+(b<4?9:560));
         }
       }
       panel.baked=true;
     }
     for(let i=0;i<from.length;i++){
       if(heap[base+i]===from[i])heap[base+i]=to[i];
     }
     panel.lit=enabled;
   }
 }
 function sprite(ptr,out,pos,style){
   if(!installed||!ptr)return ptr;
   refresh();
   const start=words[ptr>>2], bytes=words[(ptr>>2)+1];
   if(start<=0||start+6>heap.length||bytes<1||start+bytes+6>heap.length)return ptr;
   const header=heap[start]|(heap[start+1]<<8), n=bytes+header;
   if(header!==6)return ptr;
   if(enabled&&start===words[1010896>>2]+12){
     hd?.folio(out,pos);return keys.get(0x45424348)?.addr||ptr
   }
   if(enabled&&view.getUint16(start+2,true)===63){
     const list=words[1010908>>2];
     if(list>0&&words[list>>2]===6)for(let j=0;j<6;j++)if(start===list+words[(list>>2)+j+1])return keys.get(0x45424230+j)?.addr||ptr;
   }
   if(enabled&&hd&&style===0){
     const list=words[1009760>>2];
     if(list>0&&list+44<heap.length&&words[list>>2]===9)
       for(let i=1;i<=8;i++)if(start===list+words[(list>>2)+1+i])hd.plus(i);
   }
   if(!spans.has(n))return ptr;
   // Multiple levels reuse addresses, so never identify a sprite by pointer.
   let h=2166136261;
   for(let i=start,end=start+n;i<end;i++)h=Math.imul(h^heap[i],16777619);
   const a=keys.get(n*4294967296+(h>>>0));
   if(!a||a.source!==n)return ptr;
   if(enabled&&a.bank!==0)hd?.sprite(a,out,pos,style);
   if(h>>>0===517239346||h>>>0===3180019233||h>>>0===4167022392){cachePanel(out,h,start,n,a);return ptr}
   return enabled?a.addr:ptr;
 }
 // Both banks are resident when Settings is open. Replace them in this
 // callback so the very first frame after the native change is consistent.
 function language(tag){
   const code=String.fromCharCode(tag&255,tag>>>8);
   if(!installed||!['fr','en'].includes(code)||english===(code==='en'))return;
   english=code==='en';
   globalThis.EmberLocale?.choose?.(code);
   aliases=MirrorAliases(labelSets[+english],refresh,aliasBuffer,65536,english);
   hd?.language(english);
   if(typeof dispatchEvent==='function'&&typeof CustomEvent==='function')
     dispatchEvent(new CustomEvent('ember-language',{detail:code}));
 }
 const hooks={language,sprite,ground:(o,t,p,z)=>{
    zone=z;refresh();swapPanels();const plate=land.ground(o,t,p,z,!!hd);hd?.begin(o,z,plate);
 },terrain:(...args)=>{if(zone>4||!hd)land.terrain(...args)},label:(p,out,rect,style)=>{
   const v=aliases&&!hd?.heroName(out,rect)?aliases(p):p;
   if(out&&rect&&style)hd?.label(v,out,rect,style);
   return v
 },
 palette:(pal,src,first,n)=>colors?colors(pal,src,first,n):src,
 soundLoad:sounds.load,soundPlay:sounds.play,
 stat:(i,p)=>hd?.stat(i,i&&aliases?aliases(p):p),
 progress:(mode,value)=>{
   refresh();
   const player=words[602072>>2];
   hd?.progress(mode,value,player?heap[player+16173]:0,enabled)
 },
 story:(out,id)=>hd?.story(out,id),menu:(out,base,sel)=>hd?.menu(out,base,sel),
 object:(...args)=>hd?.object(...args)||0,hero:(...args)=>hd?.hero(...args)||0,actor:(...args)=>hd?.actor(...args)||0,
 setting:(...args)=>hd?.setting(...args,aliases),
 stage:p=>{if(p===3)zone=-1;hd?.stage(p)},shading:p=>p>=933940&&p<938036&&(p-933940)%256===0?lighting+p-933940:p};
 function set(light,boot=false){
   if(!installed)return false;
   enabled=!!light;hd?.clear();hd?.world(enabled);sounds.world(enabled);
   wasmExports.setMirrorLight(enabled?1:0);
   refresh();
   if(!boot)swapPanels();
   if(!boot&&colors)colors.refresh(wasmExports.refreshMirrorPalette);
   if(!boot)wasmExports.redrawMirror();
   return true;
 }
 function dispose(){
   hd?.dispose();hd=null;
   banks.length=0;keys?.clear();spans?.clear();
   labelSets=catalogue=aliases=colors=land=null;
 }
 return {dispose,preload,install,hooks,set,sounds,get light(){return enabled},get zone(){return zone},get catalogue(){return catalogue}};
}
