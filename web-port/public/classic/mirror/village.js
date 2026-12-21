'use strict';
// Feather just the obstruction, never the character underneath it.
// In particular this doesn't uncover fog, undiscovered terrain or actors.
function EmberCutaway(create){
 let scratch,layer;
 return (c,hero,x,y,w,h,paint,strength=.81)=>{
   if(!hero||hero.x+40<x||hero.x-40>x+w||hero.y+7<y||hero.y-hero.height-8>y+h){
     paint(c);return
   }
   // One reusable, clipped scratch image for the visible part of a
   // foreground object. The caller supplies world coordinates.
   const M=c.getTransform(),s=Math.max(1,Math.min(3,Math.round(M.a)));
   const left=Math.floor(Math.max(x-1,-M.e/M.a)),top=Math.floor(Math.max(y-1,-M.f/M.d));
   const W=Math.ceil(Math.min(x+w+1,(c.canvas.width-M.e)/M.a)-left);
   const H=Math.ceil(Math.min(y+h+1,(c.canvas.height-M.f)/M.d)-top);
   if(W<1||H<1)return;
   if(!scratch||scratch.width<W*s||scratch.height<H*s){
     scratch=create(Math.max(120*s,scratch?.width||0,Math.ceil(W/32)*32*s),Math.max(116*s,scratch?.height||0,Math.ceil(H/32)*32*s));
     layer=scratch.getContext('2d')
   }
   layer.save();layer.clearRect(0,0,W*s,H*s);
   layer.scale(s,s);layer.translate(-left,-top);paint(layer);
   layer.globalCompositeOperation='destination-out';
   layer.translate(hero.x,hero.y-hero.height*.44);layer.scale(.85,1.09);
   const outer=Math.max(55,hero.height*1.19),g=layer.createRadialGradient(0,0,0,0,0,outer);
   g.addColorStop(0,'#000');g.addColorStop(.48,'#000');g.addColorStop(.76,'#0007');g.addColorStop(1,'#0000');
   layer.globalAlpha=strength;layer.fillStyle=g;
   layer.fillRect(-outer,-outer,outer*2,outer*2);layer.restore();
   c.drawImage(scratch,0,0,W*s,H*s,left,top,W,H)
 }
}
// True-colour isometric landscape. State comes from the engine on every
// draw. A site is expressed in world pixels, never relative to the player.
// Aggregate the actual occupied squares in the lot, including projecting
// wings. Width and front edge are measured along the isometric axes. A
// missing footprint is left clear (variants, other maps, or a partial load).
function EmberFooting(field,x0,y0,x1,y1){
 const {ids,active}=field;
 let left=Infinity,right=-Infinity,front=-Infinity,count=0;
 const rim=new Map();
 for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){
   const k=i*112+j,v=ids[k];
   if(active(k)||!(v===218&&[1,-1,112,-112].some(d=>ids[k+d]===218)||v>=365&&v<=956||v>=1144&&v<=1156||v>=1168&&v<1170))continue;
   const u=i-j,bottom=(i+j)*16;
   left=Math.min(left,u);right=Math.max(right,u);front=Math.max(front,bottom);
   rim.set(u,Math.max(rim.get(u)||0,bottom));count++
 }
 if(count<3)return null;
 return {x:(left+right)*16,y:front+16,w:(right-left+2)*32,count,rim}
}
// A façade has a different sill in each isometric column. Some trading
// counters sit in an open bay between two supports. A shopkeeper under
// that awning must stay both visible and at the engine's click position.
function EmberStreetDepth(a,buildings,left,top){
 const x=a.x-left,u=Math.round(x/32),foot=a.y-top-3;
 let z=foot;
 for(const o of buildings){
   const offset=x-o.x;
   if(foot>o.z||Math.abs(offset)>o.w/2+10)continue;
   const edge=o.rim.get(u)??Math.min(o.rim.get(u+1)??Infinity,o.rim.get(u-1)??Infinity);
   const porch=a.type==='npc'&&foot>=o.y-Math.min(140,o.h*.45);
   if(porch||foot>edge+4)z=Math.max(z,o.z+.15+foot*.00001)
 }
 return z
}
// Project the actor's ground contact into deck coordinates. The actor anchor
// is 9 px below the tile centre. The boot shadow is 3 px above the anchor.
function EmberDeckArch(u){return Math.max(0,3.5*(1-u*u/2025))}
function EmberBridgeStep(a,bridges,left,top){
 if(a.type!=='hero')return 0;
 for(const t of bridges){
   const dx=a.x-left-t.x,dy=a.y-top-9-t.y;
   if(Math.abs(dx)>66||Math.abs(dy)>36)continue;
   const u=dy+dx*.5,v=dy-dx*.5;
   if(Math.abs(v)<17)return EmberDeckArch(u)*Math.min(1,(17-Math.abs(v))*.2)
 }
 return 0
}
// Depth of the rail on this actor's line of sight, clipped to its end posts.
function EmberRailDepth(x,v){return 6+.5*(Math.max(-42,Math.min(42,x+v))+v)}
// Connected occupied cells define each run. Keep individual stone posts
// and corners once even when two diagonal faces share a junction.
function EmberWallRuns(field){
 const {masonryCell:solid,roll}=field,runs=[];
 for(let i=4;i<108;i++)for(let j=4;j<108;j++){
   const k=i*112+j;
   if(!solid(k))continue;
   const x=(i-j)*32,y=(i+j)*16,seed=roll(i,j);
   const a=solid(k-1),b=solid(k+1),c=solid(k-112),d=solid(k+112);
   if(!(a&&b&&!c&&!d||c&&d&&!a&&!b))runs.push({kind:'post',x,y,z:y+11,seed});
   for(const delta of [1,112]){
     if(solid(k-delta)||!solid(k+delta))continue;
     let n=1;
     while(n<106&&solid(k+delta*(n+1)))n++;
     runs.push({kind:'wall',x,y,n,side:delta===1?-1:1,seed})
   }
 }
 return runs
}
// Each upright slice sorts at its own ground contact. Bound the cached
// surface area linearly even along a wall that crosses the entire viewport.
function EmberWallSlices(r){
 const len=r.n*32,pieces=[];
 for(let u=0;u<len;u+=16){
   const lo=u===0?-6:u,hi=u+16===len?len+6:u+16;
   pieces.push({x:r.x+(r.side>0?lo:-hi),y:r.y+u/2-48,z:r.y+u/2+7,
     kind:'face',u,lo,hi,w:hi-lo,h:70})
 }
 return pieces
}
function EmberVillage(art,create){
 const veil=EmberCutaway(create);
 const {images,draw,frame}=art;
 const tau=2*Math.PI,clamp=n=>Math.max(0,Math.min(1,n));
 const chunks=new Map(),props=[],runs=[],shadows=new Map();
 const S=2,W=128,H=80;
 let field,texture,epoch=-1,mask,matte,alpha;
 function init(){
   const im=create(1024,1024),t=im.getContext('2d',{willReadFrequently:true});
   t.drawImage(images.meadow,0,0,1024,1024);
   texture=t.getImageData(0,0,1024,1024).data;
 }
 function shade(f,x,y){
   const u=x/64+y/32,v=y/32-x/64;
   const i=Math.floor(u),j=Math.floor(v);
   if(i<3||j<3||i>108||j>108)return -2;
   return field.sample(f,i*112+j,u-i,v-j)
 }
 // Minor wear in the ground follows the same map as the broad track.
 const track=new Float32Array(12544);
 function paths(){
   track.fill(0);
   for(let k=0;k<track.length;k++)if(field.active(k)&&!field.mask[k])
     track[k]=Math.max(0,Math.min(1,.82+field.road[k]))
 }
 function chunk(x0,y0){
   const key=x0*16384+y0;
   if(chunks.has(key))return chunks.get(key);
   if(!texture)init();
   const {roll,road,river}=field;
   const bg=create(W*S,H*S),c=bg.getContext('2d'),image=c.createImageData(W*S,H*S),pixels=image.data;
   const glints=[],stones=[],weeds=[];
   // Sample at 4 logical pixel intervals then interpolate. The distance
   // field is shared by all neighbouring chunks on both sides of a seam.
   const stride=4,size=(W/stride)+1,count=size*(H/stride+1);
   const bank=new Float32Array(count),trail=new Float32Array(count),path=new Float32Array(count),tint=new Float32Array(count),value=new Float32Array(count);
   for(let j=0;j<=H/stride;j++)for(let i=0;i<=W/stride;i++){
     const x=x0+i*stride,y=y0+j*stride,k=i+j*size;
     bank[k]=shade(river,x,y);
     trail[k]=shade(road,x,y);path[k]=shade(track,x,y);
     tint[k]=.74*Math.cos(x*.018+y*.014)+.55*Math.sin(x*.008-y*.037)+.29*Math.sin(x*.021-y*.020)+.21*Math.cos(y*.12-x*.039);
     value[k]=Math.sin(y*.047+x*.025)+.72*Math.cos(x*.035-y*.077)+.55*Math.sin(x*.073+y*.089)+.32*Math.cos(x*.14-y*.19)
   }
   function sample(arr,k,t,v){
     const a=arr[k]+t*(arr[k+1]-arr[k]),b=arr[k+size]+t*(arr[k+size+1]-arr[k+size]);
     return a+(b-a)*v
   }
   const wave=new Float32Array(W*S);
   for(let i=0;i<wave.length;i++)wave[i]=.031*Math.sin((x0+i/S)*.154)+.025*Math.sin((x0+i/S)*.047);
   for(let j=0,o=0;j<H*S;j++){
     const y=y0+j/S,b=j/(S*stride),by=Math.floor(b),v=b-by;
     const wavy=.021*Math.sin(y*.29)+.013*Math.cos(y*.67);
     const row=(Math.floor(y*3)&1023)*1024;
     for(let i=0;i<W*S;i++,o+=4){
       const x=x0+i/S,a=i/(S*stride),ax=Math.floor(a),u=a-ax,m=by*size+ax;
       const k=(row+(Math.floor(x*2)&1023))*4;
       const n=roll(x*S,y*S),sand=((n&31)-15),chop=roll(Math.floor(x*.47),Math.floor(y*.97));
       const f=sample(value,m,u,v),grain=texture[k+1]-111;
       const bend=wave[i]+wavy+.0016*grain;
       const d=sample(bank,m,u,v)+bend*.57;
       const l=sample(trail,m,u,v)+bend*1.3+.0017*sand;
       const sun=sample(tint,m,u,v),leaf=clamp(.27+.28*sun+.17*f+.003*grain);
       let r=texture[k]*.76+f*6+6+sun*12+leaf*17,g=texture[k+1]*.97+f*4+sun*13+leaf*9,z=texture[k+2]*.95+f*1.5+21+sun*3-leaf*6;
       if(d>0){
         const ripple=.44*Math.sin(.083*x+.65*y+f)+.55*Math.cos(.17*x-.78*y-f)+.31*Math.cos(.031*x+1.2*y);
         const shallow=clamp(1-d*.94);
         const foam=d<.056+grain*.001?34+grain:0;
         const shine=clamp(ripple-.62)*(.54+.5*shallow);
         const q=7*ripple+f*3+(chop%9)*.5+grain*.22;
         r=14+shallow*30+shine*60+foam+q*.66;
         g=69+shallow*84+shine*56+foam+q;
         z=87+shallow*60+shine*45+foam+q;
         if(d>.065&&(n%394===0&&ripple>.38||d<.19&&n%218===1))glints.push([x,y,(n>>>12)%93]);
         if(d<.16&&n%431===32)stones.push([x,y,1+n%6,(n>>>9)%4,true])
       }else if(d>-.27){
         const q=grain*.8+f*5+sand*.62+chop%19;
         const lip=d<-.135?16:0;
         const k=clamp(1-(-d-.13)*7.4);
         r=r*(1-k)+(93+q+lip)*k;
         g=g*(1-k)+(69+q*.8+lip)*k;
         z=z*(1-k)+(48+q*.57+lip)*k;
         if(n%296===10)stones.push([x,y,1+(n>>>8)%6,(n>>>16)%8]);
         if(d<-.13&&n%123===22)weeds.push([x,y,3+(n>>>8)%11,8+(n>>>15)%4])
       }else{
         const pathWear=sample(path,m,u,v)+f*.083+grain*.005+sand*.003;
         if(pathWear>.36){
           const dust=clamp((pathWear-.36)*1.48)*.68;
           const p=grain*.8+f*5+sun*9+sand*.47+chop%15;
           r+=(159+p-r)*dust;g+=(118+p*.93-g)*dust;z+=(77+p*.67-z)*dust;
           if(n%1849===31)stones.push([x,y,1+(chop%3),(chop>>>4)%4])
         }
         if(l>-.115){
           const k=clamp((l+.115)*3.8);
           // The square is broader than a trail. Give its beaten earth
           // a mottled interior, leaving the corners worn and grassy.
           const grit=grain*.82+f*8.8+sand*.62+chop%10+sun*7-6-Math.max(0,l-.36)*4;
           r=r*(1-k)+(182+grit)*k;
           g=g*(1-k)+(137+grit*.78)*k;
           z=z*(1-k)+(88+grit*.75)*k;
           if(n%1711===33&&Math.abs(f)>.4)stones.push([x,y,1+(n>>>16)%3,(n>>>4)%4])
         }else if(pathWear<.59&&n%9781===9)weeds.push([x,y,2+(n>>>9)%5,12+(n>>>14)%4])
       }
       pixels[o]=r;pixels[o+1]=g;pixels[o+2]=z;pixels[o+3]=255
     }
   }
   c.putImageData(image,0,0);
   const data={x:x0,y:y0,bg,glints,stones,weeds};
   chunks.set(key,data);
   if(chunks.size>130)chunks.delete(chunks.keys().next().value);
   return data
 }
 function drawFloor(c,left,top,w,h,time){
   const parts=[];
   for(let y=Math.floor((-top-10)/H)*H;y<h-top+12;y+=H)for(let x=Math.floor((-left-9)/W)*W;x<w-left+9;x+=W){
     const t=chunk(x,y);c.drawImage(t.bg,x,y,W,H);parts.push(t)
   }
   c.save();c.lineCap='round';
   for(const t of parts){
     for(const [x,y,r,id,wet] of t.stones){
       const w=(id<4?2.25:2.85)*r,h=r*(wet?.88:id<4?1.26:1.55);
       c.fillStyle=wet?'#0f384978':'#1d181768';c.beginPath();c.ellipse(x-r*.16,y,w*.51,h*.34,0,0,tau);c.fill();
       draw(c,'shallows',id,x,y-h*.34,w,h);
       if(wet){
         c.strokeStyle='#befadb61';c.lineWidth=.65;c.beginPath();
         c.moveTo(x-r*1.38,y);c.quadraticCurveTo(x-r*.17,y+r*.57,x+r*.94,y);c.stroke()
       }
     }
     for(const [x,y,r,id] of t.weeds){
       const w=r*(id===9?.96:1.22);
       c.fillStyle='#14190e5c';c.beginPath();c.ellipse(x-.19*r,y,w*.43,r*.16,-.04,0,tau);c.fill();
       draw(c,'shallows',id,x,y-r*.41,w,r)
     }
     for(const [x,y,n] of t.glints){
       const a=time*1.81+n,v=Math.sin(a),i=x+Math.cos(.72*a)*2;
       c.fillStyle=v>.67?'#e5fff4ae':'#95ebe95b';
       c.fillRect(i,y+Math.sin(.39*a)*1.2,.6+(n%9)*(.67+v*.48),.48+(n%4)*.1);
       if(v>.99&&n%9===0){c.fillStyle='#fffacd';c.fillRect(i+1,y-1,.53,3)}
     }
   }
   c.restore()
 }
 // Masonry IDs are distinct from building foundations and tree trunks.
 // Trace entire runs instead of extruding the boundaries of collision cells.
 function layouts(){
   paths();chunks.clear();props.length=0;runs.length=0;runs.push(...EmberWallRuns(field));
   const {roll,ids,mask,active,river,road,masonryCell}=field;
   const site=(i,j,key,n,w,h=0,dx=0,dy=0,depth=0,kind='house')=>{
     const r=frame(key,n);
     if(!h)h=w*r[3]/r[2];
     props.push({key,n,w,h,x:(i-j)*32+dx,y:(i+j)*16+dy,z:(i+j)*16+dy+depth,kind,seed:roll(i,j)})
   };
   // Place the opening (rather than the sprite centre) on the stair.
   // The rails from the portal run down the approach to the gate.
   site(25,29,'foundry',0,624,488,195,92,-106,'mill');
   function house(area,key,n,span,aspect,dx=0,dy=0){
     const base=EmberFooting(field,...area);
     if(!base)return;
     const w=Math.round(base.w*span),h=Math.round(w*aspect);
     const x=base.x+dx,y=base.y+dy;
     props.push({key,n,w,h,x,y,z:base.y-32,kind:'house',rim:base.rim,seed:roll(...area)})
   }
   house([46,54,56,64],'hostelry',0,1.012,.67,-1,-3);
   house([60,56,71,63],'smithy',0,1.015,.625,1,-4);
   house([48,74,55,80],'cottages',1,.84,.84,0,-2);
   house([74,15,82,23],'cottages',2,.95,1.05);
   house([70,66,74,72],'villageHD',3,1,.88);
   house([38,64,42,68],'villageHD',3,.97,.86);
   house([46,42,54,46],'cottages',0,.97,.816);
   house([68,78,72,82],'cottages',0,.93,.88);
   house([26,49,30,52],'villageHD',3,.96,.87);
   site(60,71,'orchard',4,94,98,25,-3,-15,'well');
   const open=field.gates||0;
   site(49,20,'gatehouse',open&1?1:0,186,173,18,28,-26,'site');
   if(open&2)site(17,69,'mineGear',0,168,142,0,22,-15,'site');
   else site(16.5,69.5,'gatehouse',2,192,108,0,43,-34,'stone');
   if(open&4)site(41,80,'gatehouse',3,194,115,0,38,-23,'site');
   for(let i=4;i<108;i++)for(let j=4;j<108;j++){
     const k=i*112+j,v=ids[k],seed=roll(i,j);
     if(masonryCell(k))continue;
     if(!active(k)&&!mask[k]){
       const isTree=v===179||v===212||v===167||v===130||v===156;
       if(isTree){
         let n=v===179?0:v===212?1:v===167?2:v===130?3:seed%4;
         const w=(n===1?81:n===3?88:104)+seed%35;
         if(v===179&&j===24)site(i,j,'grove',8,106,132,0,8,-8,'tree');
         else if(seed%11<4)site(i,j,'grove',river[k]>-1.94?7:6+seed%3,w,0,0,8,-8,'tree');
         else site(i,j,'orchard',n,w,0,0,8,-8,'tree')
       }else if(v>=941&&v<=1048&&i<46&&j<35){
         // The memorial field becomes a garden of stone lanterns. Every
         // lantern has a corresponding solid marker on the current level.
         const n=seed%9===0?5:seed%4===1?4:3;
         site(i,j,'grove',n,n===4?16:16+seed%8,0,0,3,-3,'garden')
       }else if(v===1166){
         // Isolated bank stones from the secondary town tileset.
         site(i,j,'granite',6+seed%3,34+seed%7,0,0,7,-6,'stone')
       }else if(v>=218&&v<=233){
         // One painting for one multi-square boulder. Centre it on the
         // union of its solid tiles, never on the adjacent walkable corners.
         // An isolated 218 is a small stone. Solid rectangular runs of
         // this same filler are the hidden interiors of occupied buildings.
         if(v===218&&[1,-1,112,-112].some(d=>ids[k+d]===218))continue;
         if(v===230)site(i+.5,j+.5,'granite',seed%6,114+seed%10,70+seed%14,0,23,-19,'stone');
         else if(v===223)site(i+1/3,j+2/3,'granite',seed%6,92+seed%11,59+seed%15,0,20,-17,'stone');
         else if(v===226)site(i,j+.5,'granite',1+(seed%5),77+seed%9,47+seed%11,0,16,-14,'stone');
         else if(v<=222){
           const size=v===218?30:v===220?40:v===221?47:35;
           site(i,j,'granite',v===221?seed%6:6+seed%3,size+seed%10,0,0,8,-7,'stone')
         }
       }
     }
   }
 }
 function blob(c,x,y,w,h,color){
   c.save();c.translate(x,y);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,color);g.addColorStop(.58,color);g.addColorStop(1,'rgba(16,20,28,0)');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 // Paint the long face only once, in local coordinates. Its courses and
 // coping stones share an unbroken surface across all sorting boundaries.
 const blocks=[[18,9,88,29],[150,11,120,32],[335,9,108,29],[502,11,97,25],[664,7,76,31],
   [68,62,113,44],[247,66,128,34],[411,65,91,41],[599,71,107,32],
   [106,137,95,30],[261,138,139,29],[493,134,107,35],[669,133,82,34]];
 function slab(c,seed,x,y,w,h,shade,bevel=.78){
   const sw=Math.min(w/5,bevel+.22*(seed%4)),sh=Math.min(h/3,bevel*.8);
   c.save();c.beginPath();c.moveTo(x,y+sh);
   c.lineTo(x+sw,y);c.lineTo(x+w-sw*.8,y+.16);c.lineTo(x+w,y+sh*1.3);
   c.lineTo(x+w-.16,y+h-sh);c.lineTo(x+w-sw,y+h);c.lineTo(x+sw*.9,y+h-.12);
   c.lineTo(x,y+h-sh);c.closePath();
   c.strokeStyle='#332920';c.lineWidth=.78;c.stroke();c.clip();
   c.drawImage(images.fieldstone,...blocks[seed%blocks.length],x,y,w,h);
   if(shade){c.fillStyle=shade;c.fillRect(x,y,w,h)}
   c.fillStyle='#ffe4a867';c.fillRect(x,y+.18,w,.62);
   c.fillStyle='#231b265c';c.fillRect(x,y+h-.86,w,.66);
   c.restore()
 }
 function post(r){
   const {roll}=field;
   const img=create(36*3,64*3),c=img.getContext('2d');
   c.scale(3,3);c.translate(18,50);c.imageSmoothingQuality='high';
   // A return stone at the end of the course, lit from the same direction
   // on every wall, including a single blocked cell with no neighbours.
   for(let j=0;j<=4;j++){
     const seed=roll(r.seed,j),cap=j===4,depth=cap?11.4:j===0?11:9.95;
     const h=cap?5.4:7.55,y=6-j*7.25-h;
     for(const side of [-1,1]){
       c.save();c.transform(side,-.5,0,1,0,0);
       slab(c,seed+(side+1),-.28,y,depth+.35,h,side>0?'#e6a45413':'#211f3654');
       c.restore()
     }
     if(cap){
       c.save();c.transform(1,-.5,1,.5,-depth,y-depth*.5);
       slab(c,seed+4,0,0,depth,depth,'#fff4b82f');
       c.restore()
     }
   }
   draw(c,'shallows',12+r.seed%4,0,4,17,8,true);
   r.image=img;r.w=36;r.h=64
 }
 function wall(run){
   const {seed,n,side}=run,roll=field.roll;
   const len=n*32,s=3,img=create((len+16)*s,64*s),c=img.getContext('2d');
   c.scale(s,s);c.translate(8,49);c.imageSmoothingQuality='high';
   // The face lies 4.5 pixels either side of the tile axis. Three courses
   // sit under the slightly irregular cap and meet the grass at their foot.
   const edge=-4.5,top=-21;
   c.fillStyle='#2b2728';c.fillRect(edge,top,len,27);
   for(let u=0;u<len;u+=96){
     const phase=roll(seed,u)%6,span=Math.min(96,len-u);
     c.drawImage(images.fieldstone,0,Math.max(0,phase*64-5),span*8,192,edge+u,top,span,27);
   }
   const shade=c.createLinearGradient(0,top,0,7);
   shade.addColorStop(0,'#221523bc');shade.addColorStop(.21,side<0?'#60250410':'#211a334d');
   shade.addColorStop(.67,side<0?'#422e141c':'#16172e5d');shade.addColorStop(1,'#142213bb');
   c.fillStyle=shade;c.fillRect(edge,top,len,27);
   let u=0;
   while(u<len){
     const a=roll(seed,u),x=edge+u,piece=Math.min(len-u,15+a%9);
     const w=len-u-piece<10?len-u:piece;
     const y=-25.3+(a%7-3)*.22;
     slab(c,a,x,y,w+.1,-y-20,side<0?'#916d382a':'#23172c5e',.55);
     c.save();c.transform(1,0,1,-1,x,y);
     slab(c,a+5,0,0,w+.21,9,'#ffe8ac32');
     c.restore();
     u+=w
   }
   // The little edge plants stay attached to the foot and the joints.
   for(let i=1;i<len-1;){
     const a=roll(seed+2,i);
     c.save();c.translate(i-4,5.5);c.transform(1,-.5,0,1,0,0);
     draw(c,'shallows',12+a%4,0,0,7+a%10,5+a%4,true);
     c.restore();i+=5+a%14
   }
   for(let i=3;i<len-6;i+=11){
     const state=roll(seed+17,i);
     if(state%7>1)continue;
     const d=state%9+4;
     for(let j=-3;j<d;j++){
       const k=roll(i,j+seed),x=i+.8*Math.sin(j*.6)+k%3,y=-25+j*1.2;
       c.fillStyle='#27291793';c.beginPath();c.ellipse(x,y+.8,1.43,1.1,0,0,Math.PI*2);c.fill();
       c.fillStyle=['#566226','#768031','#919540','#677321','#a49e43'][k%5];
       c.beginPath();c.ellipse(x,y,1.27,.79,k%5,0,Math.PI*2);c.fill()
     }
   }
   run.pieces=EmberWallSlices(run);
   // Unroll groups of 8 columns at once, then draw seam-free, axis-aligned
   // slices. A variable size canvas per short group avoids quadratic caches.
   for(let p=0;p<run.pieces.length;p+=8){
     const group=run.pieces.slice(p,p+8),from=group[0].lo,to=group.at(-1).hi;
     const start=group[0].u,h=70+8*(group.length-1);
     const ribbon=create((to-from)*s,h*s),g=ribbon.getContext('2d');
     g.scale(s,s);g.translate(side===1?-from:to,48-start/2);
     g.transform(side,.5,0,1,0,0);
     g.drawImage(img,-8,-49,len+16,64);
     for(const q of group){
       q.image=ribbon;q.sx=(side>0?q.lo-from:to-q.hi)*s;q.sy=(q.u-start)*s/2;
     }
   }
 }
 // The foundations don't meet a single horizontal baseline. Measure the
 // contact at each column, then project that column towards the upper left.
 // Cache both the soft cast shadow and the denser contact at the sill.
 function shadeHouse(c,{key,n,w,h,x,y}){
   const id=key+n+':'+Math.round(100*h/w);
   let cached=shadows.get(id);
   if(!cached){
     const W=384,H=Math.round(W*h/w),L=Math.ceil(.49*H)+14,P=16;
     const mask=create(W,H),m=mask.getContext('2d');
     m.drawImage(images[key],...frame(key,n),0,0,W,H);
     const pixels=m.getImageData(0,0,W,H).data;
     const layer=create(W+L+P,H+2*P),ink=layer.getContext('2d');
     const image=create(layer.width,layer.height),b=image.getContext('2d');
     const rays=[];
     for(let i=0;i<W;i++){
       let a=0,z=H-1;
       while(a<H&&pixels[4*(i+a*W)+3]<155)a++;
       while(z>a&&pixels[4*(i+z*W)+3]<155)z--;
       if(z>a&&z>H*.59)rays.push([i+L,z+P,z-a])
     }
     const project=(cast,blur,opacity)=>{
       ink.clearRect(0,0,layer.width,layer.height);ink.beginPath();
       ink.lineWidth=cast?3.5:7;ink.lineCap='round';
       for(const [u,v,size] of rays){
         ink.moveTo(u,v);ink.lineTo(u-(cast?.46*size:3),v-(cast?.225*size:1))
       }
       ink.stroke();
       b.shadowOffsetX=layer.width*2;b.shadowBlur=blur;
       b.shadowColor='rgba(16,21,36,'+opacity+')';
       b.drawImage(layer,-layer.width*2,0)
     };
     project(true,8,.38);project(false,6,.43);
     cached={image,L,P,s:1/W};shadows.set(id,cached)
   }
   const {image,L,P,s}=cached;
   c.drawImage(image,x-w/2-L*s*w,y-h-P*s*w,image.width*s*w,image.height*s*w)
 }
 function cast(c,o){
   if(o.kind==='house')return shadeHouse(c,o);
   if(o.kind==='post'){
     blob(c,o.x-6,o.y,19,9,'#1619324b');return
   }
   const {key,n,x,y,w,h,kind}=o;
   if(kind==='tuft'){
     blob(c,x,y-h*.16,w*.58,h*.31,'#16201640');return
   }
   const tree=kind==='tree',large=kind==='mill',reach=large?.6:.48;
   if(!shadows.has(key+n)){
     const r=frame(key,n),H=Math.max(32,Math.round(248*r[3]/r[2])),b=create(248,H),t=b.getContext('2d');
     t.drawImage(images[key],...r,0,0,248,H);t.globalCompositeOperation='source-in';
     t.fillStyle='#151a25';t.fillRect(0,0,248,H);shadows.set(key+n,b)
   }
   blob(c,x,y-h*(large?.145:.026),w*(large?.58:tree?.32:.49),h*(large?.23:tree?.074:.14),'#14162387');
   c.save();c.translate(x,y-(large?h*.063:3));c.transform(1,0,reach,kind==='mill'?.49:.31,0,0);
   c.globalAlpha=tree?.37:large?.49:.31;
   if(kind==='mill'){
     // The winding house is several bays deep. Project a diamond footprint
     // towards the river so the kiln meets its own shadow.
     c.restore();c.save();c.beginPath();
     const points=[[-.492,-.51],[-.581,-.528],[-.646,-.476],[-.76,-.464],[-.77,-.436],[-.875,-.438],[-.833,-.381],[-.825,-.354],[-.867,-.346],[-.769,-.276],[-.696,-.255],[-.73,-.225],[-.568,-.166],[-.239,-.118],[.1,-.164],[.283,-.438]];
     for(const [u,v] of points)c.lineTo(x+u*w,y+v*h);
     c.closePath();
     c.fillStyle='#181a2a56';c.fill();c.lineJoin='round';
     for(const w of [3,7,11,17]){c.lineWidth=w;c.strokeStyle='#171c2b0e';c.stroke()}
   }else c.drawImage(shadows.get(key+n),-w/2,-h,w,h);
   c.restore()
 }
 // The deck and far rail sit below the travelling actor. The nearer
 // rope and posts pass in front at the exact depth of the crossing.
 function footbridge(o){
   function layer(near){
     const a=create(456,315),g=a.getContext('2d');
     g.scale(3,3);g.translate(76,58);g.lineCap='round';
     const arc=EmberDeckArch,lvl=(u,v)=>[(u-v),.5*(u+v)-arc(u)];
     function line(p,q,color,width=1){
       g.beginPath();g.moveTo(...p);g.lineTo(...q);g.lineWidth=width;g.strokeStyle=color;g.stroke()
     }
     function poly(col,...p){
       g.beginPath();for(const point of p)g.lineTo(...point);
       g.closePath();g.fillStyle=col;g.fill();
     }
     function dot(x,y,r,col,depth=.53){
       g.fillStyle=col;g.beginPath();g.ellipse(x,y,r,r*depth,0,0,tau);g.fill()
     }
     if(near===null){
       g.save();g.translate(-3,6);g.transform(1,.5,-1,.5,0,0);
       blob(g,0,2,66,24,'#081d2e82');g.restore();
       for(let v of [-14,14]){
         const [x,y]=lvl(-45,v),[X,Y]=lvl(45,v);
         for(let t=6;t>=0;t--)line([x,y+t],[X,Y+t],t===6?'#241821':t===4?'#564042':'#392321',2.4)
       }
       for(let n=0;n<13;n++){
         const l=-45+n*90/13,r=l+90/13,p=field.roll(n,o.seed);
         const v=-16-p%3,V=16+(p>>>4)%3;
         const A=lvl(l,v),B=lvl(r,v),C=lvl(r,V),D=lvl(l,V);
         const edge=([x,y])=>[x,y+3.6];
         poly('#6e3e29',D,C,edge(C),edge(D));
         poly('#452725',C,B,edge(B),edge(C));
         poly('#663421',A,B,C,D);
         g.save();g.beginPath();for(let pt of [A,B,C,D])g.lineTo(...pt);g.closePath();g.clip();
         g.transform(1,.5,-1,.5,0,-arc((l+r)/2));
         g.drawImage(images.floorWood,(p%81)*7,(p%41)*13,64,210,l-2,v-3,r-l+4,V-v+6);
         g.fillStyle=['#edaa6550','#ffd28a5c','#a76f4266','#ce854165'][p%4];
         g.fillRect(l-2,v-3,r-l+4,V-v+6);
         for(let z=0;z<4;z++){
           const a=l+1+z*1.3,b=v+2+(p>>>z)%18;
           line([a,b],[a+.17,b+5+z*2],z%2?'#eaba7d99':'#321f1f80',.45)
         }
         g.restore();
         line(A,D,'#321f20',.93);line(B,C,'#ffcf8aba',.72);line(C,D,'#c28650',.9);
         for(const v of [-12.5,12.5]){
           const [x,y]=lvl((l+r)/2,v);
           dot(x,y,.96,'#3d2823');dot(x+.23,y-.22,.53,'#edae63')
         }
       }
       return a
     }
     const v=near?15.2:-15.2;
     for(let u of [-42,0,42]){
       const [x,y]=lvl(u,v);
       const base=near?7:3;
       line([x,y+base],[x,y-14],'#261b21',5.9);
       line([x,y+base],[x,y-14],'#734025',4.8);
       line([x+1.25,y+base-1],[x+1.25,y-14],'#b3743c',1.46);
       line([x-.54,y+base-.6],[x-.54,y-14],'#442a22',.52);
       for(const offset of [1,9.8,11.3]){
         line([x-2.45,y-offset],[x+2.45,y-offset+.14],'#442422',2.1);
         line([x-2.45,y-offset-.2],[x+2.45,y-offset-.31],'#e0ad69',1.05)
       }
       dot(x,y-13.7,3.32,'#3c2821',.68);
       dot(x,y-14.4,3.09,'#c6844e',.63);dot(x+.35,y-14.7,2,'#f7c886');
       dot(x+.12,y-14.8,1.19,'#bf7344')
     }
     for(let u of [-42,0]){
       const [x,y]=lvl(u,v),[X,Y]=lvl(u+42,v);
       for(const [dy,width,col] of [[0,2.3,'#321c1d'],[-.44,1.42,'#bf854d'],[-.92,.6,'#ffd797']]){
         g.beginPath();g.moveTo(x+2,y-9+dy);
         g.quadraticCurveTo((x+X)/2,(y+Y)/2-2+dy,X-2,Y-11+dy);g.lineWidth=width;g.strokeStyle=col;g.stroke()
       }
     }
     return a
   }
   o.deck=layer(null);o.far=layer(false);o.near=layer(true)
 }
 function drawWorld(c,view,w,h,time,layers,actors,objects){
   field=view;
   if(field.epoch!==epoch){epoch=field.epoch;layouts()}
   const {left,top}=view;
   const visible=props.filter(p=>p.x+left+p.w*1.7>0&&p.y+top>-35&&p.x+left-p.w*1.7<w&&p.y+top-p.h<h);
   const masonry=[];
   for(const r of runs){
     const len=(r.n||0)*32,dx=len*(r.side||1);
     if(r.x+left+Math.max(0,dx)<-20||r.x+left+Math.min(0,dx)>w+20||r.y+top+len/2<-16||r.y+top>h+52)continue;
     if(!len){
       if(!r.image)post(r);
       visible.push(r);continue
     }
     if(!r.pieces)wall(r);
     masonry.push(r);
     for(const q of r.pieces)if(q.x+left+q.w>=0&&q.x+left<=w&&q.y+top+q.h>=0&&q.y+top<=h)visible.push(q)
   }
   c.save();c.translate(left,top);
   drawFloor(c,left,top,w,h,time);
   const bridges=view.bridges||[];
   const walker=bridges.length&&layers.find(({a})=>a.type==='hero')?.a;
   for(const t of bridges){
     if(t.x+left<-76||t.x+left>w+76||t.y+top<-48||t.y+top>h+58)continue;
     if(!t.deck)footbridge(t);
     c.drawImage(t.deck,t.x-76,t.y-52,152,105);
     const dx=walker?walker.x-left-t.x:0;
     for(const v of [-15.2,15.2])visible.push({x:t.x,y:t.y+6,w:152,h:105,z:t.y+EmberRailDepth(dx,v),
       kind:'bridge',front:v<0?t.far:t.near})
   }
   if(masonry.length){
     c.save();
     c.lineCap='round';
     for(const [stroke,line,offset] of [['#18242124',23,10],['#1119213b',16,7],['#14151e52',10,3]]){
       c.strokeStyle=stroke;c.lineWidth=line;c.beginPath();
       for(const r of masonry){
         c.moveTo(r.x-offset,r.y);c.lineTo(r.x+r.n*32*r.side-offset,r.y+r.n*16)
       }
       c.stroke()
     }
     c.restore()
   }
   for(const o of visible)if(o.kind!=='bridge'&&o.kind!=='face')cast(c,o);
   const drawList=visible.slice(),buildings=visible.filter(o=>o.rim);
   for(const {a} of layers){
     const lift=EmberBridgeStep(a,bridges,left,top);
     drawList.push({a:lift?{...a,y:a.y-lift}:a,z:EmberStreetDepth(a,buildings,left,top)})
   }
   drawList.sort((p,q)=>p.z-q.z);
   // Interleave the actors and the scenery by their position on the ground.
   // Close behind an obstruction, show the silhouette of the local hero.
   let hero=null;
   function actor(a){
     c.save();c.translate(-left,-top);
     if(a.type==='hero')actors.hero(c,a);else if(a.type==='prop')objects.draw(c,a);else actors.creature(c,a);
     c.restore()
   }
   for(const o of drawList){
     if(o.a){actor(o.a);if(o.a.type==='hero')hero={x:o.a.x-left,y:o.a.y-top,height:o.a.height};continue}
     const {x,y,w:W,h:H,kind}=o;
     if(kind==='bridge'){
       c.drawImage(o.front,x-76,y-58,W,H);
       continue
     }
     if(kind==='face'||kind==='post'){
       const X=kind==='face'?x:x-18,Y=kind==='face'?y:y-50;
       const paint=t=>t.drawImage(o.image,o.sx||0,o.sy||0,W*3,H*3,X,Y,W,H);
       if(hero)veil(c,hero,X,Y,W,H,paint,.73);
       else paint(c);
       continue
     }
     if(x+left+W*.5<0||x+left-W*.5>w)continue;
     if(kind!=='tuft'&&hero)veil(c,hero,x-W/2,y-H,W,H,t=>draw(t,o.key,o.n,x,y-H/2,W,H));
     else draw(c,o.key,o.n,x,y-H/2,W,H);
     if(kind==='garden'&&o.n!==5){
       const r=6+Math.cos(time*2.4+x);blob(c,x,y-H*(o.n===3?.54:.66),r,r,'#ffb33150')
     }
     if(kind==='mill'){
       const r=15+1.2*Math.sin(time*4);
       for(const u of [.167,.306])blob(c,x+W*(u-.5),y-H*.31,r,r,'#ffc54a3f')
     }
   }
   c.restore();
   const shade=c.createRadialGradient(w/2,h*.52,h*.23,w/2,h*.5,w*.63);
   shade.addColorStop(0,'#23343100');shade.addColorStop(.64,'#17163209');shade.addColorStop(1,'#1021384f');
   c.fillStyle=shade;c.fillRect(0,0,w,h)
 }
 // The engine still paints live spell effects, tooltips, controller prompts
 // and automap lines. Allow every such pixel to show through the landscape.
 function foreground(c,scene,heap,ox){
   const {width,height,pitch,pixels,zoom}=scene;
   if(!mask||mask.width!==width||mask.height!==height){
     mask=create(width,height);matte=mask.getContext('2d');
     alpha=matte.createImageData(width,height)
   }
   const data=alpha.data;let extra=false;
   for(let y=0,j=3;y<height;y++){
     const line=pixels+y*pitch*zoom+ox;
     for(let x=0,p=line;x<width;x++,p+=zoom,j+=4){
       if(heap[p]===14)data[j]=255;
       else{data[j]=0;extra=true}
     }
   }
   if(!extra)return;
   matte.putImageData(alpha,0,0);
   c.save();c.globalCompositeOperation='destination-in';c.imageSmoothingEnabled=false;
   c.drawImage(mask,0,0,width,height);c.restore()
 }
 return {drawWorld,foreground}
}