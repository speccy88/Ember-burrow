// Offline regression for the mirror data and the pinned DX binary.
// No game archive, account or original save required.
const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path');
const root=path.resolve(__dirname,'../public/classic');
const read=p=>fs.readFileSync(path.join(root,p));
// A planted paw keeps the same ground position as the body advances.
{
 const paw=Function(read('mirror/actors.js')+'\nreturn emberPaw')();
 for(const tile of [Math.SQRT2*32,64])for(const ratio of [48/55,1,57/55]){
   const d=tile/ratio;
   for(const t of [.17,.2,.25,.29,.33]){
     const pose=paw(t,d);
     assert(Math.abs(pose.lead+d*t-d*.25)<1e-7);
     assert.equal(pose.raise,0);assert.equal(pose.toe,0);
   }
   assert(paw(.75,d).raise>5);
   for(const t of [0,.25,.5,.75,1])for(const key of ['lead','raise','toe']){
     assert(Math.abs(paw(t,d)[key]-paw(t+1,d)[key])<1e-7);
     assert(Math.abs(paw(t-1e-6,d)[key]-paw(t+1e-6,d)[key])<.001);
   }
 }
}
// Stay between the ropes while crossing. Neither parallel bank lifts the
// traveller. A depth check on opposite sides of the river flips the order.
{
 const [lift,z]=Function(read('mirror/village.js')+'\nreturn [EmberBridgeStep,EmberRailDepth]')();
 for(const [i,j] of [[24,69],[66,13],[72,47]]){
   const x=(i+.5-j)*32,y=(i+.5+j)*16,bridges=[{x,y}],left=434-x,top=213-y;
   for(let u=-48;u<=48;u+=2){
     for(let v of [-32,0,32]){
       const a={x:x+left+u-v,y:y+top+9+(u+v)*.5,type:'hero'};
       const delta=lift(a,bridges,left,top);
       if(v||Math.abs(u)>=45)assert.equal(delta,0);
       else assert(delta>0&&delta<=3.5);
       if(!u&&!v)assert.equal(delta,3.5);
       if(Math.abs(u)<=32){
         const foot=a.y-top-y-3;
         assert.equal(foot<z(u-v,-15.2),v<0);
         assert.equal(foot<z(u-v,15.2),v<=0);
       }
     }
   }
 }
}
// A broken line keeps its real opening. Each corner, post and junction
// occurs once. The end of a long wall must never sort like its midpoint.
{
 const [collect,slices]=Function(read('mirror/village.js')+'\nreturn [EmberWallRuns,EmberWallSlices]')();
 const k=(x,y)=>x*112+y,occupied=new Set();
 for(let i=15;i<=39;i++)if(i!==24)occupied.add(k(i,36));
 for(let j=26;j<=36;j++)occupied.add(k(39,j));
 occupied.add(k(45,26));
 const field={masonryCell:p=>occupied.has(p),roll:k};
 const runs=collect(field);
 const post=runs.filter(r=>r.kind==='post'),wall=runs.filter(r=>r.kind==='wall');
 assert.equal(wall.length,3);assert.equal(post.length,6);
 const at=(x,y)=>r=>r.x===(x-y)*32&&r.y===(x+y)*16;
 assert.equal(post.filter(at(39,36)).length,1);
 assert(post.some(at(45,26)));
 assert(!post.some(at(24,36)));
 assert.deepEqual(wall.map(r=>r.n),[8,14,10]);
 for(const r of wall){
   const q=slices(r);
   assert.equal(r.n*2,q.length);
   assert.equal(q.reduce((n,part)=>n+part.w,0),r.n*32+12);
   for(const [i,p] of q.entries()){
     if(i)assert.equal(p.lo,q[i-1].hi);
     const local=p.x+p.w*.5;
     const foot=r.y+Math.abs(local-r.x)*.5+6;
     assert(foot-16<p.z&&p.z<foot+16);
     const x=r.x+r.side*(p.u+8),y=r.y+p.u*.5+4;
     assert(x>=p.x&&x<=p.x+p.w);
     assert(y>=p.y&&y<=p.y+p.h);
     const cellX=(y/16+x/32)/2,cellY=(y/16-x/32)/2;
     assert(occupied.has(k(Math.round(cellX),Math.round(cellY))));
   }
 }
 assert.deepEqual(collect({masonryCell:()=>false,roll:k}),[]);
 console.log('PASS wall occlusion on both axes, openings, shared corners and isolated posts');
}
// A solid run of foundation tiles has a graduated front edge. Walkable
// cells, trees, individual stones and garden markers must remain clear.
{
 const footing=Function(read('mirror/village.js')+'\nreturn EmberFooting')();
 const ids=new Uint16Array(112*112),k=(x,y)=>112*x+y;
 const field={ids,active:p=>p===k(69,58)};
 const lot=()=>footing(field,60,55,71,65);
 const depth=Function(read('mirror/village.js')+'\nreturn EmberStreetDepth')();
 const shop={rim:new Map([[-1,2016],[0,2032]]),x:177,w:616,h:386,y:2112,z:2080};
 const smith={type:'npc',x:477,y:232};
 assert(depth(smith,[shop],512,-1776)>shop.z);
 assert(depth({...smith,type:'hero'},[shop],512,-1776)<shop.z);
 assert(depth({...smith,y:118},[shop],512,-1776)<shop.z);
 assert(depth({...smith,y:264,type:'hero'},[shop],512,-1776)>shop.z);
 assert.equal(lot(),null);
 ids[k(69,58)]=456;ids[k(71,55)]=218;ids[k(61,60)]=179;ids[k(64,59)]=959;
 assert.equal(lot(),null);
 ids[k(61,61)]=405;ids[k(62,61)]=415;
 assert.equal(lot(),null);
 ids[k(63,61)]=218;ids[k(64,61)]=218;
 assert.deepEqual(lot(),{x:48,y:2016,w:160,count:4,rim:new Map([[0,1952],[1,1968],[2,1984],[3,2000]])});
}
const wasm=new WebAssembly.Module(read('devilutionx.wasm'));
const wasmMemory=new WebAssembly.Memory({initial:1024,maximum:32768,shared:true});
const HEAPU8=new Uint8Array(wasmMemory.buffer);
const heap=new Uint32Array(wasmMemory.buffer);
const fakeFetch=async p=>new Response(read(p.split('?')[0]));
const factory=Function('fetch','_malloc','wasmMemory','HEAPU8',
  ['mirror/actors.js','mirror/panels.js','mirror/hd.js','mirror/land.js','mirror/sound.js','mirror/terms.js','mirror/alias.js','mirror/palette.js','mirror.js'].map(p=>read(p).toString()).join('\n')+'\nlet wasmExports;return [MirrorWorld(),e=>wasmExports=e]');
