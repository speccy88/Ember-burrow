// Modified DevilutionX host. See NOTICE.txt and ../DevilutionX-LICENSE.md.
'use strict';
var Module;
(()=>{
if(window.parent===window || !parent.classicBridge){location.replace('../classic.html');return}
const tr=EmberLocale.pick;
const bridge=parent.classicBridge;
const mirror=MirrorWorld();
const editing=()=>ready&&!finished&&EmberEditingText(HEAPU8);
const naming=()=>ready&&!finished&&EmberNamingHero(HEAPU8,HEAPU32);
const gold=()=>ready&&!finished?EmberGoldField(HEAPU8,HEAPU32):null;
let showedField='';
function updateControls(){
 const field=naming()?'name':gold()?'gold':'';
 if(field!==showedField){showedField=field;bridge.field(field)}
 soundtrack()
}
window.addEventListener('keydown',e=>{
 if(!editing()&&!e.isComposing)bridge.shortcut(e)
},true);
// Native clocks keep advancing while muted. Use the exact stream gain,
// sound preference and position from this pinned engine build (see f313,
// f1244, f1638 and f3066), plus the already unlocked SDL device.
function soundtrack(unlock=false){
 if(!ready||finished||!mirror.light||document.hidden){
   mirror.sounds.mute();return;
 }
 const stream=HEAPU32[602048>>2],state=stream?HEAPU32[(stream+4)>>2]:0;
 const volume=state&&HEAPU8[370771]&&!HEAPU8[981142]?HEAPF32[(state+32)>>2]:0;
 const fx=HEAPU8[602016]&&(HEAPU8[370772]&1)&&!HEAPU8[982447];
 const fxGain=fx?2**(Math.min(0,HEAP32[(389692+764)>>2])/160):0;
 const hero=HEAPU32[602072>>2];
 const boss=mirror.zone===4&&hero&&HEAPU8[hero+16173]===16;
 mirror.sounds.update(mirror.zone,volume,fxGain,unlock,boss);
}
for(const e of ['keydown','pointerdown','touchend'])window.addEventListener(e,()=>soundtrack(true),true);
document.addEventListener('visibilitychange',()=>soundtrack(true));
// A detached frame can keep its WebAudio callback and native workers alive.
// Stop them on final exit only. A cached page must still be able to resume.
let controlsTimer,saveTimer;
function dispose(){
 if(finished)return;
 finished=true;
 clearInterval(controlsTimer);clearInterval(saveTimer);
 // A partially initialized subsystem must not prevent a return to the selector.
 const release=fn=>{try{fn()}catch(e){console.warn('Emberburrow',e)}};
 release(()=>globalThis._emscripten_cancel_main_loop?.());
 release(()=>globalThis.PThread?.terminateAllThreads?.());
 release(()=>mirror.sounds.dispose());
 const sdl=Module?.SDL2,node=sdl?.audio?.scriptProcessorNode;
 if(node)release(()=>{node.onaudioprocess=null;node.disconnect()});
 if(sdl?.audio)clearInterval(sdl.audio.silenceTimer);
 if(sdl?.audioContext&&sdl.audioContext.state!=='closed')release(()=>sdl.audioContext.close().catch(()=>{}));
 release(()=>mirror.dispose?.());
 for(const canvas of document.querySelectorAll('canvas'))canvas.width=canvas.height=1;
}
window.addEventListener('pagehide',e=>{if(e.persisted)mirror.sounds.mute();else dispose()});
function world(light){
 if(!ready||finished||!mirror.set(light))return false;
 soundtrack(true);
 return true;
}
const screen=document.querySelector('#canvas');
function screenLabel(){screen.setAttribute('aria-label',tr('Jeu Emberburrow','Emberburrow game'))}
screenLabel();
window.addEventListener('ember-language',e=>{
 screenLabel();
 bridge.language(e.detail);
});
const saveRoot='/libsdl/diasurgical',savePath=saveRoot+'/devilution';
let ready=false,finished=false,queue=Promise.resolve(),storageOK=false;
let report='';
const sync=load=>new Promise((resolve,reject)=>{
 FS.syncfs(load,err=>err?reject(err):resolve());
});
function flush(){
 if(!storageOK)return Promise.reject(Error(tr('Stockage indisponible',"Storage unavailable")));
 queue=queue.catch(()=>{}).then(()=>sync(false)).catch(e=>{bridge.warn(tr('Sauvegarde impossible. Libère de l’espace avant de quitter.',"Couldn’t save. Free some space before leaving."));throw e});
 return queue;
}
function persist(){setTimeout(()=>flush().catch(()=>{}),90)}
function stop(message){
 if(finished)return;dispose();
 const fallback=ready
   ?tr('La partie a été interrompue. Relance le jeu pour retrouver ta dernière sauvegarde.',"The game stopped unexpectedly. Restart the game to return to your last save.")
   :tr('Le jeu n’a pas démarré. Vérifie le MPQ et la mémoire disponible.',"The game didn’t start. Check the MPQ and available memory.");
 bridge.failed(message||fallback);
}
// Classify failures locally. Never relay a raw exception, path or stack trace.
function engineFailure(reason){
 if(finished||ready)return stop();
 const detail=String(reason?.message||reason||'');
 if(/out of memory|insufficient memory|memory allocation|cannot allocate|mémoire insuffisante|failed to allocate|Array buffer allocation failed|WebAssembly\.Memory|bad_alloc/i.test(detail))
   return bridge.memoryFailure();
 if(/sharedarraybuffer|cross.origin.isolat|worker.*(?:limit|start|create)/i.test(detail))
   return stop(tr('Cet onglet ne peut pas lancer les tâches du jeu. Rouvre le site dans un nouvel onglet.','This tab can’t start the game workers. Reopen the site in a new tab.'));
 if(/getContext|WebGL|canvas|drawing buffer/i.test(detail))
   return stop(tr('L’affichage du jeu n’a pas pu démarrer dans cet onglet.','The game display couldn’t start in this tab.'));
 if(/network|failed to fetch|load failed|fetching|both async and sync|failed to load/i.test(detail))
   return stop(tr('Le chargement du moteur a échoué. Vérifie ta connexion et réessaie.','The game engine failed to load. Check your connection and try again.'));
 stop();
}
function gameReady(){
 if(ready||finished)return;
 ready=true;bridge.started();
 controlsTimer=setInterval(updateControls,160);soundtrack(true);
 screen.focus();
 saveTimer=setInterval(()=>{if(storageOK)flush().catch(()=>{})},20000);
 window.addEventListener('pagehide',()=>flush().catch(()=>{}));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush().catch(()=>{})});
}
function boot(){
 const bytes=bridge.take();
 if(!bytes){stop(tr('Sélectionne DIABDAT.MPQ à nouveau.',"Choose DIABDAT.MPQ again."));return}
 try{
   FS.writeFile('/DIABDAT.MPQ',bytes,{canOwn:true});
   FS.mkdirTree('/assets');
   FS.writeFile('/assets/fr.mo',mirror.catalogue,{canOwn:true});
   FS.mkdirTree(saveRoot);
   FS.mount(IDBFS,{},saveRoot);
 }catch(e){stop(tr('Chargement impossible. Ferme les autres onglets et réessaie.',"Couldn’t load. Close other tabs and try again."));throw e}
 Module.addRunDependency('profile');
 sync(true).then(()=>{storageOK=true}).catch(()=>{
   bridge.warn(tr('Stockage indisponible. Cette session risque de ne pas être sauvegardée.',"Storage unavailable. This session may not be saved."));
 }).then(()=>{
   FS.mkdirTree(savePath);
   const config=savePath+'/diablo.ini';
   const before=FS.analyzePath(config).exists?FS.readFile(config,{encoding:'utf8'}):'';
   const after=EmberLanguageProfile(before,EmberLocale.code);
   if(before!==after)FS.writeFile(config,after);
 }).finally(()=>Module.removeRunDependency('profile'));
}
window.addEventListener('error',e=>{if(e.message&&!e.message.includes('unwind'))engineFailure(e.error||e.message)});
window.addEventListener('unhandledrejection',e=>{if(e.reason!=='unwind'&&e.reason?.status!==0)engineFailure(e.reason)});
screen.oncontextmenu=e=>e.preventDefault();
screen.ondragstart=e=>e.preventDefault();
const eventMap={F1:112,F2:113,F3:114,Escape:27,Enter:13,Tab:9,Space:32,Backspace:8,End:35,ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39,Shift:16,Alt:18,Control:17};
function key(key){
 const n=eventMap[key]||key.toUpperCase().charCodeAt(0);
 const code=eventMap[key]?key:/^\d$/.test(key)?'Digit'+key:/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():'Unidentified';
 for(const type of ['keydown',...(key.length===1?['keypress']:[]),'keyup']){
   let value=type==='keypress'?key.charCodeAt(0):n;
   const ev=new KeyboardEvent(type,{key,code,bubbles:true,cancelable:true,which:value,keyCode:value,charCode:type==='keypress'?value:0});
   for(const k of ['which','keyCode','charCode'])if(!ev[k])Object.defineProperty(ev,k,{value:k==='charCode'&&type!=='keypress'?0:value});
   screen.dispatchEvent(ev);
 }
}
let right=false;
function mouse(type,x,y,b=0,buttons=0){
 screen.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:b,buttons,view:window}));
}
// SDL's browser backend uses its last motion event for button coordinates.
// A press can be the first event over the game, particularly in Safari.
// Sync that position before SDL sees the press. Never replay the click.
let lastX,lastY;
window.addEventListener('mousemove',e=>{
 if(e.target===screen){lastX=e.clientX;lastY=e.clientY}
},true);
window.addEventListener('mousedown',e=>{
 if(!e.isTrusted||e.target!==screen||document.pointerLockElement)return;
 if(e.clientX===lastX&&e.clientY===lastY)return;
 const pressed=[1,4,2,8,16][e.button]||0;
 mouse('mousemove',e.clientX,e.clientY,0,e.buttons&~pressed);
},true);
screen.addEventListener('mouseleave',()=>{lastX=lastY=undefined});
let touch=null;
function finger(e){
 if(!e.changedTouches.length)return;
 e.preventDefault();e.stopImmediatePropagation();
 const t=Array.from(e.changedTouches).find(t=>touch===null||t.identifier===touch.id);
 if(!t)return;
 const {clientX:x,clientY:y}=t;
 if(e.type==='touchstart'){
   if(touch)return;
   touch={id:t.identifier,x,y,b:right?2:0,held:false};screen.focus();mouse('mousemove',x,y);
   touch.timer=setTimeout(()=>{if(touch){mouse('mousedown',touch.x,touch.y,touch.b,touch.b?2:1);touch.held=true}},170);
 }else if(touch){
   const b=touch.b;
   if(e.type==='touchmove'){
     touch.x=x;touch.y=y;mouse('mousemove',x,y,b,touch.held?(b?2:1):0);
   }else{
     clearTimeout(touch.timer);
     if(!touch.held&&e.type==='touchend'){mouse('mousemove',x,y);mouse('mousedown',x,y,b,b?2:1)}
     if(touch.held||e.type==='touchend')mouse('mouseup',x,y,b,0);
     touch=null;right=false;bridge.spent();
   }
 }
}
for(const name of ['touchstart','touchmove','touchend','touchcancel'])window.addEventListener(name,finger,{passive:false,capture:true});
window.gameControls={world,key,flush,dispose,naming,gold,focus:()=>screen.focus(),secondary:value=>{right=value},pause:()=>window.dispatchEvent(new Event('blur')),resume:()=>{window.focus();window.dispatchEvent(new Event('focus'));screen.focus()}};
// Engine diagnostics may be untranslated or include file paths.
window.alert=message=>{console.warn(message);engineFailure(message)};
Module={
 mirror:mirror.hooks,canvas:screen,locateFile:(f,root)=>root+f+(f.endsWith('.wasm')?'?v=36':''),arguments:['--diablo','-n','--save-dir',savePath,'--config-dir',savePath,'--data-dir','/'],
 preRun:[boot],print:s=>console.log(s),printErr:s=>console.warn(s),
 saveToIndexedDB:persist,
 setStatus:s=>{if(s&&!ready&&report!==s){report=s;bridge.progress(s.startsWith('Running')?tr('Ouverture de la partie…',"Opening game…"):tr('Démarrage du jeu…',"Starting the game…"))}},
 onRuntimeInitialized:()=>{if(finished)return;mirror.install(names,bridge.light);bridge.progress(tr('Ouverture de la partie…',"Opening game…"));setTimeout(gameReady,700)},
 onAbort:engineFailure,onExit:code=>{if(code!==0)stop();else if(ready)bridge.ended()}
};
// SDL chooses the backing store for the display density. Only use the
// logical game surface to size the frame, never feed that backing store back
// into the parent's ResizeObserver (Retina can otherwise converge to 1:1).
bridge.ratio(4/3);
window.addEventListener('ember-viewport',e=>bridge.ratio(e.detail));
let names;
// Claim the single shared heap reserved by the launcher before the download.
Module.wasmMemory=bridge.takeHeap();
if(!Module.wasmMemory){stop();return}
bridge.progress(tr('Préparation des deux mondes…',"Preparing both worlds…"));
mirror.preload().then(data=>{
 if(finished){mirror.dispose?.();return}
 names=data;
 const script=document.createElement('script');
script.src='devilutionx.js?v=36';script.onerror=()=>stop(tr('Le moteur de jeu n’a pas pu démarrer. Vérifie la connexion et réessaie.',"Couldn’t start the game engine. Check your connection and try again."));document.head.appendChild(script);
}).catch(e=>{console.warn(e);stop(tr('Les graphismes d’Emberburrow n’ont pas pu être chargés. Vérifie ta connexion puis réessaie.',"Couldn’t load the Emberburrow artwork. Check your connection and try again."))});
})();
