'use strict';
// Family index in the art book. Several colour variants intentionally share
// a body plan. Spear, blade, bow, axe and shield bearers keep separate poses.
const EmberFamily=[
  0,0,0,0, 1,1,1,1, 2,2,2,2, 3,3,3,3, 4,4,4,4, 5,5,5,5, 6,6,6,6,
  7,7,7,7,7, 31, 8,8,8,8, 9,9,9,9, 10,10,10,10, 11,11,11,11,
  12,13, 14,14,14,14, 15,15,15,15, 16,16,16,16, 17,17,17,17,
  2,18,18,18, 19,19,19,19, 18,18,18,18, 20, 21,21,21,21, 22,22,22,22,
  23,23,23,23, 24,24,24,24, 25,25,25,25, 26,26,26,26, 27,27,27,27, 28,29,30
];
const EmberTownsfolk=[1,2,8,4,0,5,3,7,6,11,10,9,10];
// Return geometry only. A native CLX is a run stream starting at the lower
// left. Transparent packets often cross a row. The nominal 128/160-pixel
// width includes large empty margins, especially on small monsters.
function emberFootprint(heap,start){
 if(start<=0||start+6>=heap.length||heap[start]!==6||heap[start+1]!==0)return;
 const w=heap[start+2]+256*heap[start+3],h=heap[start+4]+256*heap[start+5];
 if(w<1||w>512||h<1||h>512)return;
 let p=start+6,k=0,L=w,R=-1,B=h,T=-1;
 while(k<w*h&&p<heap.length){
   const v=heap[p++];
   if(!v)return;
   if(v<128){k+=v;continue}
   const len=v<191?191-v:256-v;
   if(k+len>w*h)return;
   if(v<191){
     if(heap[p++]!==0){
       const x=k%w,y=k/w|0;
       L=Math.min(L,x);R=Math.max(R,x+len-1);B=Math.min(B,y);T=Math.max(T,y)
     }
     k+=len;
   }else{
     for(let j=0;j<len;j++,k++){
       if(!heap[p++])continue;
       const x=k%w,y=k/w|0;
       L=Math.min(L,x);R=Math.max(R,x);B=Math.min(B,y);T=Math.max(T,y)
     }
   }
 }
 if(k!==w*h||T-B<3||R-L<2)return;
 return {w:R-L+1,h:T-B+1,base:B,box:w,offset:(L+R+1-w)/2};
}
// In the middle of stance the paw passes under the hip. Its velocity
// relative to the body cancels the camera displacement exactly. Keep
// that velocity at take-off and landing, including across phase zero.
function emberPaw(t,distance){
 const half=Math.min(.204,9.6/distance);
 const p=t-.25-Math.floor(t+.25);
 if(Math.abs(p)<=half)return {lead:-p*distance,raise:0,toe:0};
 const a=p<0?p+1:p,q=(a-half)/(1-2*half);
 const u=q*q*(3-2*q),lift=Math.sin(Math.PI*q);
 return {lead:distance*(u-a),raise:lift*lift*(5.25+1.3*Math.cos(Math.PI*q)),toe:.34*Math.sin(Math.PI*2*q)*lift}
}
function EmberActors(art){
 const {draw,images,frame}=art;
 const TAU=2*Math.PI,sin=Math.sin,cos=Math.cos;
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const low=new Set([4,11,15,17,23]),wings=new Set([9,21,22,26]);
 const boxes=new Map(),sizes=new Map();
 function reset(){boxes.clear();sizes.clear()}
 // Sample a few poses in the current native direction. Use one median for
 // that cycle so weapons and wings don't make the whole body pump in scale.
 function measure(heap,words,start,anim,key,mode){
   const list=words[anim>>2],count=words[list>>2];
   if(boxes.size>750)boxes.clear();
   if(!boxes.has(list)){
     let samples=[];
     if(list>0&&count>=1&&count<=48&&list+count*4+8<heap.length){
       for(let n=0;n<count;n+=Math.ceil(count/6)){
         const p=list+words[(list>>2)+n+1];
         const ink=emberFootprint(heap,p);
         if(ink)samples.push(ink)
       }
     }
     if(!samples.length){
       const ink=emberFootprint(heap,start);if(!ink)return null;
       samples=[ink]
     }
     const box={};
     for(const k of ['w','h','base','box','offset']){
       samples.sort((a,b)=>a[k]-b[k]);
       box[k]=samples[samples.length>>1][k]
     }
     boxes.set(list,box);
   }
   const box=boxes.get(list);
   if(mode===0||!sizes.has(key)&&mode<=3)sizes.set(key,box);
   return sizes.get(key)||box
 }
 function shadow(c,x,y,w,h,density=.45){
   c.save();c.translate(x,y);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,'rgba(10,4,19,'+density+')');g.addColorStop(.55,'rgba(15,9,22,'+density*.75+')');g.addColorStop(1,'#120c1800');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function stroke(c,pts,width,col){
   c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(...pts[0]);
   for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
   c.lineWidth=width;c.strokeStyle=col;c.stroke()
 }
 function orb(c,x,y,w,h,colors,angle=0){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
   const g=c.createRadialGradient(-.32,-.46,.06,0,0,1);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
   c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,TAU);c.fill();c.restore()
 }
 const leather=['#ebb76e','#a45224','#572820','#241528'],gold=['#fff6b4','#efac3e','#97511c','#43201f'],fur=['#fff4bb','#fca44c','#c46124','#4c2121'];
 // Project world-space steps onto the same 2:1 diamond as the walking
 // offset. The supporting paw travels backwards at the speed of the ground.
 // Each tile contains a full left/right stride. Only the free foot lifts.
 function hero(c,a){
   const {dir,mode,phase,progress,weapon,time,x,y,height}=a;
   const walking=mode>=1&&mode<=3,hit=mode===7,blocking=mode===6,attack=mode===4,spell=mode===9,bow=mode===5;
   const face=Math.min(dir,8-dir),angle=face*TAU/8,fx=sin(angle),fy=cos(angle);
   const side=dir>0&&dir<4?-1:1;
   const size=height/55,stride=(dir%2?Math.SQRT2*32:64)/size;
   const cycle=phase*TAU,shift=walking?sin(cycle*2-Math.PI/2):0;
   const swing=attack?Math.pow(sin(Math.PI*progress),2):0;
   const bob=walking?-.24+shift*1.17:sin(time*2.85)*.48;
   const recoil=hit?sin(Math.PI*progress):0;
   const breath=bob+2.6*recoil+(blocking?1.5:0);
   const lean=(walking?2.2:0)+swing*4.5-recoil*4.5;
   c.save();c.translate(x,y);
   c.scale(size*side,size);
   shadow(c,0,-2.6,17+fx*3,5.3);
   if(mode===8){
     // The separate resting pose has its own low contact patch. No rotation
     // of an upright body through the floor at the end of the animation.
     const settle=clamp((progress-.29)*3.65,0,1);
     if(settle){
       c.save();c.globalAlpha=settle;
       shadow(c,0,-3,23,6,.69);
       draw(c,'repose',0,0,-11-(1-settle)*4,47,29,true);
       c.restore();
       if(settle>=1){c.restore();return}
     }
     c.translate(-2*progress,progress*4);c.rotate(-progress*.57);
     c.globalAlpha=1-settle
   }
   // Local coordinates in a forward/right basis. Feet, shoulders, elbows
   // and grips have independent positions and depth ordering.
   function project(lateral,forward,z){
     return [fy*lateral+fx*forward,(fy*forward-fx*lateral)*.5-z]
   }
   const legs=[-1,1].map(sign=>{
     const leg=walking?emberPaw(phase+(sign>0?.5:0),stride):{lead:sign*1.5,raise:0,toe:0};
     const ankle=3.15+leg.raise,hipZ=15.6-breath,hipX=.55*lean;
     const foot=project(sign*(walking?4.35:5.05),leg.lead,ankle);
     const hip=project(sign*3.9,hipX,hipZ);
     // Solve in the vertical plane through this hip before projecting.
     // Flex the knee forward as the heel comes up, keeping the boot
     // clear of the ground and avoiding a telescoping shin.
     const dx=leg.lead-hipX,dz=hipZ-ankle,length=Math.max(1,Math.hypot(dx,dz));
     const bend=Math.min(6,Math.sqrt(Math.max(1,8.1**2-length**2/4)))/length;
     const knee=walking?project(sign*4.4,hipX+dx*.5+dz*bend,hipZ-dz*.5+dx*bend):
       project(sign*4.4,leg.lead*.41+1.35,9-breath*.43);
     return {sign,leg,foot,knee,hip}
   }).sort((a,b)=>a.foot[1]+a.leg.raise-b.foot[1]-b.leg.raise);
   function boot({leg,foot,knee,hip}){
     stroke(c,[hip,knee,foot],6.9,'#251624');stroke(c,[hip,knee],5.8,'#624336');
     stroke(c,[knee,foot],5.75,'#85482b');stroke(c,[knee,foot],3.6,'#c2743a');
     const [X,Y]=foot;
     orb(c,knee[0],knee[1],4.12,2.25,gold,leg.toe);
     orb(c,X+1.5*fx,Y+.85+fy*.6,4.25+fx,2.95,['#70402f','#281727'],leg.toe);
     orb(c,X+1.5*fx,Y-.12+fy*.6,4.02+fx,2.91,leather,leg.toe);
     stroke(c,[[X-1.8,Y-1.35],[X+1.2,Y-1.6]],.69,'#ffca75')
   }
   function tail(){
     const sway=walking?sin(cycle-.6):sin(time*2.8),base=project(0,-4,14-breath);
     const tipX=-13-9*fx-Math.abs(fy)*sway*2,tipY=-17+fy*4-breath+sway*(walking?3.5:1.7);
     const pts=[base];for(let i=1;i<=13;i++){
       const f=i/13,g=1-f;
       pts.push([g*g*base[0]+2*f*g*(tipX+6)+f*f*tipX,g*g*base[1]+2*f*g*(tipY+14)+f*f*tipY])
     }
     stroke(c,pts,5.45,'#51252a');
     const baseColor=['#9e4827','#e48a34','#fb9328','#e58a2b','#bd5723','#bd5723','#fbac34','#ffb643','#b95522','#bc5725','#ffd173','#ffe8a3','#ffedb9'];
     for(let i=0;i<13;i++){
       stroke(c,[pts[i],pts[i+1]],4.25,baseColor[i]);
       const path=[pts[i],pts[i+1]].map(([x,y])=>[x-.45,y-1.06]);
       stroke(c,path,.91,i<9?'#fff0b368':'#ffffd99c')
     }
     stroke(c,pts.slice(-3),2.5,'#ffe6a7')
   }
   if(face<=2)tail();
   if(walking)for(const {leg,foot} of legs){
     shadow(c,foot[0]+fx,foot[1]+leg.raise+3,6.4,2.58,.39-.048*leg.raise)
   }
   legs.forEach(boot);
   function arm(s){
     const hand=s*side;
     const along=walking?cos(cycle+(hand>0?0:Math.PI)-.16)*5.6:1.25;
     let reach=along+2.45,lift=0,tilt=0;
     if(s>0&&attack){reach+=swing*10;lift=sin(progress*Math.PI*1.25)*6;tilt=-1.4*sin(progress*TAU)}
     if(s<0&&blocking){reach+=7;lift=4}
     if(bow){reach=s<0?14:2+5*cos(progress*Math.PI);lift=6}
     if(spell){reach+=7;lift=5+8*sin(progress*Math.PI)}
     const shoulder=project(hand*7,lean,27-breath);
     const elbow=project(hand*9.7,lean+reach*.33-1.25,22-breath+lift*.45);
     const wrist=project(hand*(bow?4:10),lean+reach,18-breath+lift);
     stroke(c,[shoulder,elbow,wrist],5.8,'#301729');
     stroke(c,[shoulder,elbow,wrist],4.55,'#d67e36');
     orb(c,...shoulder,4,3.45,gold,.1);
     orb(c,...elbow,3.2,3.55,leather,.18);
     const [wx,wy]=wrist;
     orb(c,wx,wy,3.3,3.12,fur);
     if(s<0&&[1,3,7].includes(weapon)){
       draw(c,'gear',blocking?5:4,wx,wy-.9,12+Math.abs(fy)*2.4,15);
     }
     if(s>0&&weapon>=2){
       c.save();c.translate(wx,wy);
       const weaponAngle=tilt+(walking?-.13*cos(cycle):0);
       if(weapon===4){
         c.rotate(-.64+weaponAngle);draw(c,'loot',14,2,-2,11,29)
       }else if(weapon===8){
         c.rotate(-.34+weaponAngle);draw(c,'loot',13,2.9,-6,17,34)
       }else{
         const blade=weapon===5?13:weapon===6||weapon===7?14:12;
         c.rotate(.13+weaponAngle+(face>2?-.38:0));
         draw(c,'gear',blade,6,-6,18,18);
         orb(c,0,0,2.6,2.3,fur);
       }
       c.restore()
     }
     if(spell&&s>0)orb(c,wx,wy-7,3.5,3.5,['#ffffff','#7ef5ff','#00aff700'])
   }
   const first=face===0||face===4?1:side;
   arm(first);
   const chest=project(0,lean*.82,22.5-breath);
   draw(c,'torso',face,chest[0],chest[1],face===2?17:22,21);
   if(face>2)tail();
   arm(-first);
   const center=project(0,lean,41-breath*.9);
   c.save();c.translate(center[0],center[1]);c.rotate(walking?.037*sin(cycle):-.02*recoil);
   const r=frame('hero',face);draw(c,'hero',face,0,0,r[2]/r[3]*27,27);c.restore();
   c.restore()
 }
 function animation(heap,anim){
   const length=heap[anim+6],current=heap[anim+7],sub=heap[anim+5]/Math.max(1,heap[anim+4]);
   return current>=128||!length?0:clamp((current+sub)/Math.max(1,length-1),0,1)
 }
 function planHero(heap,words,actor,phase,pos,start,time){
   const dir=heap[actor+16185],mode=heap[actor+15856],anim=actor+15980;
   const skin=heap[actor+16188],weapon=skin&15;
   const box=measure(heap,words,start,anim,'P'+skin,mode);
   const half=(heap[start+2]+heap[start+3]*256)/2;
   return {type:'hero',mode,dir:dir&7,phase:phase/128,weapon,armor:skin>>4,heroClass:heap[actor+16186],
     x:words[pos>>2]+half,y:words[(pos>>2)+1]-clamp(box?.base??2,0,6),
     height:clamp(box?.h||53,48,57),width:68,progress:animation(heap,anim),time}
 }
 function planActor(heap,words,actor,start,left,bottom,light,step,npc,time){
   const i=npc?heap[actor+47]:new DataView(heap.buffer).getUint16(695708+112*heap[actor+68],true);
   const f=npc?EmberTownsfolk[i]:EmberFamily[i];
   if(f==null)return;
   const dir=npc?0:heap[actor+71]&7,mode=npc?0:heap[actor+69],anim=actor+4;
   const key=(npc?'N':'M')+i+'-'+dir;
   const measured=measure(heap,words,start,anim,key,mode);
   const nativeWidth=npc?new DataView(heap.buffer).getUint16(actor+38,true):heap[start+2]+256*heap[start+3];
   if(!nativeWidth||!measured)return;
   // Preserve actual height including headgear, and span including a bow
   // or wings. Constrain extreme changes when only an attack frame exists.
   const r=frame(npc?'locals':f<16?'monster':'monsterClean',npc?f:f%16);
   const natural=r[2]/r[3];
   const wide=wings.has(f)||low.has(f);
   const height=npc?clamp(measured.h,32,62):clamp(measured.h,12,112);
   const width=npc?height*natural:clamp(measured.w,height*natural*(wide?.69:.62),height*natural*(wide?1.57:1.33));
   const target=npc?(actor-words[996128>>2])/48:(actor-698304)/96;
   const focus=words[371376>>2]===target;
   const base=npc?clamp(measured.base,0,7):clamp(measured.base,0,34);
   const variant=npc?0:[3,7,8,11,12,13,20,28,29,30,31].includes(f)&&[3,7,8,11].indexOf(f)<0?0:i-EmberFamily.indexOf(f);
   return {type:npc?'npc':'monster',id:i,f,variant:variant&3,dir,mode,light:clamp(light,0,15),
     x:left+nativeWidth/2+clamp(measured.offset,-6,6),y:bottom-base,base,focus,
     width,height,time:time+target*.71,phase:step/128,unique:!npc&&heap[actor+77]!==255,
     progress:npc?0:animation(heap,anim),target}
 }
 function creature(c,a){
   const {x,y,time,phase,progress,dir,mode,width:w,height:h,focus,f,variant,light}=a;
   const npc=a.type==='npc',moving=mode>=1&&mode<=3,dying=mode===6,hit=mode===5;
   const attacking=[4,7,10,12,14].includes(mode);
   const flight=!npc&&wings.has(f),rear=dir>=3&&dir<=5;
   const stride=phase*TAU,flutter=sin(time*(f===9?18:8));
   const step=moving?Math.sin(stride):0;
   const forward=attacking?Math.pow(sin(progress*Math.PI),3):0;
   const action=!rear&&(forward>.39||mode===14||f===9&&flutter<-.06);
   const sheet=npc?'locals':f<16?(action?'strikeClean':rear?'rearA':'monster'):(action?'strikeB':rear?'rearB':'monsterClean');
   const id=npc?f:f%16;
   const heading=dir*TAU/8;
   const dx=-sin(heading),dy=cos(heading)*.5;
   const lunge=(forward*.143-(hit?.07*sin(progress*Math.PI):0))*h;
   const airborne=flight?sin(time*4.2)*1.7:0;
   const hop=moving?(low.has(f)?Math.abs(step)*2.6:Math.abs(step)*1.4):0;
   const breath=sin(time*2.3)*.42;
   let H=h,W=w;
   if(action&&f!==9){
     const target=frame(sheet,id),ratio=target[2]/target[3];
     H=clamp(Math.sqrt(w*h/ratio),h*.68,h*1.03);
     W=clamp(H*ratio,w*.94,w*1.48);
   }
   const fade=mode===8?progress:mode===9||dying?1-progress:1;
   c.save();c.translate(x,y);
   c.globalAlpha*=clamp(fade,0,1)*(1-Math.max(0,light-4)*.052);
   if(!npc&&a.unique)shadow(c,0,Math.min(a.base,15),w*.63,6,.67);
   shadow(c,0,flight?Math.min(14,a.base):-.65,w*(flight?.29:.44),Math.min(8,w*.16),.57);
   c.translate(dx*lunge,dy*lunge-hop-airborne+breath);
   c.scale(dir>=1&&dir<=3?-1:1,1);
   if(focus){
     c.shadowColor='#fff3a6';c.shadowBlur=4;
     for(const [X,Y] of [[-1,0],[1,0],[0,1],[0,-1]])draw(c,sheet,id,X,Y-H/2,W,H);
     c.shadowBlur=0
   }
   if(dying){c.translate(0,-2);c.rotate(-progress*1.37)}
   if(hit)c.rotate(-.16*sin(progress*Math.PI));
   if(moving&&!flight)c.rotate(step*(low.has(f)?.06:.033));
   if(attacking&&!action)c.rotate(-sin(progress*TAU)*.085);
   if('filter' in c){
     const lightness=(mode===5?1.25:1)-Math.min(12,light)*.035;
     if(mode===15)c.filter='grayscale(100%)';
     else if(!npc&&(variant||light||hit))c.filter='brightness('+lightness+') hue-rotate('+[0,22,-25,157][variant]+'deg)'
   }
   draw(c,sheet,id,0,-H/2,W,H);
   c.restore()
 }
 return {hero,pawCycle:emberPaw,creature,measure,reset,planHero,planActor}
}
