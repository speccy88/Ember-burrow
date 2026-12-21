// DevilutionX 21cf1124. All source palettes stay in engine memory. Only
// recognized game levels are remapped on the way to SDL_SetPaletteColors.
function MirrorPalette(getHeap, arena, palette) {
  const logical=1004224, system=1005248, palettePtr=1004196;
  const levels=new Map();
  for (const [hash,data,cycle] of (globalThis.EmberPaletteRows || [])) {
    levels.set(hash,{colors:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),cycle});
  }
  const lut=new Int16Array(256);
  function fingerprint(h,start,end) {
    let v=2166136261;
    for(let i=logical+4*start;i<logical+4*end;i+=4) {
      v=Math.imul(v^h[i],16777619);
      v=Math.imul(v^h[i+1],16777619);
      v=Math.imul(v^h[i+2],16777619);
    }
    return v>>>0;
  }
  function paletteOf(h) {
    return new DataView(h.buffer,h.byteOffset,h.byteLength).getUint32(palettePtr,true);
  }
  function substitute(p,src,first,n) {
    if (!p || !arena || src!==system+first*4 || first<0 || n<=0 || first+n>256) return src;
    const h=getHeap();
    if(!h || arena+1024>h.length || paletteOf(h)!==p) return src;
    const level=levels.get(fingerprint(h,32,256));
    if(!level)return src;
    // Follow cave palette animations and preserve gamma, fades and blackouts.
    lut.fill(-1); lut[0]=0;
    for(let i=0;i<1024;i+=4) {
      for(let c=0;c<3;c++)lut[h[logical+i+c]]=h[system+i+c];
    }
    if(lut[255]<0)lut[255]=lut[254]<0?255:lut[254];
    let prev=0;
    for(let next=1;next<256;next++) {
      if(lut[next]<0)continue;
      for(let j=prev+1;j<next;j++)lut[j]=Math.round(lut[prev]+(lut[next]-lut[prev])*(j-prev)/(next-prev));
      prev=next;
    }
    const colors=palette||level.colors;
    for(let i=first;i<first+n;i++){
      const k=3*i,dest=arena+4*i;
      h[dest]=lut[colors[k]]; h[dest+1]=lut[colors[k+1]]; h[dest+2]=lut[colors[k+2]];
      h[dest+3]=h[system+4*i+3];
    }
    return arena+4*first;
  }
  // Call once after changing the light flag. The exported, hooked fn2693
  // chooses the current world and invalidates the SDL blit cache by version.
  substitute.refresh=function(setColors) {
    const h=getHeap();
    if(!h || h.length<system+1024 || !levels.has(fingerprint(h,32,256)))return false;
    const p=paletteOf(h);
    if(!p || p+16>h.length || !setColors)return false;
    const v=new DataView(h.buffer,h.byteOffset,h.byteLength);
    if(v.getUint32(p,true)!==256 || !v.getUint32(p+4,true))return false;
    return setColors(p,system,0,256)===0;
  };
  return substitute;
}
