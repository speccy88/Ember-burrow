'use strict';
// Object::_otype from the pinned build, independent of sprite checksums.
// Doors, switches and used objects can share artwork in the indexed atlas.
// The active level remains the sole authority for state and interaction.
function EmberProps(art,create){
 const {draw:paint}=art,stamps=new Map(),changes=new Map();
 const doors=[1,2,42,43,74,75,105,106],chests=[5,6,7,68,69,70,97],kegs=[57,58,99,100,101,102];
 const choose=new Map();
 function add(ids,name,index,w,h,lit=0,dy=0){
   for(const id of ids)choose.set(id,{name,index,w,h,lit,dy})
 }
 add([0,44,45,46,47],'mineGear',3,26,49,1);
 add([3,26,91],'mineGear',6,33,38,1);
 add([8,9,10,65,87,104],'mineProps',8,13,22,1);
 add([11,12,13],'mineProps',9,35,48,0,-10);
 add([14,27,29,33,35,38,67,83,96],'mineProps',10,40,37);
 add([15,16,17,18,19,20,21,22],'props',6,28,40);
 add([23,24,59,60,73,79],'mineProps',7,37,46,2);
 add([25,41,52,61,64,71,72,86,88,95,103],'mineProps',4,35,42,1);
 add([30,34,36,37],'mineProps',11,48,41);
 add([31,39],'mineGear',2,54,41);
 add([32,40],'mineProps',5,56,48);
 add([49,53,54],'mineProps',15,24,15);
 add([51,66,76,81,82],'grove',1,75,54,2);
 add([55,62,63,98],'mineProps',2,53,66);
 add([56,90,92,93],'mineProps',3,49,51);
 add([77,78,89],'mineProps',6,31,48);
 add([80],'mineProps',12,36,37,2);
 add([84,85],'mineGear',10,58,27,2);
 add([94],'mineGear',11,38,26);
 function plan(heap,words,ptr,x,y,light,time){
   const i=heap[ptr],f=words[(ptr+32)>>2],count=words[(ptr+28)>>2],active=!!heap[ptr+42];
   const focus=words[980248>>2]===ptr,nativeWidth=heap[ptr+36]+256*heap[ptr+37];
   x+=nativeWidth/2;
   // Anchor each state at the ground, regardless of the open lid's height.
   let a=choose.get(i),flip=[13,41,45,47,54,60,63,98].includes(i),state=0,open=false;
   if(i===48||i===108){
     open=!active;
     state=!open?0:!heap[ptr+12]||f>=count?3:f/Math.max(1,count)<.55?1:2;
     a={name:'caches',index:state,w:77,h:[47,49,56,56][state]};
     // The second occupied tile is (x,y-1), shifted (+32,-16).
     x+=16;y-=2
   }else if(chests.includes(i)){
     const side=chests.indexOf(i)%3;
     const p=changes.get(ptr);
     if(!p||p.open!==!active||p.id!==i){
       if(changes.size>200)changes.clear();
       changes.set(ptr,{id:i,open:!active,at:p&&!p.open&&p.id===i?time:-1})
     }
     const dt=time-changes.get(ptr).at;
     open=!active;state=active?0:dt<.09?1:dt<.21?2:3;
     const w=[32,39,47][side];
     a={name:'caches',index:4+state,w,h:w*(state===0?.8:.9)};
     flip=f>=4
   }else if(kegs.includes(i)){
     const broken=heap[ptr+39]===255||!active;
     state=!broken?0:!heap[ptr+12]||f>=count?3:Math.min(3,1+Math.floor(f/Math.max(1,count)*3));
     a=i>=101&&!state?{name:'props',index:2,w:25,h:33}:{name:'caches',index:8+state,w:[30,30,32,37][state],h:[36,36,31,16][state]}
   }else if(doors.includes(i)){
     open=words[(ptr+64)>>2]!==0;
     flip=doors.indexOf(i)%2===1;
     a={name:'mineProps',index:open?1:0,w:45,h:open?64:61}
   }else if([4,28,50,107].includes(i)){
     a={name:'mineProps',index:active?13:14,w:32,h:27}
   }
   if(!a)return null;
   return {type:'prop',id:i,ptr,x,y:y+(a.dy||0),width:a.w,height:a.h,mode:f,dir:active?1:0,state,open,
     light:Math.max(0,Math.min(15,light)),focus,active,flip,lit:a.lit||0,name:a.name,index:a.index,time}
 }
 // A small cached light ramp preserves the outline and the depth of
 // empty containers in dark rooms. Never tint the rest of the scene.
 function stamp(a){
   const {name,index,width:w,height:h,focus}=a;
   const shade=focus?0:Math.min(7,Math.floor((a.light+(a.lit?-2:1))*.5));
   const key=[name,index,w,h,shade,focus].join('/');
   if(stamps.has(key))return stamps.get(key);
   if(stamps.size>145)stamps.clear();
   const canvas=create(Math.ceil((w+4)*3),Math.ceil((h+4)*3)),c=canvas.getContext('2d');
   c.scale(3,3);
   function layer(x,y){paint(c,name,index,2+w/2+x,2+h/2+y,w,h)}
   if(focus){
     for(let i=0;i<8;i++)layer(1.08*Math.sin(.7854*i),1.08*Math.cos(.7854*i));
     c.globalCompositeOperation='source-in';c.fillStyle='#fff79e';c.fillRect(0,0,w+4,h+4);c.globalCompositeOperation='source-over'
   }
   layer(0,0);
   if(!focus){
     c.globalCompositeOperation='source-atop';c.fillStyle='#0a0c22';
     c.globalAlpha=Math.min(.79,.075+Math.max(0,shade)*.096);c.fillRect(0,0,w+4,h+4)
   }
   stamps.set(key,canvas);return canvas
 }
 function draw(c,a){
   const {x,y,width:w,height:h,name,index,time,lit}=a;
   c.save();c.translate(x,y);
   if(a.flip)c.scale(-1,1);
   if(!(name==='mineProps'&&index===9)){
     c.save();c.translate(0,-w*.113);c.scale(1,.35);
     if(a.id===48||a.id===108)c.transform(1,-.7,0,.8,0,0);
     const g=c.createRadialGradient(0,0,0,0,0,w*.67);
     g.addColorStop(0,'#09040ae5');g.addColorStop(.64,'#11091191');g.addColorStop(1,'#14102800');
     c.fillStyle=g;c.fillRect(-w,-w,2*w,2*w);c.restore()
   }
   c.drawImage(stamp(a),-w*.5-2,-h-2,w+4,h+4);
   if(lit||name==='caches'&&index%4===2&&index<8){
     const u=lit===2,r=(u?18:27)+2*Math.sin(time*8+a.ptr)+Math.sin(17*time);
     c.save();c.translate(0,-h*(name==='caches'?.54:lit===1?.78:.68));
     const g=c.createRadialGradient(0,0,1,0,0,r);
     g.addColorStop(0,u?'#29adff88':'#ffe472ac');g.addColorStop(.4,u?'#109aff38':'#fd992b3b');g.addColorStop(1,'#00000000');
     c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
   }
   c.restore()
 }
 return {plan,draw,reset:()=>changes.clear()}
}
