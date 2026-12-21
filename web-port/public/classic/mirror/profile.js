// Merge only the language key. Leave controls, progress and character slots alone.
function EmberLanguageProfile(text, code='fr') {
  const setting='Code='+(code==='en'?'en':'fr');
  const nl=text.includes('\r\n')?'\r\n':'\n';
  if(!text)text=['[Graphics]','Fullscreen=0','Fit to Screen=0','Width=640','Height=480',
    'Hardware Cursor=0','Hardware Cursor For Items=0','[Game]','Pause Game When Window Loses Focus=1',''].join(nl);
  const lines=text.split(/\r?\n/);
  let lang=false,found=false,replaced=false;
  for(let i=0;i<lines.length;i++){
    if(/^\s*\[/.test(lines[i])){
      lang=/^\s*\[Language\]/i.test(lines[i]);
      if(lang)found=true;
      continue;
    }
    if(lang&&/^\s*Code\s*=/i.test(lines[i])){lines[i]=setting;replaced=true}
  }
  if(replaced)return lines.join(nl);
  if(found)lines.splice(lines.findIndex(l=>/^\s*\[Language\]/i.test(l))+1,0,setting);
  else lines.push('[Language]',setting,'');
  return lines.join(nl);
}
function EmberFrenchProfile(text){return EmberLanguageProfile(text,'fr')}

// The pinned runtime uses text and numeric input states. The same
// flags gate HandleTextInputEvent in f1031 (dialogs) and f5931 (in play).
// Read only the flags, never the entered name, password or chat text.
function EmberEditingText(heap){
  return !!heap&&(heap[997768]===1||heap[996204]===1||heap[997028]===1||heap[1011772]===1)
}
// UiEdit for a new hero uses a specific field and length in f3276.
// Exclude password, network and chat fields from the touch keyboard.
function EmberNamingHero(heap,words){
 return !!heap&&heap[997768]===1&&words[997752>>2]===1001484&&words[997756>>2]===15
}

// DrawGoldSplit and DrawGoldWithdraw both run under f5931. Honor the
// number field's own cap, digit count and cursor. Never read arbitrary
// TextInputState buffers (e.g. network login), calculate or move any gold.
function EmberGoldField(heap,words){
 if(!heap||!words||heap.length<1011853)return null;
 const stash=heap[1011772]===1;
 if(!stash&&heap[997028]!==1)return null;
 const addr=stash?1011828:997080,base=addr>>2;
 const start=stash?1011792:997056,caret=stash?1011816:997032;
 const n=words[base+2],cap=words[base+5];
 if(heap[addr+24]!==1||words[base]!==start||words[base+1]!==20||
    words[base+3]!==caret||words[base+4]!==0||cap<0||cap>2147483647||
    n<0||n>20||heap[start+n]!==0)return null;
 let amount='';
 for(let i=start;i<start+n;i++){
   if(heap[i]<48||heap[i]>57)return null;
   amount+=String.fromCharCode(heap[i])
 }
 const index=i=>Math.max(0,Math.min(n,words[(caret>>2)+i]));
 return {stash,cap,amount,cursor:index(0),from:index(1),to:index(2)}
}
