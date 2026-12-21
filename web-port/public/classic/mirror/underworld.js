'use strict';
// A tile is 64 by 32. All planes, including trim and passages, use this
// projection. Do not use camera coordinates to seed a material or a prop.
function EmberUnderworld(art,create){
 const {images,draw}=art,veil=EmberCutaway(create),skins=new Map();
 const up=[0,128,266,170,82],down=[0,114,270,167,119],warp=[0,-1,558,548,421];
 const voidColor=['','#0c0b17','#09121b','#0d0c1b','#150d17'];
 const shadeColor=['','#1b1223','#102335','#19162b','#210e18'];
 const glowColor=['','#ff993b','#47dbd9','#ad79ff','#ff752b'];
 const d=112;
 let field,surface,tint,shade;
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 function passage(z,id){
   if(up[z]===id)return z===4?8:z+2;
   if(down[z]===id)return z===4?7:z-1;
   if(warp[z]===id)return 6;
   return -1
 }
 function spot(c,x,y,w,h,a,color='#160c15',op='source-over'){
   c.save();c.translate(x,y);c.scale(w,h);
   c.globalAlpha*=a;c.globalCompositeOperation=op;
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,color);g.addColorStop(.3,color+'9a');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function poly(c,color,...v){
   c.fillStyle=color;c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
   c.closePath();c.fill()
 }
 function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function plank(c,x,y,w,h,seed){
   const p=images.floorWood;
   c.drawImage(p,(seed%6)*p.width/10,(seed%16)*p.height/23,p.width*.33,p.height/24,x,y,w,h);
   rect(c,x,y,w,.84,'#ffd07896');rect(c,x,y+h-1.2,w,1.2,'#170917b9')
 }
 function plate(c,x,y,w,h,zone){
   rect(c,x,y-.6,w,h+1.5,'#200f15');
   rect(c,x,y,w,h,zone===2?'#345555':'#4c4142');
   rect(c,x,y,w,.72,zone===2?'#61bbb7':'#cd9c64');
   for(let a=x+1;a<x+w-1;a+=6){
     rect(c,a,y+1.4,1.62,1.9,'#241620');rect(c,a+.14,y+1,1.12,1.1,'#f9b964')
   }
 }
 // Cache illuminated wall faces. Adjoining segments meet on their
 // original diamond edge. Each face is drawn once, including its cap.
 function wall(c,m){
   const {side,front,z,seed,light,kind}=m;
   const lit=clamp(Math.round(light/3),0,5),s=seed%6;
   const idx=[side,front,z,kind,s,lit].join('/');
   let el=skins.get(idx);
   if(!el){
     if(skins.size>322)skins.clear();
     const w=50,h=94,tex=z===1?images.floorWood:images.floorStone;
     const H=z===1?55:z===3?46:60;
     el=create(w*3,h*3);const t=el.getContext('2d');
     t.scale(3,3);t.translate(side===1?8:42,71);t.scale(side,1);
     t.save();t.transform(1,.5,0,1,0,0);
     const stone=z!==1;
     // Slate and deep pilings. Four texture crops per bay avoid
     // identical joins. Keep the jambs flush with both sides.
     t.drawImage(tex,Math.floor(s*tex.width/8),Math.floor((s%3)*tex.height/5),tex.width*.176,tex.height*.42,-.4,-H,32.8,H+.8);
     rect(t,-.32,-H,32.64,H+1,stone?(z===4?'#4019124b':z===2?'#07424a69':'#311f5462'):'#2b142036');
     const g=t.createLinearGradient(0,-H,0,0);g.addColorStop(0,'#0a0817c9');g.addColorStop(.4,'#0e091d14');g.addColorStop(1,'#110d19c9');
     rect(t,0,-H,32.1,H+.5,g);
     if(!stone){
       if(kind%3===1||kind%3===0){
         t.save();t.beginPath();t.rect(0,-H,32,H);t.clip();
         if(kind%3===1){t.translate(32,0);t.scale(-1,1)}
         t.rotate(-.91);plank(t,1,-3.6,58,5.9,s);t.restore();
       }
       plank(t,0,-H,32,6,s);plank(t,0,-5,32,5,s+2);
     }else{
       rect(t,0,-H,32,6,'#252132');rect(t,0,-H,32,1.3,'#b8a786');
       rect(t,0,-6,32,5,'#392e32');rect(t,0,-6,32,1.1,'#ac8660');
       if(z===2||z===4)plate(t,0,-H+4,32,4,z)
     }
     if(kind%2===0||!kind){
       rect(t,-4.7,-H-2,10,H+5,'#271826');
       rect(t,3.7,-H-1,1.5,H+2,'#291b1c');
       if(stone){
         for(let j=0;j<6;j++){
           t.drawImage(tex,180+(j%2)*143,22+55*j,157,60,-4,-H+j*H/6,7,H/6);
           rect(t,-4,-H+j*H/6,7,1,'#bfa27c')
         }
       }else{
         t.save();t.rotate(-Math.PI/2);plank(t,-1,-4.2,H+2,8.4,s+2);t.restore();
       }
       for(const y of [-H+1,-6])plate(t,-5,y,10,5,z)
     }
     if(side===1)rect(t,0,-H,32,H,'#0710233b');
     t.restore();
     poly(t,'#191520',-3,-H,4,-H-6,37,-H+10,32,-H+18,-3,-H+2);
     poly(t,stone?'#696065':'#905638',-3,-H,4,-H-5.4,37,-H+11.1,30.3,-H+16.6);
     poly(t,stone?'#b4aa91':'#c59458',-3,-H+1,-3,-H,30,-H+16,30,-H+17);
     if(kind%2===0){
       poly(t,'#5c3d32',-6.5,-H,1,-H-5.4,7.5,-H+1,0,-H+5.25);
       poly(t,'#e4bd81',-6.5,-H,1,-H-6,6.8,-H-2,-.5,-H+2.5)
     }
     t.globalCompositeOperation='source-atop';
     t.globalAlpha=clamp(.1+lit*.154+(front?.16:0),.09,.9);
     rect(t,-12,-72,66,106,shadeColor[z]);skins.set(idx,el)
   }
   c.drawImage(el,m.left,m.top,50,94)
 }
 // Smooth palette-independent room light. Work at two screen pixels
 // per sample. This plane shades the floor, never the UI or a character.
 function shadows(c,w,h,z){
   const W=Math.ceil(w/2),H=Math.ceil(h/2);
   if(!surface||surface.width!==W||surface.height!==H){
     surface=create(W,H);tint=surface.getContext('2d');shade=tint.createImageData(W,H)
   }
   const {left,top,lights}=field,out=shade.data;
   const r=[0,12,4,14,20][z],g=[0,10,16,9,7][z],b=[0,24,28,28,19][z];
   for(let y=0,p=0;y<H;y++){
     const Y=(2*y+1-top)/32;
     for(let x=0;x<W;x++,p+=4){
       const X=(2*x+1-left)/64,u=X+Y,v=Y-X;
       const i=Math.floor(u),j=Math.floor(v),a=u-i,q=v-j,k=i*d+j;
       const n=lights[k]+a*(lights[k+d]-lights[k]),m=lights[k+1]+a*(lights[k+d+1]-lights[k+1]);
       const lum=(n+q*(m-n))/15;
       out[p]=r;out[p+1]=g;out[p+2]=b;
       out[p+3]=(lum>=1||i<1||j<1||i>109||j>109)?255:clamp(-4+244*lum,0,250)
     }
   }
   tint.putImageData(shade,0,0);c.drawImage(surface,0,0,W*2,H*2)
 }
 function floor(c,w,h,z,visible){
   const {left,top,roll,active}=field;
   c.save();
   c.beginPath();
   for(const m of visible){
     const {x,y}=m;c.moveTo(x-32.6,y);c.lineTo(x,y-16.4);c.lineTo(x+32.6,y);c.lineTo(x,y+16.4);c.closePath()
   }
   c.clip();
   // Use continuous world UVs, never restart a plank at each tile.
   const tex=z===1?images.floorWood:images.floorStone;
   c.save();c.transform(1,.5,-1,.5,left,top);
   const size=z===1?256:z===4?384:310;
   const a=-left*.5-top,b=left*.5-top;
   for(let x=Math.floor((a-32)/size)*size;x<a+w*.5+h+32;x+=size)
     for(let y=Math.floor((b-w*.5-32)/size)*size;y<b+h+32;y+=size)c.drawImage(tex,x,y,size+.45,size+.45);
   c.restore();
   rect(c,0,0,w,h,['','#4332452b','#154e6859','#3719525a','#5b1c154d'][z]);
   for(const m of visible){
     const {x,y,i,j,k,seed}=m;
     if(seed%4===1)spot(c,x,y,39,23,.21,shadeColor[z]);
     // Bands of paving break up the wood under the rails. Continue
     // along long runs and stop at the last accessible tile.
     if(z===1&&(j%13===0||j%13===1)||z>1&&i%8===0&&z!==3){
       c.save();c.translate(x,y-16);c.transform(1,.5,-1,.5,0,0);
       if(z===1){
         c.drawImage(images.floorStone,(i%6)*155,(j%5)*146,154,147,0,0,32.4,32.4);
         rect(c,0,0,32,32,'#421d105c');
         if(j%13===0)rect(c,0,0,32.4,1.3,'#170f18bb');
         else rect(c,0,30.65,32.4,1.5,'#120e16d5')
       }else{
         rect(c,0,0,32,32,'#1a14264b');
         for(const a of [1,29])rect(c,a,0,1,32.4,'#e7ac655d')
       }
       c.restore()
     }
     if(z===1&&j%13===1&&[k+d,k-d].some(active)){
       c.save();c.translate(x,y-16);c.transform(1,.5,-1,.5,0,0);
       for(const u of [2,18])plank(c,u,-18,4,36,i%6);
       for(const v of [-12,12]){
         rect(c,0,v-1,32.3,4,'#21151e');rect(c,0,v-1,32.3,2.9,'#5d5450');rect(c,0,v-1,32.3,.78,'#aba17d');
         for(const u of [3,19])rect(c,u,v+2,1.4,1.6,'#150c16')
       }
       c.restore()
     }
     const edge=!active(k+1)||!active(k-1)||!active(k+d)||!active(k-d);
     if(seed%23===1||edge&&seed%3===0){
       const n=edge?25:14;
       draw(c,'wildflower',13,x+(seed%15)-7,y+(seed%7)-3,n,n*.42)
     }
     if(edge&&seed%4===3){
       spot(c,x,y,27,16,.55,'#100d19');
       for(let n=0;n<8;n++){
         const v=roll(n,seed),a=x+(v%35)-17,b=y+((v>>8)%12);
         rect(c,a,b,1.8+v%3,.82,'#d6ae6654')
       }
     }
     for(const [dx,dy,ofs] of [[-16,-8,-d],[16,-8,-1],[-16,8,1],[16,8,d]]){
       if(!active(k+ofs))spot(c,x+dx,y+dy+1,37,17,.72,'#0b0714')
     }
   }
   c.restore();shadows(c,w,h,z)
 }
 function world(c,view,w,h,time,layers,actors,objects){
   field=view;
   const {left,top,ids,lights,z,active,roll}=view;
   const visible=[],stairs=[],contents=[],doorCells=new Set();
   let hero=null;
   const cells=new Set();
   for(const {a} of layers){
     if(a.type==='prop'){
       if(cells.has(a.ptr))continue;cells.add(a.ptr);
       if(a.name==='mineProps'&&a.index<2){
         const dx=(a.x-left)/64,dy=(a.y-top-15)/32;
         doorCells.add(Math.round(dy+dx)*d+Math.round(dy-dx))
       }
     }
     contents.push({a,depth:a.y-11});
   }
   for(let u=Math.floor((-top-30)/16);u*16+top<h+112;u++){
     const y=top+u*16;
     for(let v=2*Math.floor((-left-82)/64)+(u&1);v*32+left<w+83;v+=2){
       const x=left+v*32,i=(u+v)/2,j=(u-v)/2,k=i*d+j;
       if(i<1||j<1||i>110||j>110)continue;
       const id=ids[k],light=lights[k],st=passage(z,id);
       if(light>=15)continue;
       if(st>=0)stairs.push({index:st,x,y,i,j,light});
       if(active(k)||st>=0||doorCells.has(k))visible.push({x,y,i,j,k,id,light,seed:roll(i,j)})
     }
   }
   rect(c,0,0,w,h,voidColor[z]);
   if(visible.length)floor(c,w,h,z,visible);
   for(const m of visible){
     const {x,y,i,j,k,seed,light}=m;
     for(const off of [-d,-1,1,d]){
       if(active(k+off)||doorCells.has(k+off))continue;
       const side=Math.abs(off)===d?-1:1,front=off>0;
       const X=x-(front?32*side:0),Y=y-(front?0:16);
       const a=X+16*side,b=Y+8;
       if(stairs.some(t=>Math.abs((a-t.x)*.55)+Math.abs(b-t.y)<(t.index>=3&&t.index!==7?29:41)))continue;
       const kind=(side===1?i:j)%6;
       const tile={x:a,y:b,side,front,light,z,kind,seed,left:X-(side===1?8:42),top:Y-71};
       contents.push({tile,depth:b+(front?2:-2)});
     }
   }
   for(const t of stairs){
     const rising=t.index>=3&&t.index!==7;
     const width=rising?121:131,height=rising?110:87;
     const x=t.x+(rising?2:0),y=t.y+(rising?13:31);
     contents.push({arch:{x,y,width,height,index:t.index,light:t.light},depth:t.y-15});
     spot(c,x,y-14,91,43,.87,'#070515');
     spot(c,x,y-11,69,37,.27,glowColor[z],'screen')
   }
   contents.sort((a,b)=>a.depth-b.depth);
   for(const item of contents){
     const {a,tile,arch,decor}=item;
     if(a){
       if(a.type==='hero'){actors.hero(c,a);hero=a}
       else if(a.type==='prop'){
         if(a.height>=41)veil(c,hero,a.x-a.width*.78-18,a.y-a.height-18,a.width*1.56+36,a.height+32,t=>objects.draw(t,a),.67);
         else objects.draw(c,a)
       }else actors.creature(c,a);
     }else if(tile){
       veil(c,hero,tile.left,tile.top,50,94,t=>wall(t,tile),.84)
     }else if(arch){
       const {x,y,width:w,height:h,light,index}=arch;
       veil(c,hero,x-w/2,y-h,w,h,t=>{
         t.save();t.globalAlpha=clamp(1.14-light*.053,.44,1);
         draw(t,'arches',index,x,y-h*.5,w,h);t.restore()
       });
     }else if(decor){
       const {x,y,index,light}=decor;
       veil(c,hero,x-20,y-45,40,52,t=>{
         t.save();t.globalAlpha=clamp(.98-light*.06,.34,.98);
         draw(t,'mineGear',index,x,y-22,35,45,true);
         spot(t,x,y-31,23,23,.36+Math.sin(time*5+x)*.025,glowColor[z],'screen');t.restore()
       })
     }
   }
   const g=c.createRadialGradient(w*.5,h*.52,h*.14,w*.5,h*.5,w*.63);
   g.addColorStop(0,'#0d102100');g.addColorStop(.58,'#0b0a1831');g.addColorStop(1,'#0907149f');
   rect(c,0,0,w,h,g)
 }
 return {world,passage}
}
