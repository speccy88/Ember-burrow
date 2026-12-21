'use strict';
// Exercise the real loader, its child frame and error recovery without storage or an MPQ.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(search,parent){
 const elements=new Map(),listeners={};
 function el(key){
   if(!elements.has(key))elements.set(key,{
     attrs:{},style:{},lastChild:{},classList:{add(){},remove(){},toggle(){}},
     setAttribute(k,v){this.attrs[k]=v},querySelector(k){return el(key+' '+k)},
     querySelectorAll(){return []},addEventListener(){},appendChild(node){this.child=node},
     remove(){this.removed=true},focus(){},showModal(){this.open=true},
     close(value){this.open=false;this.returnValue=value;this.onclose?.()}
   });
   return elements.get(key)
 }
 const env={
   document:{body:el('bodyElement'),head:el('head'),documentElement:{},
     getElementById:el,createElement:tag=>({style:{},remove(){this.removed=true},tag}),
     createTreeWalker:()=>({nextNode:()=>null}),addEventListener(){},querySelector:el,querySelectorAll(){return []}},
   parent,location:{search,href:'https://example.test/'+search},history:{replaceState(){}},
   Event,dispatchEvent(){},URLSearchParams,URL,AbortController,TextEncoder,NodeFilter:{SHOW_TEXT:4},ResizeObserver:class {observe(){}},
   addEventListener(name,fn){
     const before=listeners[name];
     listeners[name]=before?event=>{before(event);fn(event)}:fn
   },clearInterval(){},clearTimeout(){},setTimeout(){},console:{warn(){},log(){}}
 };
 env.window=env;
 const run=file=>vm.runInNewContext(source(file),env,{filename:file});
 run('locale.js');
 return {env,el,run,listeners}
}
function checkMouse({el,env,listeners}){
 const canvas=el('#canvas'),motion=[];
 env.MouseEvent=class {constructor(type,options){Object.assign(this,options,{type})}};
 canvas.dispatchEvent=e=>{
   assert.equal(e.type,'mousemove');
   motion.push([e.clientX,e.clientY,e.buttons]);
   listeners.mousemove({...e,target:canvas});
 };
 const click={target:canvas,clientX:52,clientY:46,button:0,buttons:1,isTrusted:true};
 listeners.mousedown(click);
 listeners.mousedown(click);
 listeners.mousemove({...click,clientX:58});
 listeners.mousedown({...click,clientX:58});
 listeners.mousedown({...click,button:2,buttons:3,clientX:60});
 listeners.mousedown({...click,isTrusted:false});
 listeners.mousedown({...click,target:el('other')});
 env.document.pointerLockElement=canvas;
 listeners.mousedown(click);
 assert.deepEqual(motion,[[52,46,0],[60,46,1]]);
}
async function verify(first,second){
 const en=first==='en';
 const outer=page('?lang='+first,{gameLibrary:{get:()=>null,language(){}}});
 const {el,env,run}=outer;
 let releases=0;
 env.parent.gameLibrary.releaseCloud=()=>{releases++};
 run('archive.js');
 env.Archive.meta=async()=>({bytes:384*1048576});
 env.CloudGame={info:async()=>({bytes:401*1048576}),load:async()=>new ArrayBuffer(8)};
 run('classic.js');await tick();
 assert.equal(el('setup').hidden,false);
 assert.equal(el('cloudInfo').textContent,en?'Online game · 401 MB':'Jeu en ligne · 401 Mo');
 // All validation errors must recover immediately, including an unreadable local file.
 await env.launch({size:8});
 assert.match(el('error').textContent,en?/^Choose the full/:/^Choisis le fichier/);
 await env.launch({size:250000000,slice(){throw Error('system-specific error')}});
 assert.match(el('error').textContent,en?/^Couldn’t read/:/^Ce fichier est illisible/);
 assert.equal(el('session').hidden,true);
 assert.equal(el('fresh').hidden,true);
 assert.equal(el('setup').hidden,false);
 await env.launch(null,false,{bytes:8});
 const frame=el('stage').child,bridge=env.classicBridge;
 assert.ok(frame.src.endsWith('&lang='+first));
 const child=page('?lang='+first,env);
 const exits=[];
 child.env.MirrorWorld=()=>({install(){},dispose(){exits.push('images')},sounds:{dispose(){exits.push('music')},mute(){}},preload:async()=>[]});
 child.env.PThread={terminateAllThreads(){exits.push('threads')}};
 child.env._emscripten_cancel_main_loop=()=>exits.push('loop');
 child.env.setInterval=()=>{};
 child.env.setTimeout=fn=>fn();
 child.run('classic/host.js');await tick();
 const audio={onaudioprocess(){},disconnect(){exits.push('audio')}};
 child.env.Module.SDL2={audio:{scriptProcessorNode:audio},audioContext:{close:async()=>{exits.push('context')}}};
 child.env.Module.onRuntimeInitialized();
 frame.contentWindow=child.env;
 child.listeners.pagehide({persisted:true});
 assert.deepEqual(exits,[]);
 checkMouse(child);
 bridge.field('gold');
 assert.equal(el('typeName').hidden,false);
 assert.equal(el('name').attrs['aria-label'],en?'Enter gold amount':'Saisir la quantité de pièces');
 child.env.EmberLocale.choose(second);
 child.listeners['ember-language']({detail:second});
 assert.equal(el('name').attrs['aria-label'],!en?'Enter gold amount':'Saisir la quantité de pièces');
 assert.equal(el('detail').textContent,!en?'DIABDAT.MPQ · 384 MB on this device':'DIABDAT.MPQ · 384 Mo sur cet appareil');
 assert.equal(el('play').textContent,!en?'Play with local file':'Jouer avec le fichier local');
 assert.equal(el('browse span').textContent,!en?'Choose a local file':'Choisir un fichier local');
 bridge.warn('stale language');el('keys').onclick();
 child.env.alert('Raw engine diagnostic');
 child.listeners.pagehide({persisted:false});
 assert.deepEqual(exits,['loop','threads','music','audio','context','images']);
 assert.equal(audio.onaudioprocess,null);
 assert.equal(frame.removed,true);
 assert.equal(el('dialog').open,false);
 assert.equal(el('warning').hidden,true);
 assert.equal(el('fresh').hidden,false);
 assert.equal(el('fresh').href,'./?lang='+second);
 assert.equal(el('fresh').textContent,!en?'Open the game in a new tab':'Ouvrir le jeu dans un nouvel onglet');
 assert.equal(releases,0);
 el('fresh').onclick();
 assert.equal(releases,1);
 assert.equal(el('typeName').hidden,true);
 assert.equal(el('saves').hidden,false);
 assert.equal(el('cross').disabled,true);
 assert.equal(el('setup').hidden,false);
 assert.match(el('error').textContent,!en?/^The game stopped unexpectedly/:/^La partie a été interrompue/);
 await env.launch(null,false,{bytes:8});
 assert.equal(el('error').hidden,true);
 assert.equal(el('fresh').hidden,true);
 assert.equal(el('fresh').onclick(),false);
 assert.equal(releases,1);
 assert.ok(el('stage').child.src.endsWith('&lang='+second));
 assert.equal(el('session').hidden,false);
 const retry=page('?lang='+second,env);
 retry.env.MirrorWorld=()=>({sounds:{dispose(){}},preload:async()=>[]});
 retry.run('classic/host.js');await tick();
 retry.env.Module.onAbort();
 assert.match(el('error').textContent,!en?/^The game didn’t start/:/^Le jeu n’a pas démarré/);
 for(const [reason,pattern] of [
   ['Out of memory while compiling',!en?/low on memory/:/manque de mémoire/],
   ['Cannot create WebGL context',!en?/display/:/affichage/],
   ['SharedArrayBuffer is unavailable',!en?/workers/:/tâches/],
   ['Fetch: Load failed',!en?/connection/:/connexion/],
   ['Out of bounds memory access',!en?/^The game didn’t start/:/^Le jeu n’a pas démarré/],
 ]){
   await env.launch(null,false,{bytes:8});
   const box=page('?lang='+second,env);
   box.env.MirrorWorld=retry.env.MirrorWorld;
   box.run('classic/host.js');await tick();
   box.listeners.error({message:'Internal path',error:new Error(reason+' /private/foo')});
   assert.match(el('error').textContent,pattern);
   assert.doesNotMatch(el('error').textContent,/private|Internal path/);
   const memory=reason.startsWith('Out of memory');
   assert.equal(el('fresh').hidden,memory);
   assert.equal(el('restartAddress').hidden,!memory);
   assert.equal((memory?el('restartAddress').value:el('fresh').href).endsWith('?lang='+second),true);
 }
 // A browser unable to reserve 2 GiB must still start the very same
 // WebAssembly build with a smaller shared heap, in the current language.
 for(const ceiling of [32768,16384,8192,0]){
   const box=page('?lang='+second,env),requests=[];
   let downloads=0;
   env.CloudGame.load=async()=>{downloads++;return new ArrayBuffer(8)};
   box.env.MirrorWorld=retry.env.MirrorWorld;
   env.WebAssembly={Memory:class{
     constructor({initial,maximum,shared}){
       requests.push(maximum);assert.equal(initial,256);assert.equal(shared,true);
       if(maximum>ceiling)throw new RangeError('Out of memory');
       this.capacity=maximum
     }
   }};
   await env.launch(null,false,{bytes:8});
   assert.deepEqual(requests,[32768,16384,8192].filter(n=>n>=ceiling));
   if(ceiling){
     assert.equal(downloads,1);
     box.run('classic/host.js');await tick();
     assert.equal(box.env.Module.wasmMemory.capacity,ceiling);
     assert.equal(env.classicBridge.takeHeap(),null);
     assert.equal(el('restartAddress').hidden,true);
     assert.equal(el('fresh').hidden,true);
     box.env.Module.onAbort()
   }else{
     assert.equal(downloads,0);
     assert.match(el('error').textContent,!en?/^This tab is low on memory/:/^Cet onglet manque de mémoire/);
     assert.equal(el('fresh').hidden,true);
     assert.equal(el('restartAddress').hidden,false);
     assert.equal(el('restartAddress').value,'https://example.test/?lang='+second);
     assert.equal(el('restartAddress').attrs['aria-label'],!en?'Game address to copy':'Adresse du jeu à copier');
     assert.equal(releases,3)
   }
 }
 env.WebAssembly=WebAssembly;
 env.CloudGame.load=async()=>{throw new RangeError('array buffer allocation failed')};
 await env.launch(null,false,{bytes:8});
 assert.equal(el('fresh').hidden,true);
 assert.equal(el('restartAddress').hidden,false);
 assert.equal(el('restartAddress').value,'https://example.test/?lang='+second);
 assert.equal(el('error').textContent.includes(!en?'Copy this address':'Copie cette adresse'),true);
 assert.equal(releases,4);
 assert.equal(env.classicBridge.takeHeap(),null);
 console.log('PASS loader '+first+' → '+second+', file errors, quantity field, cached page, single teardown and retry')
}
async function anonymous(lang,world,offline){
 const {env,el,run}=page('?play=auto&world='+world+'&lang='+lang,{});
 let online=!offline,local=0,loads=0;
 env.Archive={meta:async()=>{local++;return null}};
 env.CloudGame={
  info:async()=>online?{bytes:8}:null,
  load:async(meta,library,progress)=>{
   assert.equal(library,undefined);
   progress('Loading',4,8);loads++;return new ArrayBuffer(8)
  }
 };
 run('classic.js');
 assert.equal(el('setup').hidden,true);
 assert.equal(el('status').textContent,lang==='fr'?'Vérification des données du jeu…':'Checking game data…');
 await tick();
 if(offline){
   assert.equal(el('setup').hidden,false);
   assert.equal(el('cloudPlay').textContent,lang==='fr'?'Réessayer en ligne':'Retry online');
   assert.equal(el('cloudPlay').disabled,false);
   assert.equal(loads,0);
   online=true;await el('cloudPlay').onclick();
 }
 assert.equal(local,offline?1:0);
 assert.equal(loads,1);
 assert.equal(env.classicBridge.light,world==='light');
 assert.equal(el('setup').hidden,true);
 assert.equal(el('session').hidden,false);
 assert.equal(el('transfer').max,8);
 assert.equal(el('transfer').value,4);
 assert.ok(el('stage').child.src.endsWith('&lang='+lang));
}
(async()=>{
 await verify('fr','en');await verify('en','fr');
 for(const lang of ['fr','en'])for(const world of ['light','dark']){
   await anonymous(lang,world,false);await anonymous(lang,world,true)
 }
 console.log('PASS guest auto-play and online retry in both worlds and languages')
})().catch(e=>{console.error(e);process.exitCode=1});
