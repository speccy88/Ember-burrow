'use strict';
function EmberArt(images,sheets){
 function frame(name,id){return sheets[name][id]}
 function draw(c,name,id,x,y,w,h,fit=false){
   const r=frame(name,id);
   if(fit){const z=Math.min(w/r[2],h/r[3]);w=z*r[2];h=z*r[3]}
   c.drawImage(images[name],...r,x-w/2,y-h/2,w,h)
 }
 return {images,frame,draw}
}
// Separate transparent presentation surface. Gameplay, picking and item
// placement still use the unchanged SDL viewport. No event handlers eat clicks.
function quickSlots(heap,words,player,origin,pointer){
 // Read InspectPlayer.SpdList even when SDL reuses yesterday's panel.
 // The belt is only repainted on state changes. A frame-scoped sprite
 // list would lose equipped potions on the very next walking frame.
 const pl=words[602088>>2]||player,belt=[];
 if(pl<=0||pl+15432>heap.length)return belt;
 for(let i=0,p=pl+13192;i<8;i++,p+=280){
   if(heap[p+6]===255)continue;
   const x=origin.x+205+i*29,y=origin.y+33;
   belt.push({id:heap[p+167],x,y,focus:pointer&&pointer.x>=x&&pointer.x<x+28&&pointer.y>y-28&&pointer.y<=y})
 }
 return belt
}
// WebAssembly uses shared memory. Some browsers reject shared views in
// TextDecoder. Copy only the bounded UTF-8 span, never the entire heap.
function EmberReadText(decoder,heap,from,to){
 return decoder.decode(heap.slice(from,to))
}
// These two spans are views into the option's own name and value. Keep
// the original native selection, shortcuts, scrolling and pointer geometry.
function EmberSetting(heap,words,decoder,out,format,args,n,rect,style,alias){
 if(n!==2||!out||!format||!args||!rect||!style||args+56>heap.length)return;
 function view(v){
   const a=words[v>>2],l=words[(v>>2)+1];
   if(l===0)return '';
   if(a<=0||l<0||l>384||a+l>heap.length)return;
   return EmberReadText(decoder,heap,a,a+l)
 }
 const fmt=view(format);
 if(fmt!=='{}: {}'&&fmt!=='{}:')return;
 if(heap[args+8]||heap[args+36])return;
 const name=view(alias?alias(args):args),value=view(alias?alias(args+28):args+28);
 if(!name||value==null)return;
 const r=rect>>2,x=words[r]+words[(out>>2)+1],y=words[r+1]+words[(out>>2)+2];
 const split=fmt==='{}:';
 return {x,y,w:words[r+2],h:words[r+3],f:words[style>>2],s:name,name,value,split}
}
// The layout coordinates come from the engine itself. Read the exact print
// calls so that a partially filled book never gains a spell or a quest.
function EmberPageLabel(scene,x,y,w,h,f,s){
 const {book,journal,spells}=scene;
 // The stash UI is an engine resource. These are the paired draw calls
 // in DrawStash, anchored to the actual position of the left panel.
 if(h===13){
   if(w===57&&/^\d{1,3}$/.test(s)&&+s>=1&&+s<=100){
     scene.vaultLabel={x:x-132,y,page:s}
   }else if(w===107&&scene.vaultLabel&&x===scene.vaultLabel.x+122&&y===scene.vaultLabel.y+19&&/^[\d\s,.]+$/.test(s)){
     scene.vault={...scene.vaultLabel,gold:s}
   }
 }
 if(book&&x===book.x+58&&w===246&&h===43){
   const row=Math.floor((y-book.y-19)/43),item=book.rows[row];
   const offset=y-book.y-row*43;
   if(item&&(offset===19||offset===37))item.text[+(offset===37)*2+!!(f&0x1000000)]=s;
   return
 }
 if(journal&&w===257&&h===0&&x>=journal.x&&x<journal.x+320&&y>=journal.y+24&&y<journal.y+326){
   journal.rows.push({s,y:y-journal.y+6,done:!!(f&0x20000)});
   return
 }
 const left=(scene.w-640)>>1,top=scene.h-128;
 if(x>=left+173&&x<=left+181&&y>=top+42&&y<top+113&&w>=280&&w<295&&h<=72){
   if(scene.lastHint===s)return;
   scene.lastHint=s;
   const lines=s.split('\n').map(q=>q.trim()).filter(Boolean);
   for(const str of lines)scene.hints.push({s:str,f});
   return
 }
 if(!(f&0x40000000))return;
 // Key assignments and the selected spell type are printed immediately
 // after their large icon. Long labels may start outside the icon.
 const last=spells.at(-1);
 if(last&&x>=last.x-27&&x<last.x+56){
   if(y===last.y-51)last.key=s;
   if(y===last.y-15||y===last.y-19)last.type=s
 }
}
function EmberPageSprite(scene,heap,id,x,y,w,h,style){
 if(id===3&&w===320&&h===352)scene.book={x,y:y-351,rows:[],tab:0,tabs:heap[395919]?5:4};
 if(id===9&&w===320&&h===352)scene.journal={x,y:y-351,rows:[],selected:null};
 const {book,journal}=scene;
 if(book&&id>=4&&id<=8&&y===book.y+348&&h===29)book.tab=id-4;
 if(journal&&id>=168&&id<=175&&x>=journal.x&&x<journal.x+320&&w===12&&h===12)journal.selected=y-journal.y-7;
 // Inactive spells use PAL16_GRAY for PAL8_YELLOW (see SetSpellTrans).
 const disabled=style>0&&heap[style+144]===241;
 if(book&&id>=125&&id<168&&w===37&&h===38&&x===book.x+11){
   const slot=(y-book.y-55)/43;
   if(Number.isInteger(slot)&&slot>=0&&slot<7)book.rows[slot]={id:id-125,disabled,text:[]}
 }
 if(id>=74&&id<125&&w===56&&h===56)scene.spells.push({id:id-74,x,y,disabled,key:'',type:''})
}
function EmberHD(refresh,speeches,images,sheets){
 let english=globalThis.EmberLocale?.english===true;
 const screen=document.querySelector('#canvas'),canvas=document.querySelector('#hd');
 const create=(w,h)=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el};
 const chapters=EmberChapters(images,create);
 const art=EmberArt(images,sheets),actors=EmberActors(art),decoder=new TextDecoder();
 const village=EmberVillage(art,create),props=EmberProps(art,create),underworld=EmberUnderworld(art,create);
 let heap,words,ctx,panels,activeSpell=null,scene=null,lastZone=-1,pointer=null,scale=0,dirty=false;
 function sync(){
   heap=refresh();if(!words||words.buffer!==heap.buffer)words=new Int32Array(heap.buffer);
 }
 function track(e){
   if(!scale)return;
   const r=canvas.getBoundingClientRect(),w=canvas.width/scale,h=canvas.height/scale;
   const fit=Math.min(r.width/w,r.height/h);
   if(fit>0)pointer={x:(e.clientX-r.left-(r.width-w*fit)/2)/fit,y:(e.clientY-r.top-(r.height-h*fit)/2)/fit};
 }
 for(const event of ['pointermove','pointerdown','mousemove','mousedown'])screen.addEventListener(event,track,{passive:true,capture:true});
 screen.addEventListener('pointerleave',()=>pointer=null);
 function clear(){
   if(ctx&&dirty)ctx.clearRect(0,0,canvas.width/scale,canvas.height/scale);
   dirty=false;scene=null;activeSpell=null
 }
 let ui=null;
 function prepare(w,h){
   if(!ctx||canvas.width!==w*scale||canvas.height!==h*scale){
     scale=w<=720&&h<=560?(navigator.maxTouchPoints?2:3):w<1281?2:1;
     canvas.width=w*scale;canvas.height=h*scale;
     window.dispatchEvent(new CustomEvent('ember-viewport',{detail:w/h}));
     ctx=canvas.getContext('2d');
     ctx.scale(scale,scale);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
     panels=EmberPanels(ctx,art,scale,create);
   }
 }
 function begin(out,z,plate){
   ui=null;
   sync();
   const s=words[out>>2]>>2;
   const [ox,oy,width,height]=words.subarray((out>>2)+1,(out>>2)+5);
   const pitch=words[s+4],pixels=words[s+5]+oy*pitch+ox;
   // SDL coordinates are independent of the browser canvas size and device
   // pixel ratio. Its viewport is shorter than the surface by the HUD.
   const w=words[s+2],h=words[s+3];
   if(w<320||h<200||w>8192||h>8192||!s||!pixels||height<1||width>pitch||pixels+pitch*(height-1)+width>heap.length){clear();return}
   if(z!==lastZone){actors.reset();props.reset();lastZone=z}
   prepare(w,h);
   scene={w,h,plate,pitch,pixels,z,time:performance.now()/1000,width,height,zoom:height<=(h-100)/2?2:1,
     book:null,journal:null,spells:[],hints:[],layers:[],items:[],blocks:[],readout:[],folio:null,plus:0,pressed:0,carrying:false,menu:null,passage:null,bag:null,origin:{x:words[1012128>>2],y:words[1012132>>2]}};
 }
 // Preserve the exact painter order. Keep the indexed background only
 // under an actor until the end of this frame. Anything drawn later at
 // those pixels (walls, portals, spells, map lines, labels) stays in front.
 function capture(a){
   if(!a||!scene)return 0;
   const {width,height,pitch,pixels}=scene;
   if(scene.plate){scene.layers.push({a});return 1}
   const margin=(a.type==='hero'?40:a.width*.82+9);
   const x=Math.max(0,Math.floor(a.x-margin)),y=Math.max(0,Math.floor(a.y-a.height*1.2-8));
   const w=Math.min(width,Math.ceil(a.x+margin))-x,h=Math.min(height,Math.ceil(a.y+14))-y;
   if(w<1||h<1)return 1;
   const under=new Uint8Array(w*h);
   for(let j=0,p=pixels+y*pitch+x;j<h;j++,p+=pitch)under.set(heap.subarray(p,p+w),j*w);
   scene.layers.push({a,under,x,y,w,h});
   return 1
 }
 function hero(out,player,step,pos,start){
   if(!scene)return 0;
   sync();
   const a=actors.planHero(heap,words,player,step,pos,start,scene.time);
   return capture(a)
 }
 function actor(out,ptr,start,x,y,light,step,npc){
   if(!scene)return 0;
   sync();
   return capture(actors.planActor(heap,words,ptr,start,x,y,light,step,npc,scene.time))
 }
 function heroName(out,rect){
   if(ui?.id!==45||ui.finished||!out||!rect)return false;
   sync();
   const x=words[rect>>2]+words[(out>>2)+1],h=words[(rect>>2)+3];
   return x===285&&h===26||x===308&&h===31
 }
 function setting(...args){
   if(scene||!ui||ui.finished||ui.lines.length>=80)return;
   sync();
   const pair=EmberSetting(heap,words,decoder,...args);
   if(pair)ui.lines.push(pair)
 }
 function label(v,out,rect,style){
   if(!v||!out||!rect)return;
   sync();
   const ptr=words[v>>2],n=words[(v>>2)+1];
   if(n<=0||n>380||!ptr||ptr+n>heap.length)return;
   const r=rect>>2,x=words[r]+words[(out>>2)+1],y=words[r+1]+words[(out>>2)+2];
   if(scene){
     const s=EmberReadText(decoder,heap,ptr,ptr+n);
     EmberPageLabel(scene,x,y,words[r+2],words[r+3],words[style>>2],s);
     if(/^(Tu es à terre|You have died)$/i.test(s.trim()))scene.fallen=true;
     if(/^(Appuie sur |Press )/.test(s)&&/(dernière sauvegarde|menu principal|au village|last save|Main Menu|in town)/i.test(s))scene.hint=s;
     const o=scene.shop;
     if(o&&x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h){
       o.lines.push({x:x-o.x,y:y-o.y,w:words[r+2],h:words[r+3],s,f:words[style>>2]})
     }
     return
   }
   if(!ui||ui.finished||ui.lines.length>=80)return;
   const s=EmberReadText(decoder,heap,ptr,ptr+n);
   const line={x,y,w:words[r+2],h:words[r+3],s,f:words[style>>2]};
   if(ui.id===45&&x===308&&y===318&&line.h===31&&style){
     const prefix=k=>EmberReadText(decoder,heap,ptr,ptr+Math.min(n,Math.max(0,words[(style>>2)+k])));
     line.caret=prefix(3);line.from=prefix(4);line.to=prefix(5)
   }
   ui.lines.push(line)
 }
 // Front end. Character data is drawn before the list, whereas a black
 // settings page has no background CLX. Finish at the engine frame barrier.
 function startList(){
   if(ui&&!ui.finished)return;
   ui={id:-1,lines:[],focus:null,face:3,finished:false}
 }
 function endList(){
   const frame=ui;
   if(!frame)return;
   frame.finished=true;
   const {lines,id,focus}=frame;
   const first=lines[0];
   if(!first||chapters.active){if(dirty)clear();return}
   const main=id===43&&/^(Solo|Single Player)$/i.test(first.s);
   const hero=id===45&&lines.some(t=>t.x===242&&t.y===211);
   const difficulty=id===44&&lines.some(t=>t.x===299&&t.y===211)&&lines.some(t=>t.x===320&&t.y===282);
   const settings=id<0&&first.y===161&&first.x===0&&first.w===640;
   if(main){
     const rows=lines.filter(t=>t.y>=192&&t.h===43&&Number.isInteger((t.y-192)/43));
     if(rows.length>=5&&rows.length<=6){
       const labels=english?['Single Player','Multiplayer','Settings','Support','Credits','Quit']:
         ['Solo','Multijoueur','Paramètres','Assistance','Crédits','Quitter'];
       prepare(640,480);dirty=true;
       panels.title(labels.slice(0,rows.length),focus?Math.round((focus.y-213)/43):0,pointer);
       return
     }
   }else if(hero||difficulty||settings){
     prepare(640,480);
     if(panels.front(frame,hero?'hero':difficulty?'difficulty':'settings',pointer)){
       dirty=true;return
     }
   }
   // Never leave a previous panel on top of a dialog the host does not draw.
   if(dirty)clear()
 }
 function object(out,ptr,x,y,light){
   if(!scene)return 0;
   sync();
   return capture(props.plan(heap,words,ptr,x,y,light,scene.time))
 }
 function progress(mode,value,level,light){
   if(mode>=0)clear();
   chapters.update(mode,value,level,light)
 }
 function folio(out,pos){
   if(!scene||!pos)return;
   const x=words[pos>>2]+words[(out>>2)+1],y=words[(pos>>2)+1]+words[(out>>2)+2]-351;
   scene.folio={x,y};scene.blocks.push([x,y,320,352])
 }
 function plus(n){
   if(scene?.folio){
     const bit=1<<((n-1)>>1);
     scene.plus|=bit;
     if(!(n&1))scene.pressed|=bit
   }
 }
 function stat(index,view){
   if(!scene||!view||index>27)return;
   const ptr=words[view>>2],n=words[(view>>2)+1];
   if(n>=0&&n<256&&ptr>=0&&ptr+n<=heap.length)scene.readout[index]=EmberReadText(decoder,heap,ptr,ptr+n)
 }
 function string(p){
   let end=p;
   while(end<p+90&&heap[end])end++;
   return EmberReadText(decoder,heap,p,end)
 }
 function menu(out,base,selected){
   if(!scene||!base)return;
   sync();const list=[];
   for(let i=0,p=base;i<8&&p+12<=heap.length&&words[(p>>2)+2];i++,p+=12){
     const flags=words[p>>2],label=string(words[(p>>2)+1]);
     list.push({label,selected:p===selected,active:!!(flags&0x80000000),slider:!!(flags&0x40000000),
       t:(flags&4095)/Math.max((flags>>>12)&4095,2)})
   }
   if(list.length)scene.menu=list
 }
 function story(out,id){
   if(!scene)return;
   scene.passage=(Array.isArray(speeches[0]?.[0])?speeches[+english]:speeches)[id]||(english?['','Valbois News','Aubin','Let’s catch up on the village news.']:
     ['','Les nouvelles de Valbois','Aubin','Faisons le point sur les nouvelles du village.'])
 }
 function sprite(a,out,pos,style){
   if(a.bank===1&&a.w===640&&a.h===480&&a.id<62){
     if(chapters.done)chapters.close();
     if(scene)clear();
     sync();
     const p=words[out>>2]>>2;
     ui=words[p+2]===640&&words[p+3]===480?{id:a.id,lines:[],focus:null,face:3,finished:false}:null
   }
   if(!scene){
     if(ui&&pos&&a.bank===1){
       if(a.id<24){
         const x=words[pos>>2]+words[(out>>2)+1],y=words[(pos>>2)+1]+words[(out>>2)+2]+1-a.h/2;
         if(!ui.focus||x<ui.focus.x)ui.focus={x,y};
       }else if(a.id<28)ui.face=a.id-24;
     }
     return
   }
   if(!pos||!(a.bank===3||a.bank===5))return;
   const x=words[pos>>2]+words[(out>>2)+1],y=words[(pos>>2)+1]+words[(out>>2)+2];
   const {id,w,h}=a;
   if(a.bank===5){
     EmberPageSprite(scene,heap,id,x,y,w,h,style);
     if(h===303&&(w===271||w===591))scene.shop={x,y:y-h+1,w,h,lines:[],dividers:[]};
     if(scene.shop&&x===scene.shop.x+577&&w===12&&h===12)scene.shop.thumb=y-scene.shop.y;
     if(id<=2&&w===320&&h===352)scene.bag={x,y:y-351};
     if((w===320&&h===352)||(w===591&&h===303)||(w===271&&h===303))scene.blocks.push([x,y-h+1,w,h]);
     return
   }

   if(style===-1){scene.outline={id,x,y};return}
   const hl=scene.outline;
   const piece={id,x,y,w,h,focus:hl?.id===id&&x===hl.x&&y===hl.y,disabled:style>0,ghost:style===-2};
   if(scene.carrying)scene.held=piece;else scene.items.push(piece);
   scene.outline=null
 }
 // STextStruct in the pinned engine. Read it only after CalculateLineHeights
 // and match translated strings by y. No inferred options or store inventory.
 function renderStore(){
   const o=scene.shop;
   if(!o||!o.lines.length||scene.passage)return;
   if(o.w===591&&o.lines[0].w===565&&o.lines[0].y===19){
     panels.handbook(o);return
   }
   const selected=words[638984>>2];
   for(let i=0,p=639296;i<24;i++,p+=36){
     const y=7+words[(p+16)>>2]+heap[p+26],type=heap[p+24];
     if(type===1){o.dividers.push(y+6);continue}
     for(const l of o.lines){
       if(l.y!==y||(l.f&(1<<24)))continue;
       l.price=words[(p+12)>>2];
       if(l.price<=0)l.price=0;
       l.sel=i===selected;l.pick=type===2;
       l.id=words[(p+28)>>2];l.indent=!!heap[p+32]
     }
   }
   panels.store(o)
 }
 function present(){
   const {w,h,height,layers,pitch,pixels,zoom,blocks,bag,items,origin,passage,menu}=scene;
   if(dirty)ctx.clearRect(0,0,w,h);dirty=true;
   const player=words[602072>>2];
   const down=scene.fallen||scene.hint&&player>0&&heap[player+15856]===8;
   const ox=zoom===2&&blocks.some(b=>b[0]===0&&b[2]===320)?320:0;
   ctx.save();ctx.translate(ox,0);ctx.scale(zoom,zoom);
   ctx.beginPath();ctx.rect(0,0,w/zoom,height);ctx.clip();
   if(scene.plate){
     (scene.z?underworld.world:village.drawWorld)(ctx,scene.plate,scene.width,height,scene.time,layers,actors,props);
     if(!down)village.foreground(ctx,scene,heap,ox)
   }else for(const {a,under,x,y,w:sw,h:sh} of layers){
     if(a.type==='hero')actors.hero(ctx,a);
     else if(a.type==='prop')props.draw(ctx,a);
     else actors.creature(ctx,a);
     let blocked=0;
     for(let j=0;j<sh;j++){
       const p=pixels+(zoom*(y+j))*pitch+zoom*x+ox;
       let first=-1;
       for(let i=0,q=j*sw;i<sw;i++){
         const covered=heap[p+i*zoom]!==under[q+i];
         if(covered){if(Math.abs(x+i-a.x)<10&&y+j>=a.y-a.height&&y+j<a.y)blocked++;if(first<0)first=i}
         else if(first>=0){ctx.clearRect(x+first,y+j,i-first,1);first=-1}
       }
       if(first>=0)ctx.clearRect(x+first,y+j,sw-first,1)
     }
     if(a.type==='hero'&&blocked>6*a.height){
       ctx.save();ctx.globalAlpha=.66;actors.hero(ctx,a);ctx.restore()
     }
   }
   ctx.restore();
   for(const b of blocks)ctx.clearRect(...b);
   const pl=words[602072>>2],bottom={x:(w-640)>>1,y:h-128};
   const hasPanel=pl>0&&pl+16000<heap.length&&w>=640&&h>=480;
   if(hasPanel){
     const health=[15768,15772,15788,15792].map(i=>Math.max(0,words[(pl+i)>>2]/64));
     panels.hud(bottom,health,quickSlots(heap,words,pl,bottom,pointer),pointer,0,(bag?16:0)|(menu?8:0)|(scene.folio?1:0)|(scene.book?32:0)|(scene.journal?2:0))
   }
   // Side panels have priority over the top lip of the globes.
   if(scene.book){
     // Read the native gold selection border after the book is rendered.
     // It is drawn separately, after the icon, and is not a CLX object.
     for(const [row,item] of scene.book.rows.entries()){
       if(!item)continue;
       const p=pixels+(scene.book.y+18+43*row)*pitch+scene.book.x+11;
       item.selected=heap[p+4]===146&&heap[p+pitch*11]===146&&heap[p+pitch*20+36]===146;
     }
     panels.book(scene.book,pointer)
   }
   if(scene.journal)panels.journal(scene.journal);
   panels.statistics(scene.folio,scene.readout,scene.plus,scene.pressed);
   if(scene.vault)panels.vault(scene.vault,items,pointer);
   if(bag)panels.inventory(bag,items);
   if(scene.vault||bag){
     const field=EmberGoldField(heap,words),host=field?.stash?scene.vault:bag;
     if(field&&host)panels.money(host,field)
   }
   if(hasPanel){
     const quick=[];
     for(const spell of scene.spells){
       if(spell.x===bottom.x+565&&spell.y===bottom.y+119)activeSpell=spell;
       else quick.push(spell)
     }
     panels.info(bottom,scene.hints);
     panels.spells(bottom,activeSpell,quick,pointer)
   }
   renderStore();
   if(passage)panels.speech(origin,passage);
   if(down&&!menu){
     const rest=layers.find(l=>l.a.type==='hero'&&l.a.mode===8)?.a;
     const at=rest?{x:rest.x*zoom+ox,y:rest.y*zoom}:null;
     panels.recovery(w,h-128,at,scene.hint||'',english)
   }
   if(menu)panels.menu(origin,menu);
 }
 function stage(phase){
   if(phase===3){activeSpell=null;startList();return}
   if(phase===4){endList();return}
   if(phase===5){if(dirty)clear();ui=null;return}
   if(!scene)return;
   sync();
   if(phase===1){
     present();scene.carrying=true;
   }else{
     const {menu,bag,held,passage}=scene;
     const over=pointer&&bag&&pointer.x>=bag.x-8&&pointer.x<bag.x+320&&pointer.y>bag.y-6&&pointer.y<bag.y+352;
     const sheet=scene.folio,mid=pointer&&pointer.x-((scene.w-640)>>1);
     const atBar=pointer&&pointer.y>=scene.h-130&&(scene.hints.length||!(mid>=174&&mid<466&&pointer.y>=scene.h-84));
     if(scene.plate||menu||passage||over||atBar||scene.vault||scene.journal||scene.book||pointer&&sheet&&pointer.x>=sheet.x&&pointer.x<sheet.x+320&&pointer.y<sheet.y+352)panels.cursor(pointer,held);
     if(chapters.active&&(chapters.done||!heap[981332]))chapters.close();
     scene=null
   }
 }
 function language(en){
   english=en;
   chapters.language(en);
   clear();ui=null;
   if(ctx)panels=EmberPanels(ctx,art,scale,create);
 }
 function dispose(){
   chapters.close();
   for(const img of Object.values(images))img.removeAttribute?.('src');
   scene=ui=panels=null;
 }
 return {dispose,language,begin,hero,actor,object,heroName,label,setting,menu,story,stage,sprite,clear,folio,plus,stat,progress,world:chapters.world}
}
async function loadEmberHD(fetchPack,refresh){
 const [story,storyEn,sheets]=await Promise.all([fetchPack('story.json'),fetchPack('story.en.json'),fetchPack('hd/sheets.json')]);
 if(story.length!==338||storyEn.length!==story.length)throw Error('Dialogues incomplets');
 if(typeof document==='undefined')return null;
 const images={};
 if(document.fonts)await Promise.allSettled([document.fonts.load('700 18px Alegreya'),document.fonts.load('600 12px "Nunito Sans"')]);
 await Promise.all([...Object.keys(sheets),'logo','armoire'].map(async key=>{
   const img=new Image();img.src=(key==='logo'?'../art/':'mirror/hd/')+key+'.webp?v=36';
   await img.decode();images[key]=img
 }));
 return EmberHD(refresh,[story,storyEn],images,sheets)
}
