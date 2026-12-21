// All terrain pixels come from this tile bank and the Emberburrow atlas.
// The native level supplies the grid, light, solidity and portal identity.
function EmberLand(get,art){
 const floor=[],walls=[],shadow=[],buildings=new Map();
 const roll=(x,y)=>{let v=Math.imul(x,1597334677)^Math.imul(y,3812015801);v=Math.imul(v^v>>>15,2246822519);return (v^v>>>13)>>>0};
 function tile(type,seed,high=0){
  const w=64,h=32+high,px=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const edge=Math.abs(x-31.5)/2;
   if(y+.5<edge||y+.5>=h-edge)continue;
   const u=(y+.5+(x-31.5)/2)|0,v=(y+.5-(x-31.5)/2)|0,r=roll(x+seed*105,y),n=r%3;
   let c;
   if(high){
     const depth=(y+edge-31)|0, along=x%32;
     const stone=[0,10,87,103,9][type];
     if(depth<=0)c=stone+n-1+(roll(u>>3,(v>>3)+seed)%3)+((u%12===0||v%11===0)?2:0);
     else{
       const face=x<32?0:2;
       c=stone+face+n-1+((along+((depth>>3)%2)*9)%16===0||depth%8===0?2:0);
       if(type===1){
         c=depth%8===0?15:27+face+(roll(depth,along>>2)%2);
         if((depth>high-7||depth<8)||along<5||along>28||Math.abs(depth-high*along/32)<2)c=depth%7===0?31:21+face+n;
         if(depth===1)c=35;
         if((along===2||along===30)&&(depth===4||depth===high-3))c=33;
       }else if(type===2){
         if(depth<7||along<5)c=depth===2||along===1?36:24+face;
         if(depth>11&&depth<16)c=[10,37,35,39][depth-12];
       }else if(type===3){
         c=depth>high-3?15:104+face+(roll((along+depth/3)>>3,depth>>4)%5);
         if((along+(depth>>2))%13===1)c=98+depth%4;
       }else{
         if(depth<7||along<4)c=depth===2?116:9+face+n;
         if(depth>high-5)c=118+face;
         if(along%14===4&&depth===5)c=35;
       }
     }
   }else if(type===0){
     c=55+((roll((u+seed)>>3,v>>3)%3))+n;
     if(r%51===0)c=r%2?51:60;
     if(r%139===0)c=seed%3?35:117;
   }else if(type===1||type===7){
     const q=seed&1?u:v, a=seed&1?v:u;
     c=q%8===0?31:q%8===1?21:23+(roll((q>>3)+seed,0)%4)+(roll(a>>2,q)%2);
     if((a===3||a===28)&&q%8===4)c=42;
     if(type===7&&(v>=4&&v<=6||v>=25&&v<=27))c=v===5||v===26?3:12;
   }else if(type===2){
     c=(u%16===0||v%16===0)?94:(u%16===1||v%16===1)?83:70+roll(u>>4,v>>4|seed<<5)%4+n;
     if((u%16===3||u%16===13)&&(v%16===3||v%16===13))c=36;
   }else if(type===3){
     const q=(v+(u>>3))>>3;
     c=102+roll((u+(q%2)*6)>>4,q+seed*9)%4+(r%8===0?1:0);
     if((v+(u>>3))%8===0)c+=2;
     if(r%79===1)c=68;
   }else if(type===4){
     const d=Math.min(31-u,31-v,u,v);
     c=d===0?15:d===1?39:d===3?12:8+n;
     if((u===5||u===26)&&(v===5||v===26))c=35;
     if(d===0&&seed===3)c=116;
   }else if(type===5){
     c=72+(roll(x>>3,y>>1)%4);
     if(y%6===seed%6&&(x+seed*7)%18<7)c=66;
   }else {
     const q=v>>3;
     c=(v%8===0||(u+(q%2)*6)%13===0)?43:37+((roll((u+(q%2)*6)/13|0,q+seed))%4)+(r%6===0?1:0);
   }
   px[y*w+x]=c;
  }
  return {w,h,px};
 }
 for(let type=0;type<8;type++){
   floor[type]=Array.from({length:12},(_,i)=>tile(type,i));
   if(type>0&&type<5)walls[type]=[19,40,54].map(h=>Array.from({length:5},(_,i)=>tile(type,i,h)));
 }
 for(let l=0;l<=15;l++){
  const s=new Uint8Array(256);
  for(let i=1;i<256;i++)s[i]=l>=15?0:Math.min((i&240)+15,i+Math.round(l*(18-(i&15))/17));
  shadow.push(s);
 }
 // Split large buildings across the exact diagonal visited by the native
 // painter. Off-screen anchor tiles cannot cause a facade to disappear.
 function place(x,y,key,dx=0,dy=0){
  const f=art[key];
  for(let i=-5;i<=5;i++){
    const left=32-(f.w>>1)+dx-64*i;
    if(left>=64||left+f.w<=0)continue;
    const index=(x+i)*112+y-i;
    if(!buildings.has(index))buildings.set(index,[]);
    buildings.get(index).push({f,left,dy});
  }
 }
 place(24,28,'pit',67,48);place(54,60,'tavern',-34);place(62,61,'forge',38,15);
 place(53,78,'herbalist',-28);place(78,19,'fortune',-15);
 place(41,66,'miner1');place(51,45,'miner2');place(73,70,'miner1',-30,13);
 place(71,81,'miner2');place(29,51,'miner1');place(60,71,'well',25,-5);
 place(49,20,'grotto');
  // Build a continuous signed distance field from the level grid. Smooth
 // it at tile centres, then interpolate per pixel with matching derivatives
 // across tile boundaries. Keep every centre on its proper side of the bank.
 const coast=new Map(),mask=new Int8Array(12544),river=new Float32Array(12544),road=new Float32Array(12544);
 const shoreTile=new Uint8Array(12544),woods=new Uint8Array(12544);
 const bridges=[];
 let built=false,flood=0,epoch=0,gates=0;
 // Town warp availability changes with the character, not the artwork.
 // Mirrors IsWarpOpen in the supplied engine, including multiplayer.
 function townGates(){
   const hero=words[602072>>2];
   if(heap[395918]||!hero)return 0;
   if(heap[957348])return 7;
   const rank=heap[395919]?heap[hero+16187]:0;
   return (heap[hero+16398]&7)|(rank>=20?7:rank>=15?3:rank>=10?1:0)
 }
 const kernel=[.061,.244,.39,.244,.061];
 function field(input,out){
   const dist=new Float32Array(12544);
   for(let x=2;x<110;x++)for(let y=2;y<110;y++){
     const k=x*112+y,p=input[k];let d=6;
     for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(input[k+i*112+j]!==p)d=Math.min(d,i*i+j*j);
     dist[k]=(p?1:-1)*(Math.sqrt(d)-.5)
   }
   for(let x=3;x<109;x++)for(let y=3;y<109;y++){
     const k=x*112+y;let sum=0;
     for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)sum+=dist[k+i*112+j]*kernel[i+2]*kernel[j+2];
     out[k]=input[k]?Math.max(.12,sum):Math.min(-.12,sum)
   }
 }
 function town(){
   coast.clear();bridges.length=0;gates=townGates();built=true;epoch++;const wet=new Uint8Array(12544);
   shoreTile.fill(0);
   for(let k=0;k<12544;k++){
     const id=ids[k];mask[k]=water(k)?1:0;
     wet[k]=mask[k]?1:0;
     // Worn edges of the square and the ring around the well have their
     // own IDs, separate from the straight path and its four corners.
     // The central four stones always underlie the well, even after the
     // spring is restored. They remain impassable.
     const square=id>=32&&id<=79||id>=253&&id<=260||id===1256||id===1257||id>=1123&&id<=1130;
     const track=id>=80&&id<=103||id>=1118&&id<=1122;
     const entry=k>=24*112+29&&k<=26*112+39&&k%112>=29&&k%112<=39;
     woods[k]=!mask[k]&&(square||active(k)&&(track||entry))?1:0
   }
   // At a change of course consecutive two-cell channels sometimes
   // meet only at a vertex. Let water fill that vertex on the slope.
   // No solid flag or collision centre is changed.
   for(let x=4;x<108;x++)for(let y=4;y<108;y++){
     const k=x*112+y;
     if(mask[k]||!bankTile(ids[k]))continue;
     for(const a of [112,-112])for(const b of [1,-1]){
       if(mask[k+a]&&mask[k+b]&&!mask[k+a+b])wet[k]=1
     }
   }
   // The bridge is a distinct two-tile pair. Water touching a patch of
   // grass on two sides (elbows, islands and coves) is not a crossing.
   for(let k=112;k<12544-112;k++){
     if(ids[k]!==311||ids[k+112]!==312||!active(k)||!active(k+112))continue;
     const i=k/112|0,j=k%112;
     if(!j||j===111||!wet[k-1]||!wet[k+1]||!wet[k+111]||!wet[k+113])continue;
     bridges.push({x:(i+.5-j)*32,y:(i+.5+j)*16,seed:roll(i,j)});
     // Deck over flowing water. The walking flags themselves stay dry.
     for(const n of [k,k+112]){mask[n]=2;wet[n]=1;woods[n]=0}
   }
   field(wet,river);field(woods,road);
   for(let x=4;x<108;x++)for(let y=4;y<108;y++){
     const k=x*112+y;
     if(river[k]>-1.28||road[k]>-.98)shoreTile[k]=1
   }
 }
 function cubic(a,b,c,d,t){
   return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
 }
 function line(f,k,s){return cubic(f[k-112],f[k],f[k+112],f[k+224],s)}
 function sample(f,k,u,v){
   if(u<0){k-=112;u++}if(v<0){k--;v++}
   return cubic(line(f,k-1,u),line(f,k,u),line(f,k+1,u),line(f,k+2,u),v)
 }
 function shoreline(x,y,k,seed){
   let f=coast.get(k);
   if(f)return f;
   const px=floor[0][seed%12].px.slice(),spark=[];

   for(let j=0;j<32;j++)for(let i=0;i<64;i++){
     const q=j*64+i;if(!px[q])continue;
     const X=(x-y)*32+i+4096,Y=(x+y)*16+j;
     const u=(i-31.5)/64+(j-15.5)/32,v=(j-15.5)/32-(i-31.5)/64;
     const n=roll(X,Y),b=roll(X>>2,Y>>1),grain=b%3;
     const ripple=Math.sin(.19*Y+.041*X)+.65*Math.sin(.087*X-.128*Y);
     const bank=sample(river,k,u,v)+.023*ripple+.007*(grain-1);
     const trail=sample(road,k,u,v)+.033*ripple+.011*(grain-1);
     let c=px[q];
     if(bank>=0){
       const wave=sinWave(X,Y),depth=Math.min(1,bank*1.46);
       c=Math.round(68+5.3*depth+wave+grain*.3);
       if(bank<.04)c=ripple>.1?64:66;
       else if(bank<.11)c=67+grain;
       else if(bank<.23&&b%7===0)c=69;
       if(bank>.055&&roll((X+((Y*11)%33))>>3,Y)%26===0&&X%8<6)spark.push(q,c,(Y*3+(X>>3))&15);
     }else if(bank>-.055)c=bank>-.022?44+(b&1):40+grain;
     else if(bank>-.18){
       c=grain===0?42:38+(n%3);
       if(b%5===0)c=5+(n%4);
       if(Math.abs(bank+.15)<.017)c=41
     }else if(bank>-.24)c=bank<-.22?52+(n%3):58+grain;
     else if(trail>-.095){
       const grain2=roll(X>>3,Y>>2);
       c=trail<-.018?42+grain%2:trail<.03?38+grain:37+grain2%3+(n%5===0?1:0);
       if(n%47===0)c=trail>.07?36:53;
       if(grain2%11===0&&Y%4===1)c=41;
       if(trail<.02&&b%3===0)c=55+grain;
     }
     px[q]=c
   }
   f={px,w:64,h:32,spark};coast.set(k,f);return f
 }
 function sinWave(x,y){return .47*Math.sin(.026*x+.25*y)+.56*Math.sin(.077*x-.32*y)}
 function brighten(f){
   for(let i=0;i<f.spark.length;i+=3){
     const a=(f.spark[i+2]+flood)&15;
     f.px[f.spark[i]]=a<3?65+a:a<6?69:f.spark[i+1]
   }
   return f
 }
 // Continuous stone edges. A thin run follows the blocked tile centres.
 // Broad structures get a raised plinth on their walkable sides. Endpoints
 // meet on shared half-tiles, so diagonal stretches and corners stay closed.
 const masonry=new Map();
 const axis=[112,-1,-112,1];
 const masonryCell=k=>k>=0&&k<12544&&!active(k)&&ids[k]>=1049&&ids[k]<=1117;
 function wallPiece(bits,height,seed,rich){
   const key=bits*4096+height*64+seed*2+Number(rich);
   if(masonry.has(key))return masonry.get(key);
   const w=66,h=height+43,px=new Uint8Array(w*h),mid=h-19;
   function plot(x,y,c){if(x>=0&&x<w&&y>=0&&y<h)px[y*w+x]=c}
   function span(x0,y0,dx,dy,n,height){
     const shade=dx*dy>0?2:0;
     for(let t=0;t<=n;t++){
       const x=x0+dx*t,y=y0+Math.round(dy*t*.5),a=(x0+dx*t+16*seed);
       for(let b=-4;b<=4;b++){
         plot(x,y+b+2,b<3?60:58);
       }
       for(let j=0;j<height;j++){
         const v=height-j;
         const col=(a+(Math.floor(v/6)%2)*8)&15,r=roll(a>>4,Math.floor(v/6)+seed);
         let ink=6+shade+r%3;
         if(v%6===0||col===0)ink=12+shade;
         else if(v%6===1||col===1)ink-=2;
         else if(v%6===5||col===15)ink++;
         if(j===0)ink=13;
         if(j<3&&roll(a,seed)%4)ink=58+j;
         if(j>=height-4)ink=[13,8+shade,5+shade,3+shade][j-height+4];
         plot(x,y-j,ink)
       }
       const moss=roll(a>>2,seed)%7;
       for(let j=-3;j<2;j++){
         const c=(a&15)===0?9:j===-3?2:j===1?6:3+(roll(a>>3,seed)%3);
         plot(x,y-height+j,moss<2&&j<1?51+((a+j)&3):c)
       }
       if(moss===0)for(let j=0;j<3+roll(a,seed)%6;j++)plot(x,y-height+j,54+((j+a)&3));
     }
   }
   // Isometric runs first, then visible front courses.
   if(bits&4)span(33,mid,-1,-1,16,height);
   if(bits&2)span(33,mid,1,-1,16,height);
   if(bits&8)span(33,mid,-1,1,16,height);
   if(bits&1)span(33,mid,1,1,16,height);
   if(bits&64)span(1,mid,1,-1,32,height);
   if(bits&32)span(33,mid-16,1,1,32,height);
   if(bits&128)span(1,mid,1,1,32,height);
   if(bits&16)span(33,mid+16,1,-1,32,height);
   if(!(bits&240)&&((bits!==5&&bits!==10)||rich)){
     for(let u=-6;u<=6;u++){
       const off=Math.floor(-Math.abs(u)/2);
       for(let j=-4;j<=height+7;j++){
         const c=j>=height+5?4+Math.abs(u)%2:j===height+4?7:j===height+3?10:j===height+2?35:
           j<1?12:j%6===0?10:j%6===1?4:5+(u>0?2:0)+(u+6)%2;
         plot(33+u,mid+3+off-j,c);
       }
     }
   }
   const frame={w,h,px};masonry.set(key,frame);return frame
 }
 function enclosure(x,y,tx,ty,k,seed){
   if(!masonryCell(k))return;
   const neighbours=axis.map(n=>masonryCell(k+n));
   let bits=0;
   for(let d=0;d<4;d++)if(neighbours[d])bits|=1<<d;
   if(!bits)return;
   const f=wallPiece(bits,29,seed%6,false);
   paint(f,tx-1,ty+2-f.h)
 }
 function touching(k){
   let l=15;
   for(const n of axis)if(active(k+n))l=Math.min(l,lights[k+n]);
   return l
 }

 let heap,words,ids,flags,lights,stride,base,w,h,px,py;
 function active(k){return k>=0&&k<12544&&!(flags[ids[k]]&1)}
 // The fork at the eastern confluence uses a separate bank family.
 function bankTile(id){return id>=261&&id<=364||id>=1157&&id<=1164}
 function water(k){return bankTile(ids[k])&&!active(k)}
 function paint(f,x,y,l=0,L=0,R=f.w){
   const first=Math.max(L,-x),last=Math.min(R,w-x),end=Math.min(f.h,h-y);
   if(first>=last||y>=h||end<=0||l>=15)return;
   const src=f.px,table=shadow[l];
   for(let j=Math.max(0,-y);j<end;j++){
     let a=base+(y+j)*stride+x,b=f.w*j;
     for(let i=first;i<last;i++){let c=src[b+i];if(c)heap[a+i]=table[c]}
   }
 }
 function ground(out,t,p,z,hd=false){
   heap=get();words=new Int32Array(heap.buffer);
   ids=new Uint16Array(heap.buffer,726640,12544);flags=heap.subarray(724976,726640);lights=heap.subarray(808400,820944);
   const o=out>>2,s=words[o]>>2,ox=words[o+1],oy=words[o+2];
   w=words[o+3];h=words[o+4];stride=words[s+4];base=words[s+5]+oy*stride+ox;
   if(!s||ox<0||oy<0||w<=0||h<=0||ox+w>words[s+2]||oy+h>words[s+3]||stride<ox+w||base<=0||base+(h-1)*stride+w>heap.length){w=0;return}
   const plate=hd&&z>=0&&z<=4;
   for(let j=0;j<h;j++)heap.fill(plate?14:0,base+j*stride,base+j*stride+w);
   px=words[726368>>2];py=words[726372>>2];
   if(!z&&(!built||gates!==townGates()))town();else if(z)built=false;
   flood=Math.floor(performance.now()/102);
   const x0=words[t>>2],y0=words[(t>>2)+1],sx=words[p>>2],sy=words[(p>>2)+1];
   if(plate){
     return {z,lights,left:sx+32-32*(x0-y0),top:sy-15-16*(x0+y0),river,road,ids,mask,active,masonryCell,roll,sample,px,py,epoch,gates,bridges}
   }
   for(let a=Math.ceil(-sy/16);a*16+sy<h+32;a++){
     const ty=sy+16*a;
     for(let b=Math.ceil((-sx-63)/32);b*32+sx<w;b++){
       if((a+b)&1)continue;
       const x=x0+((a+b)>>1),y=y0+((a-b)>>1),k=x*112+y;
       if(x<0||y<0||x>=112||y>=112||lights[k]>=15&&z)continue;
       const seed=roll(x,y),piece=ids[k];let type=z;
       if(!z&&shoreTile[k]){
         paint(brighten(shoreline(x,y,k,seed)),sx+b*32,ty-31);continue
       }
       if(!z)type=0;
       else if(z===1&&(y%9===0||y%13===7))type=7;
       paint(floor[type][seed%12],sx+b*32,ty-31,z?lights[k]:0);
     }
   }
 }
 const upper=[null,128,266,170,82],lower=[null,114,270,167,119],warp=[null,-1,558,548,421];
 const dec=[[],['post','lode','flame','cart'],['tank','wheel','valve','spring'],['quartz','caps','geode','column'],['oven','basalt','engine','anvil']];
 function terrain(out,t,p,l,z){
   if(!w||!words||z>4)return;
   const x=words[t>>2],y=words[(t>>2)+1],tx=words[p>>2],ty=words[(p>>2)+1],k=x*112+y,seed=roll(x,y),piece=ids[k];
   const prop=(name,shade=0,dx=0,dy=0)=>{const f=art[name];paint(f,tx+32-(f.w>>1)+dx,ty-f.h+dy,shade)};
   if(!z){
     const chunks=buildings.get(k);
     if(chunks)for(const {f,left,dy} of chunks)paint(f,tx+left,ty-f.h+dy,0,Math.max(0,-left),Math.min(f.w,64-left));
     if(piece===179||piece===212)prop(['oak','fir','maple','oak2','hollow'][seed%5],0,0,5);
     else if(!active(k)&&(piece===167||piece===130||piece===156))prop(['maple','oak2','fir'][seed%3],0,0,5);
     else if(!active(k)&&piece>=219&&piece<=233)prop('rock');
     else if(!active(k)&&!mask[k])enclosure(x,y,tx,ty,k,seed);
     
     return;
   }
   if(l>=15){
     if(active(k))return;
     const edge=touching(k);
     if(edge>=15)return;
     // Silhouette only on the edge of a lit tile, never reveal a room in fog.
     l=Math.min(13,edge+4)
   }
   if(piece===upper[z]||piece===lower[z]||piece===warp[z]){
     prop(piece===warp[z]?'arch':piece===lower[z]?'down':z===1?'up':z===3?'grotto':'gate',Math.min(9,l),0,0);return;
   }
   if(active(k))return;
   const rear=active(k+112)||active(k+1),front=active(k-112)||active(k-1);
   if(!rear&&!front){
     const mass=walls[z][1][seed%5];
     paint(mass,tx,ty-mass.h+1,Math.min(14,l+4));return
   }
   const depth=x+y-px-py;
   const cut=front&&depth>0&&depth<=4&&Math.abs(x-y-px+py)<2;
   const f=walls[z][cut?0:!rear||z===3?1:2][seed%5];
   paint(f,tx,ty-f.h+1,Math.min(14,l+1));
   if(l<12&&!cut&&(seed%5===1||z===1&&(x+y)%3===0))prop(dec[z][(seed>>>5)&3],l,0,-5);
   else if(l<12&&!cut&&z===1&&(x+y)%3===1)prop('post',l,0,-7);
 }
 function surface(){const k=px*112+py;return mask[k]===2?'wood':woods[k]?'dirt':'grass'}
 // Ambience follows the cells used to draw the visible map. No guessed
 // creek near a well, and no planks underfoot on a smooth grassy bank.
 let listener=-1,lastMap=-1,air={};
 function around(){
   const k=px*112+py;
   if(listener===k&&lastMap===epoch)return air;
   listener=k;lastMap=epoch;
   let total=0,side=0,water=0,treePan=0,trees=0;
   for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
     const at=k+112*i+j,d=Math.hypot(i,j);
     if(at<0||at>=mask.length||d>6)continue;
     if(mask[at]){
       const weight=(1-d/6)**2;
       total+=weight;side+=weight*(i-j)/6;
       water=Math.max(water,1-d/6)
     }
     if([130,156,167,179,212].includes(ids[at])&&!active(at)&&d<4.8){
       treePan+=(i-j)/7;trees++
     }
   }
   return air={trees,treePan:trees?treePan/trees:0,water:Math.sqrt(water),
      pan:total?Math.max(-.75,Math.min(.75,side/total)):0}
 }
 return {ground,terrain,surface,around};
}
