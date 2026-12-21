'use strict';
// All coordinates are logical engine pixels. The bitmap is 2–4 times finer.
// The help list in this engine is cached in its first language. Follow
// its native slider, but always typeset the guide in the current language.
function EmberGuide(english,thumb,tall=false){
 const tr=(a,b)=>english?b:a;
 const shift=tr('Maj','Shift'),click=tr('clic','click');
 const pages=[
   [null,tr('Se déplacer et combattre','Movement and combat')],
   [tr('Clic gauche','Left click'),tr('Marcher, parler ou attaquer','Walk, talk or attack')],
   [tr('Clic maintenu','Hold click'),tr('Suivre le pointeur','Follow the pointer')],
   [shift+' + '+click,tr('Attaquer sur place','Attack without moving')],
   [tr('Clic droit','Right click'),tr('Lancer le sort préparé','Cast the readied spell')],
   ['1 – 8',tr('Utiliser l’objet de la ceinture','Use an item from the belt')],
   [null,tr('Héros et équipement','Hero and equipment')],
   ['C',tr('Consulter les caractéristiques','View hero attributes')],
   ['I',tr('Ouvrir le sac','Open the pack')],
   ['Q',tr('Consulter le journal des quêtes','Read the quest journal')],
   ['B',tr('Ouvrir le grimoire','Open the spellbook')],
   ['S',tr('Voir les sorts rapides','Show quick spells')],
   [tr('Espace','Space'),tr('Fermer les panneaux','Close the panels')],
   [null,tr('Carte et affichage','Map and display')],
   ['Tab',tr('Afficher ou masquer la carte','Show or hide the map')],
   [tr('Flèches','Arrows'),tr('Déplacer la carte ouverte','Pan the open map')],
   ['+ / −',tr('Ajuster le zoom de la carte','Zoom in or out on the map')],
   ['Z',tr('Changer le zoom du jeu','Change the game zoom')],
   ['F / G',tr('Régler la luminosité','Adjust brightness')],
   [null,tr('Dans le sac','In the pack')],
   [tr('Clic gauche','Left click'),tr('Prendre ou déposer un objet','Pick up or put down an item')],
   [shift+' + '+click,tr('Équiper ou ranger à la ceinture','Equip an item or move it to the belt')],
   [tr('Clic droit','Right click'),tr('Boire une potion ou lire un livre','Drink a potion or read a book')],
   [tr('Clic droit sur l’or','Right-click gold'),tr('Choisir la somme à déposer','Choose how much gold to drop')],
   [null,tr('Dans le grimoire et les sorts rapides','Spellbook and quick spells')],
   [tr('Clic gauche','Left click'),tr('Préparer un sort ou une compétence','Ready a spell or skill')],
   ['F5 – F8',tr('Attribuer la touche au sort survolé','Bind the spell under the pointer')],
   [shift+' + '+click,tr('Retirer le sort actif de son emplacement','Clear the active spell slot')],
   [null,tr('Sur la fiche du héros','On the hero sheet')],
   [tr('Clic sur +','Click +'),tr('Dépenser un point dans cet attribut','Spend one point on that attribute')],
   [shift+' + '+click,tr('Attribuer tous les points disponibles','Spend all available points')],
   [null,tr('Partie solo','Single player')],
   ['F2',tr('Remplacer la sauvegarde du héros','Overwrite this hero’s saved game')],
   ['F3',tr('Recharger la dernière sauvegarde','Load the last saved game')],
   [tr('Échap','Esc'),tr('Ouvrir le menu de jeu','Open the game menu')],
   ['F1',tr('Consulter ce guide','Open this guide')]
 ];
 const fraction=Math.max(0,Math.min(1,((thumb||0)-(tall?88:80))/(tall?192:204)));
 return {pages,fraction}
}
function EmberPanels(ctx,art,scale,makeCanvas){
 const english=globalThis.EmberLocale?.english===true;
 const tr=(fr,en)=>english?en:fr;
 const {draw,images}=art;
 const equipment=[[132,2,58,59,2],[47,177,28,29,21],[248,177,28,29,23],[205,32,28,29,22],
   [17,75,58,86,12],[248,75,58,87,5],[132,75,58,87,11]];
 const people={'Aubin':0,'Éloi':1,'Rosalie':2,'Maëlle':3,'Basile':4,'Corentin':5,'Prunelle':6,'Ninon':7,'Léon':8,'Rouquin':9,'Cabri':10,'Mouton':11,'Sheep':11};
 const font='"Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
 const serif='Alegreya, Georgia, "Palatino Linotype", serif';
 let base, cachedSpeech, lastSpeech=-1, cachedMenu, lastMenu='';
 function fade(c,x,y,w,h,stops){
   const g=c.createLinearGradient(x,y,x+w,y+h);
   stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g;
 }
 function shine(c,x,y,r,col){
   const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(11,18,35,0)');
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function box(c,x,y,w,h,r,bg,border,width=1){
   c.beginPath();c.roundRect(x,y,w,h,r);
   if(bg){c.fillStyle=bg;c.fill()}
   if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
 }
 function hairline(c,x,y,X,Y,col,w=.7){
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
 }
 function fillet(c,x,y,w,h,r=3,body='#121c30'){
   box(c,x-1,y-1,w+2,h+2,r+1,'#25161d','#2a1722',1);
   const bronze=fade(c,x,y,0,h,['#fff2b5','#dc994c','#7c3d25','#f7be67','#824628']);
   box(c,x,y,w,h,r,bronze,'#f4ba6b',.35);
   box(c,x+1.6,y+1.6,w-3.2,h-3.2,Math.max(.8,r-1),body,'#442128',.8);
 }
 function jewel(c,x,y,r,hot=false){
   c.save();c.translate(x,y);c.rotate(Math.PI/4);
   box(c,-r,-r,r*2,r*2,.5,fade(c,0,-r,0,r*2,hot?['#fff4a5','#fa893f','#a02c1d']:['#c8fff9','#42c9d5','#10638a']),'#ffe096',.78);
   box(c,-r*.7,-r*.7,r*.76,r*.76,.3,'#fff9c4');
   c.restore()
 }
 function lettering(c,value,x,y,size,color,align='center',weight=600,family=font,max=560){
   c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
   c.font=weight+' '+size+'px '+family;c.fillText(value,x,y,max)
 }
 function cache(w,h,paint){
   const canvas=makeCanvas(w*scale,h*scale),c=canvas.getContext('2d');
   c.scale(scale,scale);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   paint(c);return canvas;
 }
 function pockets(c,rows,top){
   for(let i=0;i<10*rows;i++){
     const x=17+29*(i%10),y=top+29*Math.floor(i/10);
     const tile=fade(c,x,y,0,29,['#0e1323','#1f3047','#213448']);
     box(c,x-.19,y-.19,28.38,28.38,2.35,tile,'#94603e',.65);
     box(c,x+.65,y+.6,26.7,26.7,1.7,null,'#0b1423',.6);
     hairline(c,x+2,y+26.8,x+26,y+26.8,'#43516a',.48);
     for(let j=0;j<5;j++){
       const a=((17*i+9*j)%23)+2,b=(13*j+11*i)%21+4;
       hairline(c,x+a,y+b,x+a+1.6,y+b-.4,'#56739033',.3)
     }
   }
   for(let i=0;i<11;i++)for(let j=0;j<=rows;j++){
     const x=16.4+29*i,y=top-.6+29*j;
     box(c,x-.8,y-.75,1.45,1.4,.4,'#e0a65d')
   }
 }
 function bagBase(c){
   c.fillStyle='#150f1b';c.fillRect(0,0,320,352);
   fillet(c,2,2,316,348,6,'#392020');
   c.drawImage(images.armoire,5,4,310,208);
   // Dark leather separates the four rows of real inventory cells. Each
   // brass stud marks an intersection, never a false 2x2 container.
   c.fillStyle=fade(c,5,211,0,137,['#301724','#714230','#2d1923']);c.fillRect(5,211,310,136);
   fillet(c,10,215,300,130,4,'#341f25');
   pockets(c,4,222);
   const seam=fade(c,0,208,0,10,['#ffe5a8','#94512a','#3e2221','#cc8240']);
   box(c,5,209,310,9,1,seam,'#271622',.85);
   for(let x=13;x<310;x+=6)hairline(c,x,213.6,x+2,213.6,'#ecc67b',.5);
   fillet(c,130,205,60,16,4,'#372338');
   lettering(c,tr('S A C',"P A C K"),160,213.7,9.5,'#fce0a3','center',700,serif);
   jewel(c,136,213,2);jewel(c,184,213,2);
   for(const [x,y,w,h,id] of equipment){
     const inside=fade(c,x,y,w*.45,h,['#091628f7','#152942ed','#102238ee']);
     fillet(c,x-.35,y+.35,w+.2,h-.4,4,inside);
     box(c,x+3.1,y+3.2,w-6.6,h-6.5,2.5,null,'#5771898a',.6);
     c.save();c.globalAlpha=.29;
     const frame=id<16?'gear':'loot';
     const mask=art.frame(frame,id%16);
     const silhouette=makeCanvas(mask[2],mask[3]),sc=silhouette.getContext('2d');
     sc.drawImage(images[frame],...mask,0,0,mask[2],mask[3]);sc.globalCompositeOperation='source-in';
     sc.fillStyle='#8db3cd';sc.fillRect(0,0,mask[2],mask[3]);
     const ratio=Math.min((w-12)/mask[2],(h-12)/mask[3]);
     c.drawImage(silhouette,x+(w-1-mask[2]*ratio)/2,y+(h-mask[3]*ratio)/2,mask[2]*ratio,mask[3]*ratio);
     c.restore();
     if(h>50)for(const dx of [3,w-4])for(const dy of [3,h-3])jewel(c,x+dx,y+dy,1.15);
   }
   for(let sx of [1,-1]){
     c.save();c.translate(sx>0?0:320,0);c.scale(sx,1);
     for(let y of [7,212,344])jewel(c,6.8,y,3);
     for(let y of [244,275,306,331])box(c,5.3,y,2.6,2.6,1.3,'#ffd58c','#49211d',.6);
     c.restore()
   }
 }
 // Cursor graphics are indexed independently from the item database.
 function icon(n){
   if([0,34,39].includes(n))return 17;
   if([1,2,3,96].includes(n))return 24;
   if(n>=4&&n<=7)return 20;
   if([8,10,12,14].includes(n))return 21;
   if([9,11,13,18].includes(n))return 23;
   if([44,45,46,47,48,49].includes(n))return 22;
   if([16,31,32,35].includes(n))return 16;
   if([15,33,37].includes(n))return 18;
   if([17,30,36,38].includes(n))return 19;
   if(n===40||n===89)return 27;
   if(n<50||n===76||n===92)return 26;
   if(n<56)return 12;
   if([59,63,66,70,131].includes(n))return 14;
   if([58,101,104,112,141,142,143,144,163].includes(n))return 13;
   if([106,121,122,140].includes(n))return 31;
   if(n<75||[110,134,160,161].includes(n))return 28;
   if([86,87,88,97].includes(n))return 25;
   if(n===83)return 4;
   if([78,79,95,98,99].includes(n))return 3;
   if([80,81,91,93].includes(n))return 0;
   if([90,94].includes(n))return 1;
   if(n<100)return 2;
   if([102,108,118,119,120,133,158,164,165,167].includes(n))return 30;
   if([109,123,124,155,166].includes(n))return 29;
   if(n===105||n===162)return 5;
   if([113,116,126,146].includes(n))return 6;
   if([132,147,148].includes(n))return 7;
   if([128,129,137,138,149,150].includes(n))return 8;
   if([107,127,135].includes(n))return 9;
   if([111,114,136,154].includes(n))return 10;
   return 11
 }
 function item(c,o,held=false){
   const {id,x,y,w,h,focus,disabled,ghost}=o;
   const iconId=icon(id),ox=x+w/2,oy=y+1-h/2;
   c.save();
   if(ghost)c.globalAlpha=.36;
   if(!held){
     if(o.equipped)box(c,x,y+1-h,w,h,2,'#11223a');
     box(c,x+1,y+2-h,w-2,h-2,2,disabled?'#9c253db5':focus?'#026789b8':'#13213dc9',focus?'#ffdc87':disabled?'#ec7960':'#52617a',focus?1.1:.5);
     shine(c,ox,oy,Math.min(w,h)*.64,focus?'#fcab5288':'#50929355');
   }
   const pad=held?0:o.equipped?2:4;
   c.shadowColor=focus?'#ffe078':'#100d1c';c.shadowBlur=(focus?2.5:1)*scale;c.shadowOffsetY=held?1.5:0;
   const sprite=iconId<16?'gear':'loot';
   if(h>w*1.36&&[12,13,14,28,29,30,31].includes(iconId)){
     // Long weapons lie diagonally in the little inventory icon. Rotate
     // around their visual centre to use two or three rows of the pack.
     c.translate(ox,oy);c.rotate(-.61);
     const length=Math.min(h*.71,(w-pad)*(iconId===12||iconId===29?1.93:1.4));
     draw(c,sprite,iconId%16,0,0,length,length,true)
   }else draw(c,sprite,iconId%16,ox,oy,w-pad,h-pad,true);
   c.restore()
 }
 // The stash uses its own 10x10 grid and five smaller click targets.
 // Only the actual page, purse and item draw calls enter this layout.
 function vault(o,items,pointer){
   const xs=[19,56,93,242,279];
   const hot=pointer&&pointer.y>=o.y+19&&pointer.y<o.y+35?
     xs.findIndex(x=>pointer.x>=x+o.x&&pointer.x<x+o.x+27):-1;
   copyPage('vault',o,[o.page,o.gold,hot],320,352,c=>{
     c.fillStyle='#131622';c.fillRect(0,0,320,352);
     fillet(c,2,2,316,348,6,'#342127');
     c.save();c.beginPath();c.roundRect(6,5,308,342,3);c.clip();
     c.drawImage(images.armoire,5,-57,310,208);
     c.fillStyle=fade(c,6,4,0,343,['#122532df','#0b2630','#19373b','#141e27']);
     c.fillRect(6,5,308,343);c.restore();
     fillet(c,11,43,300,300,3,'#3a2428');
     pockets(c,10,48);
     for(let x of [7,313])for(let y of [8,43,345])jewel(c,x,y,2.4);
     lettering(c,tr('Coffre','Stash')+'  ·  '+o.page,160,11.4,10.7,'#ffde96','center',700,serif,127);
     box(c,122,18,109,18,3,'#081725','#bb8b50',.6);
     lettering(c,localNumber.format(numeral(o.gold)),225,27,11.2,'#fff1cd','right',700,font,95);
     const labels=['−10','−1',null,'+1','+10'];
     for(let i=0;i<xs.length;i++){
       const x=xs[i],on=hot===i,button=fade(c,0,19,0,16,on?
         ['#ffe5a6','#d99342']:['#32585c','#113243']);
       box(c,x,19,27,16,2.6,button,on?'#fff5da':'#c59c61',.71);
       if(i===2)draw(c,'loot',4,x+13.5,27,18,15,true);
       else lettering(c,labels[i],x+13.5,27.3,10.1,on?'#371f20':'#ffe7b1','center',780,font,24)
     }
   });
   for(const piece of items)if(piece.x>=o.x+12&&piece.x<o.x+308&&
     piece.y>=o.y+45&&piece.y<o.y+340)item(ctx,piece)
 }
 // Invoked only for an active native NumberInputState. Keep the input
 // selection, the exact limit and the native confirmation keys visible.
 function money(o,g){
   const {stash,cap,amount,cursor,from,to}=g;
   copyPage('money',o,g,320,352,c=>{
     c.fillStyle='#0611259e';c.fillRect(0,0,320,352);
     titlePanel(c,24,51,272,140,6);
     shine(c,77,82,48,'#ecac4633');
     draw(c,'loot',4,57,87,39,39,true);
     const title=stash?tr('Retirer de l’or','Withdraw gold'):tr('Séparer la pile','Split gold');
     lettering(c,title,84,77,16.2,'#ffdb95','left',730,serif,195);
     const note=cap?(tr('Maximum','Limit')+'  ·  '+localNumber.format(cap)+
       (cap===1?tr(' pièce',' coin'):tr(' pièces',' coins'))):tr('Aucun retrait possible','No gold available');
     lettering(c,note,84,97,11.3,'#f4ebd8','left',635,font,191);
     box(c,50,115,220,33,4,'#091728','#cea45d',.85);
     const f=amount.length>17?13:16;
     c.font='720 '+f+'px '+font;
     const x=61,offset=i=>x+c.measureText(amount.slice(0,i)).width;
     if(from!==to)box(c,offset(Math.min(from,to)),120,Math.abs(offset(to)-offset(from)),22,1,'#2a7084');
     const caret=offset(cursor);
     if(amount)lettering(c,amount,x,132,f,'#fff3d6','left',720,font,197);
     else lettering(c,'0',x,132,f,'#7e92aa','left',620);
     hairline(c,caret-.65,121,caret-.65,142,'#ffdb85',1.18);
     const ok=tr('Entrée','Enter'),esc=tr('Échap','Esc');
     for(const [x,k,l] of [[49,ok,tr('Valider','Confirm')],[170,esc,tr('Annuler','Cancel')]]){
       box(c,x,159,45,16,3,'#18384a','#a68051',.62);
       lettering(c,k,x+22.5,167,10,'#fbd992','center',740,font,38);
       lettering(c,l,x+51,167,10.35,'#f6efd9','left',650,font,57)
     }
   })
 }
 function inventory(o,items){
   if(!base)base=cache(320,352,bagBase);
   ctx.drawImage(base,o.x,o.y,320,352);
   for(const piece of items){
     if(piece.x<o.x-3||piece.x>=o.x+320||piece.y<o.y||piece.y>=o.y+352)continue;
     const cx=piece.x+piece.w/2-o.x,cy=piece.y-piece.h/2-o.y;
     const slot=equipment.find(([x,y,w,h])=>cx>=x&&cx<x+w&&cy>=y&&cy<y+h);
     if(slot){
       const [x,y,w,h]=slot;
       item(ctx,{...piece,x:o.x+x+2.3,y:o.y+y+h-3.4,w:w-5.3,h:h-4.9,equipped:true})
     }else item(ctx,piece)
   }
 }
 // Dynamic character folio. Numbers are the exact strings produced by
 // DrawChr. A slot with no callback is a heading, never a missing stat.
 let sheetCache,sheetKey='',actionBar;
 function numeral(t){return parseInt(String(t).replace(/[^\d\-]/g,''),10)||0}
 const localNumber=new Intl.NumberFormat(english?'en-US':'fr-FR');
 function paintSheet(c,v,enabled,pressed){
   const cream='#ffedc2',sky='#9adada',gold='#f7c674',white='#fff8eb';
   const thin='#bc915874';
   c.fillStyle='#190f1a';c.fillRect(0,0,320,352);
   titlePanel(c,2.2,2.1,315.6,347.8,6);
   c.save();
   c.beginPath();c.roundRect(10,10,300,94,4);c.clip();
   c.drawImage(images.armoire,10,-29,300,193);
   c.fillStyle=fade(c,10,6,0,98,['#100e20aa','#120f1af7','#142538']);c.fillRect(10,10,300,98);
   shine(c,46,49,47,'#edab5455');c.restore();
   const line=(x,y,X)=>hairline(c,x,y,X,y,thin,.55);
   const text=(value,x,y,size=10,col=cream,align='left',max=118,weight=600,family=font)=>lettering(c,value,x,y,size,col,align,weight,family,max);
   // Portrait, class, current level and purse
   c.save();c.beginPath();c.arc(45,45,29,0,Math.PI*2);c.fillStyle='#0a2130';c.fill();
   c.lineWidth=1.4;c.strokeStyle=fade(c,45,16,0,60,['#ffe0a6','#af5b23','#f6be67']);c.stroke();c.clip();
   shine(c,45,42,32,'#62bbb7aa');
   const role=/chevalier|knight|warrior/i.test(v[1])?0:/scout|éclaireuse|archère|rogue/i.test(v[1])?1:/arcanist|sorcerer/i.test(v[1])?2:3;
   draw(c,'portraits',role,45,47,60,60,true);c.restore();
   jewel(c,45,73,3.1);
   text(v[0],84,31,18,white,'left',132,700,serif);
   text(v[1],84,49,11.7,gold,'left',121,650,serif);
   text(tr('Niveau ',"Level ")+v[2],84,65,10,sky);
   draw(c,'loot',4,235,30,21,21,true);
   text(v[17],300,30,12.5,cream,'right',53,700);
   const threshold=numeral(v[4]),xp=numeral(v[3]);
   text(tr('Expérience',"Experience"),18,87,9.2,sky,'left',62);
   text(threshold?v[3]+' / '+v[4]:v[3],88,87,10,white,'left',115);
   text(threshold?localNumber.format(Math.max(0,threshold-xp))+tr(' à gagner'," to go"):tr('Niveau maximal',"Max level"),302,87,9.2,gold,'right',102);
   const band=(x,y,w,h,t,col)=>{
     box(c,x,y,w,h,h/2,'#080f1b','#af8554',.63);
     if(t<=0)return;
     const len=Math.min(w-2,Math.max(1,t*(w-2)));
     box(c,x+1,y+1,len,h-2,Math.min(h/2-1,len/2),fade(c,x,y,0,h,col));
   };
   band(18,95,284,5.8,threshold?xp/threshold:1,['#fff4c0','#e9923b','#794127']);
   line(12,106,308);jewel(c,160,106,2.6);
   const title=(label,x,y,len)=>text(label,x,y,11.3,gold,'left',len,700,serif);
   title(tr('Attributs',"Attributes"),17,119,54);
   for(const [s,x] of [['Base',84],['Bonus',112],['Total',153]])text(s,x,120,8.6,sky,'center',34);
   for(let i=0;i<4;i++){
     const y=146+28*i,add=!!(enabled&(1<<i));
     const a=v[7+2*i],b=v[8+2*i],d=numeral(b)-numeral(a);
     if(i%2===0)box(c,14,y-12,160,24,3,'#6ad1e50d');
     text([tr('Force',"Strength"),tr('Magie',"Magic"),tr('Dextérité',"Dexterity"),tr('Vitalité',"Vitality")][i],18,y,10,cream,'left',52);
     text(a,84,y,10,'#dce4df','center',25);
     text(d?(d>0?'+':'')+d:'–',112,y,9.6,d>0?'#79e2aa':d<0?'#ff917e':'#91a9af','center',28);
     if(add){
       const down=!!(pressed&(1<<i));
       fillet(c,137,y-10,39,20,3,down?'#0a484a':'#16605f');
       text(b,149,y,10,white,'center',20);text('+',167,y,14,'#ffdc82','center',12,700);
     }else{
       box(c,136,y-9,35,18,3,'#091a29','#7e785d',.54);
       text(b,153.5,y,11.5,white,'center',32,700)
     }
   }
   line(17,245,173);
   text(tr('Points à répartir',"Points available"),18,258,9.7,sky);text(v[15]||'0',162,258,12,gold,'right',40,700);
   hairline(c,181,113,181,330,thin);
   const row=(label,id,y,col=cream)=>{
     text(label,190,y,9.7,col,'left',65);
     text(v[id],302,y,10.8,white,'right',46,650)
   };
   title('Combat',190,119,110);
   line(190,130,302);
   row(tr('Armure',"Armor"),18,146);row(tr('Précision',"To hit"),19,169);row(tr('Dégâts',"Damage"),20,192);
   title(tr('Résistances',"Resistances"),190,219,110);
   line(190,230,302);
   for(let i=0;i<3;i++){
     const y=246+30*i,col=['#d3afff','#ffa473','#ffe993'][i];
     row([tr('Magie',"Magic"),tr('Feu',"Fire"),tr('Foudre',"Lightning")][i],25+i,y,col);
     band(190,y+9,112,4.2,numeral(v[25+i])/100,['#edf2ec',col,'#867151'])
   }
   for(let i=0;i<2;i++){
     const y=282+i*31,max=v[21+i*2],now=v[22+i*2];
     const col=i?['#eaffff','#29c1ea','#2847ac']:['#ffddb9','#f65863','#891336'];
     text(i?'Mana':tr('Vie',"Life"),18,y,10.2,i?'#92dbff':'#ffa39a');
     text(now+' / '+max,170,y,11.2,white,'right',105,700);
     band(18,y+8,152,7.4,numeral(now)/Math.max(1,numeral(max)),col)
   }
   jewel(c,181,336,2.5)
 }
 function statistics(at,values,enabled,pressed){
   if(!at||values[27]==null||!values[0])return;
   const key=JSON.stringify(values)+'/'+enabled+'/'+pressed;
   if(key!==sheetKey||!sheetCache){
     sheetCache=cache(320,352,c=>paintSheet(c,values,enabled,pressed));sheetKey=key
   }
   ctx.drawImage(sheetCache,at.x,at.y,320,352)
 }
 const controls=[[tr('Héros',"Hero"),9,9],[tr('Quêtes',"Quests"),9,35],[tr('Carte',"Map"),9,75],['Menu',9,101],[tr('Sac',"Pack"),560,9],[tr('Sorts',"Spells"),560,35]];
 function button(c,label,x,y,active){
   const metals=active?['#3d8487','#21465b','#193044','#0e2033']:['#f9d797','#bc8544','#854825','#c78942'];
   const text=active?'#fff6ce':'#341e19';
   fillet(c,x-1.8,y-1.8,74.6,22.6,3.3,'#301d20');
   box(c,x,y,71,19,2.4,fade(c,0,y,0,19,metals),'#291926',.65);
   box(c,x+2,y+2,67,14.3,1.6,active?null:fade(c,0,y,0,16,['#ffefb5','#d89748']),'#ffe6a878',.45);
   lettering(c,label.toLocaleUpperCase(english?'en':'fr'),x+35.5,y+(active?10.5:10),10.5,text,'center',750,serif,50);
   for(const i of [x+5,x+66]){box(c,i-1,y+8.6,2,2,1,'#4d311c');box(c,i-1,y+8.1,1.2,1,.5,'#fff5b6')}
 }
 function furniture(c){
   // Leave the readable four-line native description area and active
   // shortcut intact. All hit zones remain those of the controller.
   fillet(c,.9,.55,638.2,126.7,3,fade(c,0,0,0,128,['#462a23','#301f21','#241820']));
   for(let i=0;i<500;i++){
     const x=(i*283+9)%640,y=4+(i*43)%118;
     hairline(c,x,y,x+4+i%23,y-.8, i%3?'#100b144f':'#fed4811b',.6)
   }
   for(const x of [5,556]){
     fillet(c,x,4.8,79,118.5,4,fade(c,x,4,0,120,['#172e36','#254545','#11262c']));
     for(let i=0;i<3;i++){
       const a=x+12,b=x+67;
       hairline(c,a,64-i*2,b,64-i*2,['#684738','#d6ae6a','#725446'][i])
     }
     jewel(c,x+39.5,62,4)
   }
   fillet(c,169.8,39.8,300.4,80,4,'#0f1a29');
   box(c,172.6,42.5,294.8,74.5,2,null,'#936d4e',.8);
   c.clearRect(174,44,292,71);
   fillet(c,199,1,242,38,4,'#533123');
   for(let i=0;i<8;i++){
     const X=204+29*i;
     box(c,X-.42,5.5,28.84,29,2.1,fade(c,X,6,0,29,['#0a1522','#1c3041']),'#bf8653',.5);
     box(c,X+.3,6.2,27,27,1.8,null,'#0e131e',.75);
     hairline(c,X+3,32.3,X+24,32.3,'#40525c',.45);
   }
   for(const [s,x,y] of controls)button(c,s,x,y,false);
   fillet(c,564,67,62,56,4,'#281823');c.clearRect(567,69,56,54);
   for(const X of [136,504]){
     shine(c,X,76,69,'#bc6d2850');
     for(const side of [-1,1]){
       const x=X+42*side;
       if((x>160&&x<480))jewel(c,x+side*7,20,4.3)
     }
   }
   jewel(c,320,122,3.5)
 }
 function hud(origin,health,items,pointer,pressed,active=0){
   if(!actionBar)actionBar=cache(640,128,furniture);
   const {x,y}=origin;
   ctx.save();ctx.translate(x,y);
   ctx.drawImage(actionBar,0,0,640,128);
   for(const [i,[label,X,Y]] of controls.entries()){
     const hot=pointer&&pointer.x-x>=X&&pointer.x-x<X+71&&pointer.y-y>=Y&&pointer.y-y<Y+19;
     if(hot||active&(1<<i))button(ctx,label,X,Y,true)
   }
   for(let i=0;i<8;i++){
     const X=204+29*i;
     const it=items.find(o=>Math.abs(o.x-x-X)<7&&o.y-y>16&&o.y-y<39);
     if(it){
       const id=icon(it.id);
       if(it.focus)box(ctx,X+.4,6.2,27,27,2,'#285f62','#ffce7a',1);
       draw(ctx,id<16?'gear':'loot',id%16,X+12,19.5,21.6,24.7,true)
     }
     lettering(ctx,i+1,X+26,28,8.4,it?'#ffefc7':'#68818b','right',700)
   }
   for(let i=0;i<2;i++){
     const a=i?504:136,now=health[2*i],max=health[2*i+1],t=Math.max(0,Math.min(1,now/Math.max(1,max)));
     const r=36.4,cy=28;
     ctx.beginPath();ctx.arc(a,cy,42.75,0,Math.PI*2);
     ctx.fillStyle='#2f1b20';ctx.fill();ctx.strokeStyle='#d7994c';ctx.lineWidth=.95;ctx.stroke();
     draw(ctx,'metalwork',i,a,cy,85.4,88);
     if(t<.999){
       ctx.save();ctx.beginPath();ctx.arc(a,cy,r,0,Math.PI*2);ctx.clip();
       const cut=cy+r-2*r*t;
       ctx.fillStyle='#101327e5';ctx.fillRect(a-r,cy-r,r*2,cut-cy+r);
       if(t>0)hairline(ctx,a-r,cut,a+r,cut,i?'#61eaff':'#ff9988',1.15);
       ctx.restore()
     }
     draw(ctx,'metalwork',i+2,a,88,76,80);
     if(pointer&&Math.abs(pointer.x-x-a)<42&&Math.abs(pointer.y-y-30)<43||t<.43){
       box(ctx,a-30,21,60,17,5,'#0c1019d4','#fff0bb91',.6);
       lettering(ctx,Math.floor(now)+' / '+Math.floor(max),a,30,10.2,'#fff6d8','center',700,font,55)
     }
   }
   ctx.restore()
 }
 // Illustrated pages. All seven spell positions stay locked to the
 // engine's icon column. Unknown entries reveal the landscape underneath.
 const plateNames=['chapterMine','chapterWater','chapterCrystal','chapterForge','chapterTown'];
 const pageNumbers=['I','II','III','IV','V'];
 const volume={vault:{},money:{},guide:{},book:{},journal:{},hints:{}};
 function copyPage(key,o,state,w,h,paint){
   const page=volume[key],stamp=JSON.stringify(state);
   if(page.stamp!==stamp){
     page.image=cache(w,h,paint);page.stamp=stamp
   }
   ctx.drawImage(page.image,o.x,o.y,w,h)
 }
 function vignette(c,name){
   c.fillStyle='#19222e';c.fillRect(0,0,320,352);
   fillet(c,1.5,1.5,317,349,7,'#152938');
   c.save();
   c.beginPath();c.roundRect(5,5,310,342,4);c.clip();
   c.fillStyle='#101d2e';c.fillRect(5,5,310,342);
   c.drawImage(images[name],-66,5,452,339);
   c.fillStyle=fade(c,0,3,0,339,['#0d2334','#0b1c2cce','#09162686','#10172930','#0c172ceb']);
   c.fillRect(4,4,312,344);
   c.restore();
   box(c,5,5,310,342,4,null,'#bd9460',.65);
   for(const X of [5.8,314.2])for(const Y of [6,346])jewel(c,X,Y,2.5)
 }
 function badge(c,id,x,y,d,disabled=false){
   const name=id<16?'sigils':id<37?'charms':'sparks';
   const slot=id<16?id:id<=29?id-16:id<=34?-1:id<37?id-21:id-37;
   if(id===26||slot<0||slot>15){jewel(c,x,y,d/7);return}
   c.save();
   c.beginPath();c.arc(x,y,d*.5,0,Math.PI*2);c.fillStyle='#091423';c.fill();
   c.clip();
   if(disabled)c.globalAlpha*=.45;
   draw(c,name,slot,x,y,d,d);
   c.restore()
 }
 function book(o,mouse){
   let hover=-1;
   if(mouse&&mouse.x>=o.x+11&&mouse.x<o.x+48&&mouse.y>=o.y+18&&mouse.y<o.y+314)hover=Math.floor((mouse.y-o.y-18)/43);
   const hovered=mouse&&mouse.y>=o.y+320&&mouse.y<o.y+349?Math.floor((mouse.x-o.x-7)/(o.tabs===5?61:76)):-1;
   copyPage('book',o,[o.rows,o.tab,o.tabs,hover,hovered],320,352,c=>{
     vignette(c,plateNames[o.tab]||'chapterTown');
     const cap=tr('GRIMOIRE','SPELLBOOK');
     lettering(c,cap,160,10.3,9.8,'#ffe2a7','center',740,serif);
     for(const i of [-1,1]){
       hairline(c,160+i*47,10,160+i*120,10,'#c8955b92');
       jewel(c,160+i*41,10,1.8)
     }
     let end=0;
     for(const [i,row] of o.rows.entries()){
       if(!row)continue;
       const y=18+i*43,hot=i===hover||row.selected;
       const [name,rank,detail,effect]=row.text;
       box(c,9,y-.6,302,39.5,6,fade(c,10,y,290,40,hot?['#255465','#194354','#152438']:['#172637','#13273b','#0c1829']),hot?'#f2c56f':'#826347',hot?1.1:.7);
       if(hot)shine(c,31,y+19,22,'#72dfee5c');
       badge(c,row.id,29.7,y+19.2,36.7,row.disabled);
       hairline(c,53,y+6,53,y+33,hot?'#dfb674aa':'#815e48');
       const pale=row.disabled?'#c4d1d6':'#ffe7b2';
       if(name)lettering(c,name,61,y+11,14.3,pale,'left',740,serif,rank?177:239);
       if(rank)lettering(c,rank,300,y+11,10.7,'#9ee9e3','right',720,font,63);
       if(detail)lettering(c,detail,61,y+29,10.8,'#c1d6dc','left',620,font,effect?109:239);
       if(effect)lettering(c,effect,300,y+29,10.8,'#e7e8d9','right',630,font,128);
       end=i+1
     }
     if(end===0){
       c.save();c.shadowColor='#081324';c.shadowBlur=scale*4;
       draw(c,'sparks',15,160,129,83,83);c.restore();
       titlePanel(c,30,182,260,57,7);
       lettering(c,tr('Aucun sort sur cette page','No spells on this page'),160,202,15,'#ffe9b5','center',710,serif,234);
       lettering(c,tr('Lis des livres pour apprendre des sorts.','Read spellbooks to learn spells.'),160,221,10.9,'#d9e8e9','center',590,font,233)
     }else if(end<6){
       const label=tr('Sélectionne une icône pour l’activer.','Select an icon to make it active.');
       box(c,21,285,278,23,9,'#081526ed','#ae875b',.5);
       lettering(c,label,160,297,10.7,'#fce4b7','center',630,font,260)
     }
     const step=o.tabs===5?61:76;
     for(let i=0;i<o.tabs;i++){
       const left=7+i*step+ +(step===76&&i>1),active=i===o.tab;
       const body=fade(c,0,320,0,28,active?['#ffe7a3','#eab462','#ae6838']:i===hovered?['#256075','#163c53']:['#163548','#0c1b30']);
       box(c,left+1,320,step-2,26.7,3.5,body,active?'#ffebba':'#ac8655',.95);
       if(active)jewel(c,left+step/2,319.4,3);
       lettering(c,pageNumbers[i],left+step/2,334.1,14,active?'#271822':'#e7c88e','center',750,serif)
     }
   })
 }
 function journal(o){
   copyPage('journal',o,[o.rows,o.selected],320,352,c=>{
     vignette(c,'chapterTown');
     const top=o.rows.length?o.rows[0].y:157,big=top>=107;
     const title=tr('Journal des quêtes','Quest journal');
     if(big){
       c.save();c.shadowColor='#0c172b';c.shadowBlur=scale*4;
       draw(c,'sparks',14,160,top*.32,Math.min(81,top*.47),Math.min(81,top*.47));
       lettering(c,title,160,top*.63+8,20,'#ffecba','center',750,serif,248);
       c.restore();
       for(const s of [-1,1])hairline(c,160+s*11,top*.63+26,160+s*83,top*.63+26,'#d8aa69');
       jewel(c,160,top*.63+26,3.25)
     }else{
       lettering(c,title,160,top*.39,Math.min(18,top*.39),'#ffdf9c','center',750,serif,229)
     }
     if(!o.rows.length){
       titlePanel(c,27,158,266,65,7);
       lettering(c,tr('Aucune quête en cours','No active quests'),160,181,16.2,'#ffedc4','center',720,serif);
       lettering(c,tr('Parle aux habitants de Valbois.','Talk to the villagers in Valbois.'),160,202,11.4,'#d5e6ea','center',610,font,237);
       return
     }
     const spacing=o.rows.reduce((v,r,i)=>i?Math.min(v,r.y-o.rows[i-1].y):v,24);
     const bottom=o.rows.at(-1).y,half=Math.max(6,Math.min(11,spacing*.49));
     const total=o.rows.filter(r=>!r.done).length;
     box(c,17,top-half-4,286,bottom-top+half*2+8,5,'#081624ec','#9c744a',.66);
     for(const r of o.rows){
       const y=r.y;
       const lit=o.selected===y;
       if(lit){
         box(c,21,y-half,278,2*half,3,fade(c,20,y,280,0,['#113948','#205362','#113948']),'#e9bf74',.68);
         jewel(c,32,y,2.75);jewel(c,288,y,2.75)
       }
       if(r.done){
         hairline(c,42,y,44.4,y+2.3,'#88d8ba',1.2);
         hairline(c,44.4,y+2.3,49,y-3.6,'#88d8ba',1.2)
       }
       lettering(c,r.s,160,y+.3,Math.min(13.5,spacing*.77),lit?'#ffedbb':r.done?'#a5c6c2':'#e2eef4','center',lit?760:650,spacing>=18?serif:font,217)
     }
     const count=tr(total+' en cours',total+' active');
     const done=o.rows.length-total;
     const progress=count+'   ·   '+tr(done+' terminée'+(done===1?'':'s'),done+' completed');
     lettering(c,progress,160,336,10.6,'#efd29a','center',680,font,267)
   })
 }
 function info(at,hints){
   // Leave the original chat, notifications and empty state intact.
   if(!hints.length||hints.length>5)return;
   copyPage('hints',{x:at.x+174,y:at.y+44},hints,292,71,c=>{
     c.fillStyle=fade(c,0,0,0,71,['#0c1a2b','#102a39','#0b1b2d']);c.fillRect(0,0,292,71);
     shine(c,146,25,105,'#33566756');
     const n=hints.length,step=Math.min(16,62/n);
     const y=35.7-step*(n-1)/2;
     const cols=['#ffdf9d','#9edbff','#ffba8b','#ffab85','#ffe299'];
     if(n===1){
       for(const v of [17,54]){
         hairline(c,88,v,204,v,'#a88e60ad',.55);
         jewel(c,146,v,1.75)
       }
     }
     for(const [i,{s,f}] of hints.entries()){
       const ink=f&0x80000?1:f&0x100000?2:f&0x40000?3:f&0x4000?4:0;
       const caption=!i&&n<=4;
       const size=n===1?16:caption?14.2:Math.min(11.6,step*.84);
       lettering(c,s,146,y+i*step,size,i===0||ink?cols[ink]:'#d7e5ec','center',caption?710:600,caption?serif:font,280)
     }
   })
 }
 function spells(at,current,list,pointer){
   const c=ctx;
   if(current||list.length)c.save();
   const tile=(entry,x,y,main)=>{
     const hi=entry.type||pointer&&pointer.x>=x&&pointer.x<x+56&&pointer.y>=y&&pointer.y<y+56;
     if(!main)box(c,x,y,56,56,0,'#0e1e30');
     box(c,x+.6,y+.6,54.8,54.8,main?3.2:1.8,fade(c,x,y,55,55,hi?['#255566','#17243d']:['#142e41','#09142a']),hi?'#ffda7d':'#97734c',hi?1.4:.8);
     badge(c,entry.id,x+28,y+28,50,entry.disabled);
     if(entry.key){
       box(c,x+28,y+1,27,13.5,3,'#0b1728f5','#ce9e5a',.6);
       lettering(c,entry.key,x+41.5,y+8,9.8,'#ffe5a9','center',740,font,24)
     }
     if(entry.type){
       box(c,x+.8,y+40,54.4,15,2,'#0c182bed','#e9c67f',.65);
       lettering(c,entry.type,x+28,y+48,9.5,'#f3ddaf','center',750,font,51)
     }
   };
   if(current)tile(current,at.x+567,at.y+67,true);
   for(const entry of list)tile(entry,entry.x,entry.y-55,false);
   if(current||list.length)c.restore()
 }
 function titlePanel(c,x,y,w,h,r=9){
   fillet(c,x,y,w,h,r,fade(c,x,y,0,h,['#133446','#0f2536','#101929']));
   box(c,x+5,y+5,w-10,h-10,r-3,null,'#8a7054',.65);
   box(c,x+7,y+7,w-14,h-14,r-4,null,'#284653',.65);
   for(const X of [x+5,x+w-5])for(const Y of [y+5,y+h-5])jewel(c,X,Y,3);
 }
 function paintSpeech(c,s){
   const [,title,by,body]=s;
   const person=people[by],archive=person===undefined;
   // The whole passage remains visible. Native speech controls dismissal.
   c.fillStyle='#09112373';c.fillRect(0,0,640,352);
   titlePanel(c,27,42,586,267);
   c.save();
   c.beginPath();c.roundRect(36,51,568,249,4);c.clip();
   shine(c,110,145,158,'#12636d9c');
   shine(c,475,325,137,'#2437558c');
   hairline(c,171,80,171,270,'#e8b96463');
   for(const y of [78,271])jewel(c,171,y,2);
   c.save();
   c.translate(103,152);c.beginPath();c.ellipse(0,0,50,64,0,0,2*Math.PI);
   c.fillStyle=fade(c,0,-65,0,125,['#497882','#264557','#192535']);c.fill();
   c.strokeStyle='#f5c885';c.lineWidth=1.6;c.stroke();
   c.beginPath();c.ellipse(0,0,54,68,0,0,2*Math.PI);c.lineWidth=.6;c.strokeStyle='#ab8853';c.stroke();
   c.restore();
   draw(c,archive?'loot':'locals',archive?9:person,103,150,103,125,true);
   jewel(c,103,85,4,true);
   if(!archive)lettering(c,by,103,245,17,'#ffe1a6','center',700,serif,116);
   else lettering(c,by,103,245,13,'#ffe1a6','center',700,serif,117);
   lettering(c,title,193,88,22,'#ffdf9c','left',700,serif,384);
   hairline(c,194,111,572,111,'#a98658',.85);jewel(c,576,111,2.5);
   let size=16.5,lines;
   do {
     c.font='500 '+size+'px '+font;
     let line='';lines=[];
     for(const word of body.replace(/ ([!?:;])/g,'\u202f$1').split(' ')){
       const candidate=line?line+' '+word:word;
       if(line&&c.measureText(candidate).width>383){lines.push(line);line=word}
       else line=candidate
     }
     lines.push(line);if(lines.length*size*1.36<=148)break;
     size-=.5
   }while(size>=11.5);
   for(let j=0;j<lines.length;j++)lettering(c,lines[j],194,135+j*size*1.36,size,'#fff3dc','left',500,font,389);
   lettering(c,tr('Continuer',"Continue"),560,283,11,'#d1c5a5','right',600);
   jewel(c,575,283,3.4);
   c.restore()
 }
 function speech(origin,passage){
   if(lastSpeech!==passage||!cachedSpeech){lastSpeech=passage;cachedSpeech=cache(640,352,c=>paintSpeech(c,passage))}
   ctx.drawImage(cachedSpeech,origin.x,origin.y,640,352)
 }
 const menuNames=english?{'Quit Diablo':'Quit','Exit Diablo':'Quit','Quit Game':'Quit','Music Disabled':'Music off','Sound Disabled':'Sound off','Gamma':'Brightness','Previous Menu':'Back','Restart In Town':'Return to town','Exit to Main Menu':'Main Menu'}:{'Options':'Options','Save Game':'Sauvegarder','Load Game':'Charger',
   'Exit to Main Menu':'Menu principal','Quit Game':'Quitter','Music':'Musique',
   'Music Disabled':'Musique','Sound':'Son','Sound Disabled':'Son','Gamma':'Luminosité',
   'Speed':'Vitesse','Previous Menu':'Retour','Restart In Town':'Retour au village',
   'Restart in Town':'Retour au village','New Game':'Nouvelle partie','Quit Diablo':'Quitter'};
 function paintMenu(c,items){
   const sliders=items.some(i=>i.slider),w=sliders?504:324;
   c.fillStyle='#02091993';c.fillRect(0,0,640,352);
   titlePanel(c,320-w/2,35,w,311,10);
   shine(c,320,88,166,'#20707b66');
   c.save();c.shadowColor='#071027';c.shadowBlur=5*scale;c.shadowOffsetY=2*scale;
   c.drawImage(images.logo,160,0,320,107);
   c.restore();
   hairline(c,320-w/2+20,108,320+w/2-20,108,'#ab8553');
   jewel(c,320,108,3);
   items.forEach(({label,selected,active,slider,t},i)=>{
     const y=139.5+45*i;
     const enabled=active||slider;
     const ink=enabled?selected?'#fff4d4':'#ffe0a0':'#8597a4';
     if(selected){
       const fill=fade(c,0,y-18,0,36,['#217478','#16535e','#153649']);
       box(c,320-w/2+13,y-18,w-26,36,6,fill,'#efc07a',1);
       jewel(c,320-w/2+24,y,4,true);jewel(c,320+w/2-24,y,4,true)
     }else if(i<items.length-1&&!items[i+1].selected)hairline(c,320-w/2+30,y+22.5,320+w/2-30,y+22.5,'#7a837c4d');
     const title=menuNames[label]||label;
     if(slider){
       lettering(c,title,110,y+1,18,ink,'left',700,serif,137);
       const v=Math.max(0,Math.min(1,t)),tip=276+v*256;
       box(c,263,y-6,283,12,6,'#081421','#ce9255',.85);
       box(c,266,y-3.5,tip-266,7,3,fade(c,266,0,267,0,['#259494','#66e5ca']));
       for(let j=0;j<=8;j++)hairline(c,276+j*32,y+8,276+j*32,y+10.2,'#d6ad69',.78);
       jewel(c,tip,y,7,true)
     } else {
       lettering(c,title,320,y+1,20.5,ink,'center',700,serif,w-84)
     }
   })
 }
 function menu(origin,items){
   const key=JSON.stringify(items);
   if(key!==lastMenu||!cachedMenu){cachedMenu=cache(640,352,c=>paintMenu(c,items));lastMenu=key}
   ctx.drawImage(cachedMenu,origin.x,origin.y,640,352)
 }
 // The native list still handles keyboard, pointer and controller input.
 // Its row rectangles, including the selected row, also place the type.
 let cover,coverKey='',coverBg;
 function title(rows,selected,pointer){
   const key=selected+'|'+rows.join('\n');
   if(!coverBg)coverBg=cache(640,480,c=>{
     const im=images.chapterTown;
     c.drawImage(im,0,0,640,480);
     c.fillStyle=fade(c,0,0,0,480,['#09132561','#0f162200','#140d1011','#0a132045']);c.fillRect(0,0,640,480);
     const g=c.createRadialGradient(320,240,100,320,240,410);
     g.addColorStop(0,'#11142115');g.addColorStop(1,'#101522aa');c.fillStyle=g;c.fillRect(0,0,640,480);
     c.save();
     c.shadowColor='#120c19c0';c.shadowOffsetY=4*scale;c.shadowBlur=9*scale;
     c.drawImage(images.logo,93,10,454,151.33);c.restore();
   });
   if(key!==coverKey||!cover){
     coverKey=key;cover=cache(640,480,c=>{
       c.drawImage(coverBg,0,0,640,480);
       c.save();c.translate(320,192);
       const h=rows.length*43;
       // Dark stained enamel, two fine brass rules, a tiny inlaid compass.
       c.save();c.shadowColor='#15121ec2';c.shadowBlur=11*scale;c.shadowOffsetY=4*scale;
       box(c,-140,-14,280,h+28,13,'#251721');c.restore();
       fillet(c,-139,-13,278,h+26,12,fade(c,0,0,0,h,['#214241','#142832','#101b29','#182c34']));
       box(c,-134,-8,268,h+16,8,null,'#cba2659d',.8);
       for(const y of [-11.5,h+11.5]){
         for(const s of [-1,1]){
           hairline(c,s*15,y,s*85,y,'#ffe6ab',.85);jewel(c,s*17,y,2.2);
           jewel(c,s*125,y,2.3)
         }
         jewel(c,0,y,5.5)
       }
       for(let i=0;i<rows.length;i++){
         const y=i*43+21.5,hot=i===selected;
         if(hot){
           fillet(c,-128,y-18.5,256,37,6,fade(c,0,y-18,0,36,['#ffde92','#f1b457','#e7983f']));
           box(c,-124.5,y-15,249,30,3,null,'#fff0af',.7);
           for(const s of [-1,1])jewel(c,108*s,y,4.25)
         }else if(i&&i-1!==selected){
           hairline(c,-98,y-21.5,98,y-21.5,'#c198656a');jewel(c,0,y-21.5,1.65)
         }
         const label=rows[i];
         lettering(c,label,0,y+1.1,21,hot?'#ffeba0':'#080d1e','center',700,serif,192);
         lettering(c,label,0,y,21,hot?'#40211b':'#ffebbd','center',700,serif,192)
       }
       c.restore()
     })
   }
   ctx.drawImage(cover,0,0,640,480);cursor(pointer)
 }
 // Full-colour frontend. Use the exact line rectangles from the current
 // native screen and its focus ornament. No duplicate input listeners.
 let frontKey='',frontImage;
 function front(frame,kind,pointer){
   const {lines,focus,face}=frame;
   const hero=kind==='hero',diff=kind==='difficulty';
   const entries=lines.filter(l=>l.h>0&&l.w>0&&l.y<480&&l.s.trim());
   const caption=entries.find(t=>t.y===161);
   const question=entries.find(t=>t.y===211&&t.x>=238);
   const menu=entries.filter(l=>hero||diff?l.x>=239&&l.y>=244&&l.y<427:l.h===26&&l.y>=204&&l.x>=48);
   const naming=hero&&question&&/\b(?:nom|name)\b/i.test(question.s);
   const editor=naming&&entries.find(l=>l.x===308&&l.y===318&&l.h===31);
   const languageRow=kind==='settings'&&/^(langue|language)$/i.test(caption?.s);
   if(kind==='settings'){
     // Keep native dialogs for input binding and prompts with missing spans.
     let expected=204;
     for(const t of menu){
       if(t.y!==expected&&!(expected+26===t.y&&/^(retour|back)$/i.test(t.s)))return false;
       expected=t.y+26
     }
   }
   if(!caption||!naming&&(!focus||!menu.length||menu.some(l=>/[{}]/.test(l.s))))return false;
   if(hero&&!question)return false;
   if(!hero&&!diff&&!menu.some(l=>Math.abs(l.y+l.h/2-focus.y)<l.h*.57))return false;
   const key=JSON.stringify([kind,entries,focus,face]);
   if(!frontImage||key!==frontKey){
     frontKey=key;
     frontImage=cache(640,480,c=>{
       const white='#ffefd5',sky='#a4d8e5',gold='#ffd895';
       const text=(s,x,y,h,col=white,width=540,align='center',fam=serif,weight=700)=>
         lettering(c,s,x,y,h,col,align,weight,fam,width);
       function wrap(s,x,y,w,h,sz,color,align='center'){
         const parts=s.trim().split(/\s+/);
         let out=[];
         do{
           c.font='620 '+sz+'px '+font;
           out=[];
           let line='';
           for(const word of parts){
             const t=line?line+' '+word:word;
             if(line&&c.measureText(t).width>w){out.push(line);line=word}
             else line=t;
           }
           out.push(line);
           if(out.length*sz*1.31<=h)break;
           sz-=.4;
         }while(sz>=8.5);
         const step=Math.min(sz*1.31,h/out.length);
         out.forEach((line,i)=>text(line,x,y+(i+.5)*step,sz,color,w,align,font,620));
       }
       c.drawImage(images.chapterTown,0,0,640,480);
       c.fillStyle=fade(c,0,0,0,480,['#14253c44','#0d142d45','#0b11258c','#0b1125ad']);
       c.fillRect(0,0,640,480);
       c.save();c.shadowColor='#120e1ecb';c.shadowOffsetY=3*scale;c.shadowBlur=8*scale;
       c.drawImage(images.logo,124,5,392,130.67);
       c.restore();
       titlePanel(c,13,146,614,331,12);
       shine(c,320,159,222,'#23636965');
       text(caption.s,320,177.4,21,gold,470);
       for(const side of [-1,1]){
         hairline(c,320+side*190,178,320+side*276,178,'#dea960');
         jewel(c,320+side*186,178,2.8)
       }
       hairline(c,30,196,610,196,'#7c937f9d');
       if(hero){
         fillet(c,28,206,184,251,7,'#162538');
         c.save();c.beginPath();c.roundRect(30,208,180,107,[5,5,0,0]);c.clip();
         c.drawImage(images.chapterTown,17,195,207,151);
         c.fillStyle=fade(c,0,210,0,105,['#0a24309c','#10405277','#142438ec']);
         c.fillRect(25,200,190,120);
         shine(c,116,261,76,'#ffc96872');
         if(images.portraits)draw(c,'portraits',Math.min(face,3),120,264,133,114,true);
         else{draw(c,'torso',1,120,308,88,75,true);draw(c,'hero',1,120,251,95,88,true)}
         c.restore();
         const labels=english?['Level','Strength','Magic','Dexterity','Vitality']:['Niveau','Force','Magie','Dextérité','Vitalité'];
         [323,358,379,400,421].forEach((y,i)=>{
           const val=entries.find(l=>l.y===y&&l.x>=149&&l.x<215);
           if(!i)box(c,34,319,172,28,4,'#285259','#bc9c63',.65);
           else if(!(i%2))box(c,35,y-.5,170,21,3,'#1b3248');
           text(labels[i],46,y+10.5,i?12:14,i?sky:gold,110,'left',i?font:serif,700);
           text(val?.s||'–',194,y+10.5,i?12.3:14.2,white,42,'right',font,700)
         });
       }
       if(diff){
         const ranks=english?['Normal','Hard','Expert']:['Normal','Difficile','Extrême'];
         const selected=Math.max(0,Math.min(2,Math.round((focus.y-295)/26)));
         const desc=(english?[
           'Start here with a new hero. Follow the mine rails and find the missing crew.',
           'Tougher creatures guard the tunnels. Bring an experienced hero and well-chosen gear.',
           'The fiercest guardians await you in the depths. A challenge for your most seasoned heroes.'
         ]:[
           'Pour un nouveau héros. Suis les rails de la mine et retrouve l’équipe disparue.',
           'Les créatures des galeries sont plus coriaces. Choisis un héros expérimenté et bien équipé.',
           'Les gardiens les plus redoutables t’attendent dans les profondeurs. Pour les héros les plus aguerris.'
         ])[selected];
         fillet(c,28,207,232,251,7,'#172c3e');
         c.save();c.beginPath();c.roundRect(30,209,228,125,[5,5,0,0]);c.clip();
         c.drawImage(images[['chapterMine','chapterCrystal','chapterForge'][selected]],30,186,228,171);
         c.fillStyle=fade(c,0,277,0,59,['#14263400','#172c3e']);c.fillRect(29,276,232,60);
         c.restore();
         text(ranks[selected],144,338,18,gold,192);
         wrap(desc,144,362,191,78,12.3,white)
       }
       if(question)text(question.s,question.x+question.w/2,227,17.5,sky,question.w-16);
       if(naming){
         // Draw the editor at its original coordinates. The engine owns
         // the 15-byte limit, caret, selection and text input events.
         fillet(c,263,311,324,45,6,'#0a1b2d');
         jewel(c,279,334,4);jewel(c,569,334,4);
         const family=serif,s=editor?.s||'';
         c.font='720 20px '+family;
         const width=t=>c.measureText(t||'').width;
         const scale=Math.min(1,229/Math.max(1,width(s)));
         const x=308,from=width(editor?.from)*scale,to=width(editor?.to)*scale;
         if(from!==to)box(c,x+Math.min(from,to),319,Math.abs(from-to),29,1,'#236370');
         text(s,x,334,20,white,229,'left',family,720);
         const caret=x+scale*width(editor?.caret);
         hairline(c,caret,322,caret,345,gold,1);
         text(tr('Le nom de ton héros','Your hero’s name'),425,290,12,sky,290,'center',font,650)
       }
       let splitEnd=-1;
       for(const row of naming?[]:menu){
         const {x,y,w,s,f}=row,cx=x+w/2;
         if(y===splitEnd)continue;
         const next=row.split&&menu.find(t=>t.y===y+row.h&&(t.f&0x8000000));
         const h=next?row.h+next.h:row.h,cy=y+h/2;
         if(next)splitEnd=next.y;
         const hot=Math.abs(focus.y-cy)<h*.57;
         const muted=!!(f&0x8000300);
         if(hot){
           const fill=fade(c,0,y,0,h,['#ffeaac','#fac46a','#eaa457']);
           fillet(c,x-10,y+1,w+20,h-2,4,fill);
           for(const side of [-1,1])jewel(c,cx+side*(w/2-4),cy,3);
         }else if(!(y%52))box(c,x-10,y+1,w+20,h-2,4,'#23405277');
         if(next){
           text(row.name,x+17,y+14,14.1,hot?'#462922':white,w-37,'left',serif,740);
           text(next.s,x+17,y+36,11.7,hot?'#573520':sky,w-37,'left',font,670);
           continue
         }
         if(row.name&&!row.split){
           const val=languageRow?tr('Français','English'):row.value||'—';
           c.font='700 14.2px '+font;
           const valW=Math.min(w*.47,Math.max(69,c.measureText(val).width+21));
           const right=x+w-16;
           text(row.name,x+16,cy+.2,14.5,hot?'#422823':white,w-valW-40,'left',serif,700);
           box(c,right-valW,cy-9.15,valW,18.3,5,hot?'#784e2c':'#2a495d');
           text(val,right-valW/2,cy+.2,12.4,hot?'#fff0c5':'#b6ece5',valW-11,'center',font,720);
           continue
         }
         const display=languageRow?/^français$/i.test(s)?tr('Français','French'):/^english$/i.test(s)?tr('Anglais','English'):s:s;
         text(display,cx,cy+.2,h>28?17:14.9,hot?'#422823':muted?'#92aab7':white,w-23,'center',serif)
       }
       if(hero||diff){
         for(const {x,y,w,h,s,f}of entries.filter(l=>l.y>=427&&l.x>=239)){
           const muted=!!(f&0x8000000);
           const yes=/^(OK|valider|confirmer|yes|oui)$/i.test(s);
           const opt=/^(delete|effacer|supprimer)$/i.test(s)?tr('Effacer','Delete'):
             /^(annuler|cancel)$/i.test(s)?tr('Annuler','Cancel'):s;
           fillet(c,x+5,y+2,w-10-(x+w>620?12:0),h-4,6,yes?'#29585b':'#1e3448');
           text(opt,x+w/2-(x+w>620?6:0),y+h/2,15.7,muted?'#8798a4':yes?'#ffdfa0':'#c5e2e3',w-21)
         }
       }else{
         const note=entries.find(t=>t.x===24&&t.y>204&&t.h>26);
         if(note){
           hairline(c,60,note.y-8,580,note.y-8,'#c998617a',.5);
           wrap(languageRow&&menu.some(row=>row.name)?tr('Valide la langue pour passer à l’anglais.','Select the language to switch to French.'):note.s,320,note.y,537,Math.min(58,464-note.y),11.2,sky)
         }
       }
     });
   }
   ctx.drawImage(frontImage,0,0,640,480);
   // The game computes the draggable thumb from the full list, not the visible rows.
   if(hero&&!naming&&menu.length>=6&&menu[0].x===285)ctx.clearRect(585,244,25,178);
   if(kind==='settings'&&menu.length>=7&&menu.at(-1).y>=386)ctx.clearRect(595,204,25,208);
   cursor(pointer);return true
 }
 // Draw the merchant's actual rows at their interaction baselines. Small and
 // full-width stores use the same model, including prices and the scroll thumb.
 let shopKey='',shopCard;
 function handbook(o){
   const tall=o.lines[0].h===18;
   copyPage('guide',o,[o.thumb,tall],591,303,c=>{
     const {pages,fraction}=EmberGuide(english,o.thumb,tall);
     c.fillStyle='#111d2d';c.fillRect(0,0,591,303);
     titlePanel(c,1,1,589,301,7);
     c.save();c.beginPath();c.roundRect(10,10,188,283,3);c.clip();
     c.drawImage(images.handbook,10,10,188,283);
     c.fillStyle=fade(c,0,150,0,143,['#07142200','#0a17255e','#0a1d2dec','#091523']);
     c.fillRect(10,150,188,143);c.restore();
     box(c,10,10,188,283,3,null,'#cfab70',.72);
     lettering(c,tr('Guide de Valbois','Valbois Guide'),104,226,19,'#ffdf94','center',730,serif,165);
     box(c,75,245,58,17,3,'#113543','#c59f64',.67);
     lettering(c,tr('Maj + M','Shift + M'),104,253.8,10.4,'#ffe7ab','center',780);
     lettering(c,tr('Changer de monde','Switch worlds'),104,274,11.4,'#f3eedc','center',640);
     const x=216,step=20.25,top=20,height=step*12,Y=top+step/2-Math.round((pages.length-12)*fraction)*step;
     c.save();c.beginPath();c.rect(x-4,top,349,height);c.clip();
     for(const [i,[key,desc]] of pages.entries()){
       const y=Y+i*step;
       if(y<top-10||y>top+height+10)continue;
       if(!key){
         c.fillStyle=fade(c,x-5,y-10,341,0,['#1b5261','#184357','#12303d00']);
         c.fillRect(x-4,y-9,349,18);
         jewel(c,x+6,y,2.7);
         lettering(c,desc,x+16,y+.5,14,'#ffdc94','left',725,serif,314);
       }else{
         const width=Math.max(27,Math.min(84,12+key.length*5.45));
         box(c,x+41-width/2,y-7.5,width,15,2.6,'#0c1b2b','#967951',.64);
         lettering(c,key,x+41,y+.3,10.25,'#ffe2a3','center',760,font,width-6);
         lettering(c,desc,x+97,y+.25,11.7,'#eff4ef','left',620,font,244)
       }
     }
     c.restore();
     box(c,569,top+2,4,height-4,2,'#0a1a28','#856947',.6);
     const size=height*12/pages.length;
     box(c,568,top+2+fraction*(height-4-size),6,size,2,fade(c,568,0,6,0,['#51a6ae','#96e4e1','#1c6a7b']),'#facf86',.55);
     hairline(c,x-3,269,574,269,'#956d48',.64);
     lettering(c,tr('Flèches pour défiler','Arrow keys to scroll'),x,280,10,'#b4cccc','left',660);
     lettering(c,tr('Échap pour fermer','Esc to close'),573,280,10,'#efce95','right',660)
   })
 }
 function store(o){
   if(!o||!o.lines.length)return;
   const {x,y,w,h,lines,dividers,thumb}=o;
   const key=JSON.stringify([w,lines,dividers,thumb]);
   if(shopKey!==key){
     shopKey=key;
     shopCard=cache(w,h,c=>{
       const small=w<320,mid=w*.5;
       c.fillStyle='#21191c';c.fillRect(0,0,w,h);
       titlePanel(c,.8,.8,w-1.6,h-1.6,5);
       c.save();c.beginPath();c.rect(7,7,w-14,h-14);c.clip();
       const upper=dividers[0]??(small?70:41);
       c.fillStyle=fade(c,0,7,w,upper,['#0e2939','#185261','#113144']);
       c.fillRect(7,7,w-14,upper-7);
       shine(c,mid,upper+20,160,'#3d7b8040');
       const person=small&&Object.keys(people).find(name=>lines.some(l=>l.s.includes(name)));
       const portrait=person&&upper>55&&lines.filter(l=>l.y<upper).length<=2;
       if(portrait){
         const d=Math.min(48,upper-18),y=upper*.5+3;
         shine(c,35,y,d*.84,'#edbc62aa');
         c.beginPath();c.arc(36,y,d*.51,0,Math.PI*2);c.fillStyle='#132436';c.fill();c.strokeStyle='#d7ad6d';c.lineWidth=.8;c.stroke();
         draw(c,'locals',people[person],36,y,d*.84,d*.93,true)
       }
       for(const ly of dividers){
         const col=fade(c,9,0,w-18,0,['#ae8a4900','#daac6b','#ffdb86','#daac6b','#ae8a4900']);
         hairline(c,8,ly,w-8,ly,col,.84);jewel(c,mid,ly,2.5);
       }
       const right=thumb==null?w-15:w-23;
       for(const row of lines){
         const {x,y,s,f,price,sel,pick,id,indent}=row;
         const center=f&(1<<23),end=f&(1<<24),title=y<upper-2,top=title&&portrait;
         const py=y+6.4;
         const compact=lines.some(l=>l.y!==y&&Math.abs(l.y-y)<18);
         const list=!small&&(!center||indent);
         const line=compact?11.7:18.6;
         const left=Math.max(12,x+(indent&&x<59?36:0)),far=price?right-Math.max(50,String(price).length*7.1+9):right;
         if(sel&&!end){
           const x1=list?13:14,x2=list?right+1:w-14;
           box(c,x1,py-line*.5,x2-x1,list&&indent&&id>=0?35:line,compact?1:4,
             fade(c,x1,0,x2-x1,0,['#173644','#1c6570','#155464','#153847']),'#deb771',.59);
           if(!list){jewel(c,x1+9,py,2.8);jewel(c,x2-9,py,2.8)}
         }
         if(id>=0&&!end&&indent){
           const pic=icon(id),xx=left-22;
           box(c,xx-14,py-5,28,32,2,'#101b2a','#886e51',.66);
           draw(c,pic<16?'gear':'loot',pic%16,xx,py+11,26,29,true)
         }
         const col=sel?'#fff2bb':end?'#ffda85':f&0x40000?'#ffc08c':f&0x80000?'#88e2ef':title||f&0x26000?'#f7d794':'#fff4df';
         const fs=title&&!end&&!compact?(small?15.2:13.5):compact?10.35:pick?12.2:11.55;
         const family=title&&!end&&!compact?serif:font;
         const align=end?'right':center?'center':'left';
         const target=end?Math.min(right,x+row.w):center?mid+(top?23:0):left;
         const max=end?Math.min(row.w*.55,w*.39):center?w-(top?88:sel?60:32):Math.max(32,far-left);
         const chunks=s.split(/\r?\n/);
         for(let n=0;n<chunks.length;n++)lettering(c,chunks[n],target,py+n*12,fs,col,align,sel||pick||title?730:600,family,max);
       }
       c.restore();
       if(thumb!=null){
         const sx=w-8;
         box(c,sx-5,56,10,204,3,'#0e1928','#997447',.54);
         for(const [cy,d]of [[62,-1],[254,1]]){
           c.beginPath();c.moveTo(sx-3,cy-d*1.6);c.lineTo(sx,cy+d*2);c.lineTo(sx+3,cy-d*1.6);c.strokeStyle='#edc775';c.lineWidth=1;c.stroke()
         }
         jewel(c,sx,thumb-5.5,3.8)
       }
     })
   }
   ctx.drawImage(shopCard,x,y,w,h)
 }
 // Match the engine's selected recovery action, including controller prompts.
 function recovery(w,h,at,hint,english){
   const x=at?.x??w/2,y=(at?.y??h/2)-11,c=ctx;
   c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
   const night=c.createRadialGradient(x,y,10,x,y,Math.max(w,h)*.6);
   night.addColorStop(0,'#44251a00');night.addColorStop(.21,'#2f203741');
   night.addColorStop(.59,'#101e37a3');night.addColorStop(1,'#080b1bee');
   c.fillStyle=night;c.fillRect(0,0,w,h);
   c.save();c.globalCompositeOperation='screen';shine(c,x,y,73,'#ffb04b46');c.restore();
   const W=Math.min(w-20,288),X=(w-W)*.5,H=73,Y=y>h-H-46?Math.max(8,y-H-40):Math.min(h-H-11,Math.max(y+33,h*.638));
   titlePanel(c,X,Y,W,H,8);
   const save=/sauvegarde|last save/i.test(hint),town=/village|in town/i.test(hint);
   let action=english?(town?'Return to town':save?'Load last save':'Return to the main menu'):
     (town?'Retourner au village':save?'Reprendre la sauvegarde':'Revenir au menu principal');
   const match=hint.match(/^(?:Appuie sur |Press )(.+?)(?: pour | to )/i);
   const key=match?match[1]:english?'Esc':'Échap';
   lettering(c,english?'Out of strength':'À bout de forces',w/2,Y+23,18,'#ffdfa0','center',700,serif,W-26);
   c.font='700 11px '+font;
   const k=Math.min(90,c.measureText(key).width+14);
   const t=Math.min(W-k-40,c.measureText(action).width);
   const start=(w-k-8-t)*.5;
   box(c,start,Y+39,k,19,3,'#0e1826','#bd9f67',.8);
   lettering(c,key,start+k/2,Y+49,10.8,'#ffdc96','center',760,font,k-6);
   lettering(c,action,start+k+8,Y+49,11,'#e8f6f1','left',700,font,t);
   c.restore()
 }
 function cursor(p,carried){
   if(carried){item(ctx,carried,true);return}
   if(!p)return;
   ctx.save();ctx.translate(p.x,p.y);
   ctx.shadowColor='#191527b3';ctx.shadowBlur=1.5*scale;ctx.shadowOffsetY=scale;
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(13,10.2);ctx.lineTo(8.2,10.3);ctx.lineTo(11.6,16.1);ctx.lineTo(8.1,17.8);ctx.lineTo(5,11.4);ctx.lineTo(1,15.2);ctx.closePath();
   ctx.fillStyle=fade(ctx,0,0,8,16,['#fffdeb','#ffe299','#cc762b']);ctx.fill();
   ctx.strokeStyle='#391a21';ctx.lineWidth=1;ctx.stroke();jewel(ctx,5,8,1.65);
   ctx.restore()
 }
 return {vault,money,book,journal,info,spells,handbook,recovery,store,front,title,statistics,hud,inventory,item,menu,speech,cursor,equipment,icon}
}
