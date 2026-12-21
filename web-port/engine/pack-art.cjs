// Pack the original transparent sheets into regular web atlases. The engine
// addresses each sprite by occupied bounds to keep feet and equipment aligned.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const source=process.argv[2],assets=path.join(__dirname,'../public/art');
const out=path.join(__dirname,'../public/classic/mirror/hd');
const files={
  "inv": "exec-38ac842d-0c68-4dee-86b6-8f6c6d97964c.png",
  "gear": "exec-83f3e2a0-3cb7-4196-86b6-7d88960135da.png",
  "loot": "exec-e461aa0d-023e-45ac-a62d-d45615a262d8.png",
  "hero": "exec-c706c5de-6fa7-4514-9d98-cd7b7ccab65b.png",
  "torso": "exec-6ed73763-5fae-42a0-bd43-8cffda4bf4d8.png",
  "monster": "exec-9851f4fd-d015-43b2-9e65-c7f595423418.png",
  "monsterClean": "exec-f0b62a04-dcc9-4a75-96a2-21e249557310.png",
  "rearA": "exec-a60eae71-864a-401c-914b-ccba4b3732e6.png",
  "rearB": "exec-f1a8359b-027d-47ea-b9af-fbe16de135bd.png",
  "strikeClean": "exec-5f229af7-7771-458d-9034-30fc342cd98a.png",
  "strikeB": "exec-d6700c6c-c81a-4310-a724-831de33ead42.png"
};
const map={};
async function pack(name,src,cols,rows,size){
  const {data,info:{width:w,height:h}}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const sprites=[],cut=[];
  for(let n=0;n<cols*rows;n++){
    const a=n%cols,b=Math.floor(n/cols),cw=w/cols,ch=h/rows;
    let left=Math.round(a*cw),top=Math.round(b*ch),right=Math.round((a+1)*cw),bottom=Math.round((b+1)*ch);
    // Generated sheets have a few pixels of registration error. Use the
    // quietest gap in each row/column rather than bisect an extremity.
    function split(p,primary){
      const len=primary?w:h;
      if(p<=0||p>=len)return p;
      const from=primary?top:left,end=primary?bottom:right;
      let best=Infinity,sep=p;
      const delta=name==='arches'?66:32;
      for(let u=p-delta;u<=p+delta;u++){
        let count=Math.abs(u-p)*.15;
        for(let v=from+4;v<end-4;v++)if(data[4*(primary?v*w+u:u*w+v)+3]>96)count++;
        if(count<best){best=count;sep=u}
      }
      return sep;
    }
    left=split(left,true);right=split(right,true);top=split(top,false);bottom=split(bottom,false);
    let x0=w,x1=0,y0=h,y1=0;
    const width=right-left,height=bottom-top;
    const buf=Buffer.alloc(width*height*4);
    // Keep the principal connected contour, excluding adjacent stray pixels.
    const visited=new Uint8Array(width*height),work=new Int32Array(width*height);
    const islands=[];
    for(let k=0;k<visited.length;k++){
      if(visited[k])continue;
      let head=0,end=1;visited[k]=1;work[0]=k;
      while(head<end){
        const j=work[head++],x=j%width,y=Math.floor(j/width);
        if(data[4*((top+y)*w+left+x)+3]<104)continue;
        for(const next of [j-1,j+1,j-width,j+width]){
          if(next<0||next>=visited.length||visited[next]||Math.abs(next%width-x)>1)continue;
          visited[next]=1;work[end++]=next;
        }
      }
      if(end>48)islands.push(work.slice(0,end));
    }
    const largest=Math.max(...islands.map(c=>c.length));
    for(const island of islands){
      if(island.length<largest*.016)continue;
      for(const k of island){
        const x=k%width,y=Math.floor(k/width),i=((top+y)*w+left+x)*4;
        if(data[i+3]<47)continue;
        buf.writeUInt32LE(data.readUInt32LE(i),k*4);
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      }
    }
    if(x1-x0<cw*.18||y1-y0<ch*.17)throw Error('Check sprite '+name+' '+n);
    const pic=await sharp(buf,{raw:{width,height,channels:4}})
      .extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1})
      .resize({width:size-6,height:size-6,fit:'inside',withoutEnlargement:true})
      .png().toBuffer({resolveWithObject:true});
    const X=a*size+3,Y=b*size+3;
    sprites.push({input:pic.data,left:X,top:Y});
    cut.push([X,Y,pic.info.width,pic.info.height]);
  }
  await sharp({create:{width:size*cols,height:size*rows,channels:4,background:'#00000000'}})
    .composite(sprites).webp({quality:94,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,name+'.webp'));
  map[name]=cut;
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 await sharp(path.join(source,files.inv)).resize(1280).webp({quality:94}).toFile(path.join(out,'armoire.webp'));
 for(const [key,src] of Object.entries(files)){
   if(key==='inv')continue;
   const strip=key==='torso'||key==='hero';
   await pack(key,path.join(source,src),strip?5:4,strip?1:4,strip?224:192);
 }
 await pack('villageHD',path.join(source,'exec-17dcb2c5-0352-4ecb-9401-716b7f58e47e.png'),2,2,630);
 await pack('cottages',path.join(source,'exec-999ab46a-75bf-44b7-a66b-19241b82d8ca.png'),2,2,630);
 await pack('orchard',path.join(source,'exec-cd5b7473-5a79-4d69-add2-7eb1d1ae15f8.png'),3,3,344);
 await pack('mineGear',path.join(assets,'pit.webp'),4,3,250);
 await pack('locals',path.join(assets,'locals.webp'),4,3,208);
 await pack('props',path.join(assets,'props.webp'),3,3,180);
 // An asymmetric sheet: globes are circular; the sculpted supports are taller.
 const crest=sharp(path.join(source,'exec-0c8c1834-f947-4bb4-b761-d351197e28c6.png'));
 const pieces=[[77,6,466,499],[701,6,470,499],[52,512,523,736],[673,512,529,736]];
 const objects=[];
 map.metalwork=[];
 for(let i=0;i<pieces.length;i++){
   const [left,top,width,height]=pieces[i],pic=await crest.clone().extract({left,top,width,height}).resize({width:322,height:390,fit:'inside'}).png().toBuffer({resolveWithObject:true});
   const x=4+330*(i%2),y=3+358*(i>>1);
   objects.push({input:pic.data,left:x,top:y});map.metalwork.push([x,y,pic.info.width,pic.info.height])
 }
 await sharp({create:{width:660,height:755,channels:4,background:'#00000000'}}).composite(objects).webp({quality:95,alphaQuality:100}).toFile(path.join(out,'metalwork.webp'));
 await sharp(path.join(source,'exec-ea75887f-53da-4cf1-b974-63cd09ec0ec0.png')).resize(1024).webp({quality:92}).toFile(path.join(out,'meadow.webp'));
 map.meadow=[[0,0,1024,1024]];
 await sharp(path.join(source,'exec-2363be02-daf9-4d3f-bb40-9e9480ca58cc.png')).webp({quality:94,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,'foundry.webp'));
 map.foundry=[[0,0,1536,1024]];
 for(const [key,input] of Object.entries({
  "floorWood": "exec-64ffa7cb-494a-45e1-8cf2-c0911f0ce4aa.png",
  "floorStone": "exec-f22ce282-9337-4202-a0e2-7835120ed737.png",
  "chapterTown": "exec-1b6a19a9-229f-4782-b708-91c938b98734.png",
  "chapterMine": "exec-d99e9feb-3956-49cd-ab5f-edeb123c9804.png",
  "chapterWater": "exec-77418e6f-b0db-4c59-af0f-eb57bae9dfb0.png",
  "chapterCrystal": "exec-a888b56b-34c4-4b20-a71a-33c5503788c9.png",
  "chapterForge": "exec-855985b0-60a9-492e-bdbc-2a0a63cf4231.png"
})){
   const result=await sharp(path.join(source,input)).webp({quality:90,smartSubsample:true}).toFile(path.join(out,key+'.webp'));
   map[key]=[[0,0,result.width,result.height]]
 }
 await pack('caches',path.join(source,'exec-2f86b769-d714-4828-9f09-08aa3e8f2933.png'),4,4,256);
 await pack('wildflower',path.join(source,'exec-cdad91ba-6c30-43d8-a077-9324b3ab8b8b.png'),4,4,172);
 await pack('mineProps',path.join(source,'exec-52d6d425-2f4d-4c28-a6f9-64246aae3a25.png'),4,4,256);
 await pack('grove',path.join(source,'exec-964aec75-15bd-4736-be11-ae5595c54383.png'),3,3,377);
 await pack('arches',path.join(source,'exec-c6045b6b-d9dc-4164-820a-74a6b965dff3.png'),3,3,372);
 await pack('granite',path.join(source,'exec-e9a5710b-ace6-463e-9b38-caa3a2e18004.png'),3,3,291);
 await pack('repose',path.join(source,'exec-6ae4b8bb-edb4-4307-b020-b6455cae33d5.png'),1,1,501);
 await pack('gatehouse',path.join(source,'exec-7c7e06c5-2204-47b8-b4f6-3a461059f162.png'),2,2,470);
 await pack('portraits',path.join(source,'exec-8d2f9cc2-2c88-490d-8cb3-e263e9abfbcd.png'),2,2,384);
 await pack('sigils',path.join(source,'exec-551a8906-79b2-4db0-b8cc-ed44ba5bc9b7.png'),4,4,194);
 await pack('charms',path.join(source,'exec-c0c4244e-febd-44aa-89bd-fa4e5450f94b.png'),4,4,194);
 await pack('sparks',path.join(source,'exec-be367d84-f5b1-42bc-9533-9b95b8a3e46a.png'),4,4,194);
 {
   const res=await sharp(path.join(source,'exec-505bb3d2-4514-4952-b2a1-3ad7c043827d.png')).webp({quality:94,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,'hostelry.webp'));
   map.hostelry=[[0,0,res.width,res.height]];
 }
 {
   const res=await sharp(path.join(source,'exec-926b956a-8ea0-4acc-a593-47bec910894a.png')).webp({quality:94,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,'smithy.webp'));
   map.smithy=[[0,0,res.width,res.height]];
 }
 await pack('shallows',path.join(source,'exec-10f15b29-741f-4546-bd99-fb6c83388048.png'),4,4,98);
 {
   const res=await sharp(path.join(source,'exec-54da52c8-32c9-411f-9123-3d6b6eba3e6e.png')).webp({quality:94,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,'handbook.webp'));
   map.handbook=[[0,0,res.width,res.height]];
 }
 {
   const res=await sharp(path.join(source,'exec-a36fd41d-c8f8-4ad7-a9aa-5dd861423278.png')).resize(768,512).webp({quality:92,smartSubsample:true}).toFile(path.join(out,'fieldstone.webp'));
   map.fieldstone=[[0,0,res.width,res.height]];
 }
 fs.writeFileSync(path.join(out,'sheets.json'),JSON.stringify(map,null,0)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