const [mirror,connect]=factory(fakeFetch,size=>{assert(size<50000000);return 16000000},wasmMemory,HEAPU8);
const imports={a:{},mirror:mirror.hooks};
for(const imp of WebAssembly.Module.imports(wasm)){
  if(imp.module==='a')imports.a[imp.name]=imp.kind==='memory'?wasmMemory:()=>0;
  else assert.equal(typeof imports[imp.module][imp.name],'function');
}
for(const maximum of [16384,8192]){
  const a={...imports.a,a:new WebAssembly.Memory({initial:256,maximum,shared:true})};
  assert.ok(new WebAssembly.Instance(wasm,{...imports,a}));
}
console.log('PASS same engine build with shared 1 GiB and 512 MiB fallback reservations');
const runtime=new WebAssembly.Instance(wasm,imports);
connect(runtime.exports);
(async()=>{
  const data=await mirror.preload();
  mirror.install(data,false);
  const at=4e6, label=s=>{
    const buf=Buffer.from(s);
    HEAPU8.set(buf,at+8);heap.set([at+8,buf.length],at/4);
    const p=mirror.hooks.label(at)>>>2;
    assert.equal(Buffer.from(HEAPU8.subarray(at+8,at+8+buf.length)).toString(),s);
    return Buffer.from(HEAPU8.subarray(heap[p],heap[p]+heap[p+1])).toString();
  };
  assert(mirror.set(true));
  for(const [src,dst] of data)assert.equal(label(src),dst,src);
  assert.equal(label('Short Sword\ndamage: 2-6  Dur: 24/24\nRequired: 18 Str'),'Épée de pin\nDégâts : 2-6  Dur : 24/24\nRequis : 18 For');
  assert.equal(label('Agate\nArmor: 3  Dur: 5/6\nRequired: 10 Str 5 Mag 8 Dex'),'Agate\nArmure : 3  Dur : 5/6\nRequis : 10 For 5 Mag 8 Dex');
  assert.equal(label('Required: 18 Str'),'Requis : 18 For');
  assert.equal(label('100 gold pieces'),'100 pièces d’or');
  assert.equal(label('1 gold piece'),'1 pièce d’or');
  assert.equal(label('The Butcher'),'Le Fracasseur');
  assert.equal(label("Player 'Nightmare' killed Diablo and left the game!"),"Nightmare a vaincu le Dragon du creuset et a quitté la partie !");
  assert.equal(label("Joueur 'Shield' a tué Diablo et quitté le jeu !"),"Shield a vaincu le Dragon du creuset et a quitté la partie !");
  assert.equal(label('Mana Potion Pickup'),'Ramasser les fioles de mana');
  assert.equal(label('Number of Healing potions to pick up automatically.'),'Nombre de potions de vie à ramasser automatiquement.');
  assert.equal(label('Pas de Pause en ville'),'Pas de pause au village');
  assert.equal(label('The sword of justice is swift and sharp'),'La lame de la justice est vive et tranchante');
  const en=JSON.parse(read('mirror/aliases.en.json'));
  mirror.hooks.language(0x6e65); // the native preference stores ASCII en
  for(const [src,dst] of en)assert.equal(label(src),dst,src);
  assert.equal(label('Short Sword\ndamage: 2-6  Dur: 24/24\nRequired: 18 Str'),'Pine Sword\ndamage: 2-6  Dur: 24/24\nRequired: 18 Str');
  assert.equal(label('Agate\nArmure : 3  Dur : 5/6\nRequis : 10 For 5 Mag 8 Dex'),'Agate\nArmor: 3  Dur: 5/6\nRequired: 10 Str 5 Mag 8 Dex');
  assert.equal(label('100 gold pieces'),'100 gold pieces');
  assert.equal(label('1 gold piece'),'1 gold piece');
  assert.equal(label('Sarcophagus'),'Miner’s Crate');
  assert.equal(label("Joueur 'Shield' a tué Diablo et quitté le jeu !"),"Shield defeated the Crucible Dragon and left the game!");
  assert.equal(label('Nombre de Potions de Soin Totale à ramasser automatiquement.'),'Number of greater health potions to pick up automatically.');
  assert.equal(label("Mana Potion Pickup"),"Pick up mana flasks");
  assert.equal(label("Check that your sound is turned on."),"Check that your sound is turned on.");
  assert.equal(label('Sarcophage ouvert'),'Open Miner’s Crate');
  mirror.hooks.language(0x7266);
  assert.equal(label('Sarcophagus'),'Caisse de mineur');
  assert.equal(label('Open Sarcophagus'),'Caisse de mineur ouverte');
  const before=HEAPU8.slice(0,4000000);
  for(let i=0;i<50;i++){assert(mirror.set(false));assert(!mirror.light);assert(mirror.set(true));assert(mirror.light)}
  assert.deepEqual(HEAPU8.slice(0,4000000),before);
  console.log('PASS WebAssembly imports, graphics, '+data.length+' labels in FR and EN, multi-line stats, 100 switches without simulated gameplay memory changes');
})().catch(e=>{console.error(e);process.exitCode=1});
