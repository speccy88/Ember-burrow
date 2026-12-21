'use strict';
// The 8-bit system palette changes during a level load. This plate has
// a separate true-colour surface and is held until the first playable frame.
function EmberChapters(images,create){
 let english=globalThis.EmberLocale?.english===true;
 const titles=()=>english?['Valbois','The Mine Tunnels','The Aqueducts','The Geodes','The Great Crucible']:['Valbois','Les galeries de la mine','Les aqueducs','Les géodes','Le grand creuset'];
 const keys=['chapterTown','chapterMine','chapterWater','chapterCrystal','chapterForge'];
 let canvas,ctx,shown=false,target=null;
 function prepare(mode,level){
   const group=level>0?Math.min(4,1+((level-1)>>2)):0;
   const ch=mode===7?0:mode===2&&group===0?1:group;
   const title=mode===8||mode===9?'Emberburrow':mode===4?(english?'Glimmer Passage':'Le passage des lueurs'):titles()[ch];
   return {mode,level,ch,title,image:images[keys[ch]],amount:0,done:false}
 }
 function background(c,plate){
   c.fillStyle='#0b101a';c.fillRect(0,0,640,480);
   const image=plate.image;
   const size=Math.max(640/image.width,480/image.height),w=size*image.width,h=size*image.height;
   c.drawImage(image,(640-w)*.5,(480-h)*.5,w,h);
   const shadow=c.createLinearGradient(0,320,0,480);
   shadow.addColorStop(0,'rgba(6,12,21,0)');shadow.addColorStop(.81,'rgba(5,11,18,.83)');shadow.addColorStop(1,'rgba(6,12,23,.99)');
   c.fillStyle=shadow;c.fillRect(0,320,640,160);
   c.shadowColor='#090711';c.shadowBlur=9;c.textAlign='center';
   c.font='bold 26px Alegreya, Georgia,serif';c.fillStyle='#ffe7ad';c.fillText(plate.title,320,412,500);c.shadowBlur=0;
   c.lineWidth=.7;c.strokeStyle='#92663d';c.beginPath();c.roundRect(101,433,438,7,3);c.stroke();
   for(const x of [92,548]){
     c.save();c.translate(x,436.5);c.rotate(Math.PI/4);
     c.fillStyle='#ebb668';c.fillRect(-3,-3,6,6);
     c.fillStyle='#2e9ea6';c.fillRect(-1.8,-1.8,3.6,3.6);c.restore()
   }
 }
 function bar(c,value){
   const ratio=Math.max(0,Math.min(1,value/534));
   c.fillStyle='#161627';c.fillRect(102,434,436,5);
   const g=c.createLinearGradient(102,436,538,436);
   g.addColorStop(0,'#ce823d');g.addColorStop(.74,'#ffd97c');g.addColorStop(1,'#fff9c5');
   c.fillStyle=g;c.fillRect(102,434,436*ratio,5);
   c.fillStyle='#fff4ba';c.fillRect(102+Math.max(0,436*ratio-1),434,1,5)
 }
 function update(mode,value,level,light){
   if(mode>=0)target=prepare(mode,level);
   if(!target)return;
   target.amount=value;target.done=mode===-2;
   if(!light)return;
   if(!canvas){
     canvas=create(1536,1152);canvas.id='chapter';canvas.setAttribute('role','progressbar');
     canvas.setAttribute('aria-valuemin','0');canvas.setAttribute('aria-valuemax','534');
     document.body.appendChild(canvas);
     ctx=canvas.getContext('2d',{alpha:false});ctx.scale(2.4,2.4)
   }
   if(mode>=0||!shown){
     background(ctx,target);
     canvas.setAttribute('aria-label',(english?'Loading · ':'Chargement · ')+target.title);
     canvas.hidden=false;shown=true
   }
   bar(ctx,value);canvas.setAttribute('aria-valuenow',String(value));
 }
 function language(en){
   if(english===en)return;
   english=en;
   // Keep a single progress surface and its current visibility. Updating a
   // language must not disconnect later world changes from that surface.
   if(!target)return;
   const {mode,level,done,amount}=target;
   const visible=shown;
   target=prepare(mode,level);shown=false;
   update(done?-2:-1,amount,level,visible)
 }
 function world(light){
   if(!light){if(shown)canvas.hidden=true;shown=false}
   else if(target)update(target.done?-2:-1,target.amount,target.level,true)
 }
 function close(){
   if(shown)canvas.hidden=true;shown=false;target=null
 }
 return {update,world,language,close,background,bar,prepare,get active(){return !!target},get done(){return target?.done}}
}