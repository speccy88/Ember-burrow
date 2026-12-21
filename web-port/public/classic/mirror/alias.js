// Presentation-only rename layer for DevilutionX DrawString. A view is two
// LE 32-bit words: const char* and UTF-8 byte count. Neither a save nor an
// engine string is modified. The provided arena is reserved by the host once.
// A translated item can survive a language change for one or more native
// frames. Parse whole names in either order, never arbitrary fragments of a
// sentence. Only rendered text is affected, never item identities or rolls.
function EmberGearNames(terms,exact,fold,english){
  const en=new Map(),fr=new Map(),prefix=new Map(),suffix=new Map();
  const ep=new Map(),es=new Map();
  for(const [name,trad] of terms.base){
    const local=exact.get(fold(name))||(english?name:trad);
    en.set(fold(name),local);fr.set(fold(trad),local);
  }
  const title=s=>s.replace(/^(the )?([a-z])/,(_,article,first)=>(article||'')+first.toUpperCase());
  for(const group of ['prefix','suffix']){
    const first=group==='prefix';
    for(const [key,trad,lightEn,lightFr] of terms[group]){
      const out=english?(lightEn||(first?key:title(key)).replaceAll("'","’")):
        (lightFr||fold(trad).replaceAll("'","’"));
      (first?ep:es).set(fold(key),out);
      (first?prefix:suffix).set(fold(trad),out);
    }
  }
  function describe(base,before,after){
    if(english)return (before?before+' ':'')+base+(after?' of '+after:'');
    return base+(before?' '+before:'')+(after?' '+after:'');
  }
  function describeStaff(staff,adj){
    if(english)return adj+' '+staff;
    const split=staff.indexOf(' · ');
    return split===-1?staff+' '+adj:staff.slice(0,split)+' '+adj+staff.slice(split);
  }
  return function gear(label){
    const name=fold(label.trim());
    const space=name.indexOf(' ');
    if(space<1||name.length>170)return;
    const before=ep.get(name.slice(0,space)),rest=before?name.slice(space+1):name;
    const of=rest.indexOf(' of ');
    if(before||of>0){
      const base=en.get(of<0?rest:rest.slice(0,of));
      const after=of<0?undefined:es.get(rest.slice(of+4));
      // Spell staves already have complete bilingual labels, including the
      // spell. Keep an additional affix on the correct side of the weapon.
      if(before&&base&&of>0&&rest.slice(0,of).endsWith('staff')&&exact.has(rest)&&!label.endsWith(' of lightning')){
        const staff=exact.get(rest);
        return describeStaff(staff,before);
      }
      if(base&&(of<0||after))return describe(base,before,after);
    }
    // Longest base first ("Bâton long" before "Bâton"). All words in the
    // rest of the string have to be accounted for before replacing it.
    for(let p=name.lastIndexOf(' ');p>0;p=name.lastIndexOf(' ',p-1)){
      const stem=name.slice(0,p),base=fr.get(stem);
      if(!base)continue;
      const tail=name.slice(p+1);
      if(prefix.has(tail))return describe(base,prefix.get(tail));
      if(suffix.has(tail))return describe(base,null,suffix.get(tail));
      const dash=tail.indexOf(' – ');
      if(dash>0&&stem.startsWith('bâton')&&prefix.has(tail.slice(0,dash))){
        const staff=exact.get(stem+tail.slice(dash)),adj=prefix.get(tail.slice(0,dash));
        if(staff)return describeStaff(staff,adj);
      }
      for(let i=tail.indexOf(' ');i>0;i=tail.indexOf(' ',i+1)){
        const a=prefix.get(tail.slice(0,i)),b=suffix.get(tail.slice(i+1));
        if(a&&b)return describe(base,a,b);
      }
    }
  };
}

function MirrorAliases(records, getHeap, base, bytes=32768, english=false) {

  if (!base || bytes < 2048 || !Array.isArray(records)) return p=>p;
  const exact=new Map(), encoder=new TextEncoder(), decoder=new TextDecoder();
  const fold=s=>s.normalize('NFC').replaceAll('’',"'").toLowerCase();
  for(const [key,value] of records){
    if(typeof key==='string' && key && typeof value==='string' && value) exact.set(fold(key),value);
  }
  const gear=EmberGearNames(EmberItemTerms,exact,fold,english);
  const tokens=[...exact.keys()].filter(k=>k.trim().length>=4&&!/[{}\n\d]/.test(k)&&!['done','back','fait','hell','town','maze',"d'or"].includes(k))
    .sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const names=tokens.length ? new RegExp("(^|[^\\p{L}\\p{N}])("+tokens.join('|')+")(?![\\p{L}\\p{N}])",'giu'):null;
  // In this engine "Staff of Lightning" contains a spell and "Staff of
  // lightning" is an item modifier. The original case distinguishes them.
  const fixed=text=>text.endsWith('Staff of lightning')?undefined:exact.get(fold(text));
  // Match the whole affix before shorter class or quest names. This path
  // serves both the one-line HUD and the first line of an item tooltip.
  function caption(text){
    const direct=fixed(text);
    if(direct||!names)return direct||text;
    const item=gear(text);
    if(item)return text.replace(text.trim(),()=>item);
    let changed=false;
    const result=text.replaceAll('’',"'").replace(names,(match,prefix,key)=>{
      const id=fold(key);
      // Standalone "de Foudre" is a spell. On an item it is a modifier.
      const label=id==='de foudre'?(english?'of Lightning':'de foudre'):exact.get(id);
      if(!label||label===key)return match;
      changed=true;
      return prefix+label;
    });
    return changed?result:text;
  }
  // Localize complete numeric captions while the engine is changing
  // languages. "For" is an attribute only after a numeric requirement.
  function stats(line){
    if(!/\d/.test(line))return line;
    if(english)return line
      .replace(/^(\s*)dégâts\s*:/i,'$1Damage:')
      .replace(/^(\s*)armure\s*:/i,'$1Armor:')
      .replace(/^(\s*)requis\s*:/i,'$1Required:')
      .replace(/\bDur[\u202f\u00a0 ]*[:.]/gi,'Dur:')
      .replace(/(\d)\s+For\b/g,'$1 Str');
    return line
      .replace(/^(\s*)damage:/i,'$1Dégâts :')
      .replace(/^(\s*)armor:/i,'$1Armure :')
      .replace(/^(\s*)required:/i,'$1Requis :')
      .replace(/\bDur:/gi,'Dur :')
      .replace(/(\d)\s+Str\b/g,'$1 For');
  }
  const SIZE=512, slots=Math.floor(bytes/SIZE), used=new Array(slots), cache=new Map();
  let next=0;
  return function aliasView(ptr) {
    if(!ptr) return ptr;
    const heap=getHeap();
    if(!heap || ptr+8>heap.byteLength || ptr<0 || base+bytes>heap.byteLength || (ptr>=base && ptr<base+bytes))return ptr;
    const mem=new DataView(heap.buffer,heap.byteOffset,heap.byteLength);
    const len=mem.getUint32(ptr+4,true), start=mem.getUint32(ptr,true);
    if(!start || len<2 || len>384 || start+len>heap.byteLength) return ptr;
    // Use a copy because TextDecoder does not accept all SharedArrayBuffer views.
    const text=decoder.decode(heap.slice(start,start+len));
    const seen=cache.get(text);
    if(seen!==undefined)return seen||ptr;
    if(cache.size>2048)cache.clear();
    let alias=fixed(text);
    // These introductions may have been word-wrapped to fit the native panel.
    // Keep a readable fallback during transitions and at nonstandard resolutions.
    const intro=text.match(/^(?:(Normal|Nightmare|Hell) Difficulty|Difficulté (Normale|Cauchemar|Enfer))\s+/i);
    if(intro){
      const mode=intro[1]||intro[2];
      const tier=/^normal/i.test(mode)?0:/^(nightmare|cauchemar)/i.test(mode)?1:2;
      alias=(english?['Normal\nFollow the mine rails.\nFind the missing crew.',
        'Hard\nTake a seasoned hero\ninto the tunnels.',
        'Expert\nFace the strongest\nguardians of the depths.']:
        ['Normal\nSuis les rails et retrouve\nles mineurs disparus.',
        'Difficile\nPrépare un héros aguerri\npour les galeries.',
        'Extrême\nAffronte les plus grands\ngardiens des profondeurs.'])[tier];
    }
    // A gold affix can also be a preposition. Match complete prices before
    // looking up item affixes so « pièces d’or » never becomes « pièces Or ».
    const amount=text.match(/^([\d][\d ,.\u00a0\u202f]*)\s+(?:gold pieces?|pièces?\s+(?:d['’]|de\s+)?or)$/i);
    if(amount){
      const n=Number(amount[1].replace(/\D/g,''));
      const count=n.toLocaleString(english?'en-US':'fr-FR');
      alias=count+(english?n===1?' gold piece':' gold pieces':n<2?' pièce d’or':' pièces d’or');
    }
    // Match the complete system message. In particular, a character named
    // "Nightmare" or "Shield" must keep that name across a world change.
    const finish=text.match(/^(?:Player ['’](.+)['’] killed Diablo and left the game!|(?:Le )?[Jj]oueur ['’](.+)['’] a tué Diablo et (?:a )?quitté le jeu\s*!)$/u);
    if(finish){
      const name=finish[1]||finish[2];
      alias=english?name+' defeated the Crucible Dragon and left the game!':name+' a vaincu le Dragon du creuset et a quitté la partie !';
    }
    if(!english&&!alias&&/^Gold:\s*[\d ,.]+$/i.test(text))alias=text.replace(/^Gold:\s*/i,'Or ');
    if(!english&&!alias&&/^Level:\s*\d+$/i.test(text))alias=text.replace(/^Level:\s*/i,'Niveau ');
    if(!alias&&!text.includes('\n')&&!/[{}]/.test(text)){
      const localized=stats(text);
      if(localized!==text)alias=localized;
    }
    // Free-form sentences can contain "sharp", "sound", "for" or "or"
    // in their ordinary sense. Only compose fragments of item captions.
    if(!alias && names && !/[{}\n\r!?…]|[.][\s]*$/.test(text) && text.length<=160){
      alias=caption(text);
    }
    if(!alias&&text.includes('\n')&&!/[{}]/.test(text)){
      // Inventory tooltips carry a display name and rolled statistics
      // in a single view. Only change the name and stat captions.
      const lines=text.split('\n');
      const title=lines[0].trim(),name=caption(title);
      if(name!==title)lines[0]=lines[0].replace(title,name);
      for(let i=1;i<lines.length;i++)lines[i]=stats(lines[i]);
      alias=lines.join('\n');
    }
    if(!alias || alias===text){cache.set(text,0);return ptr}
    const converted=encoder.encode(alias);
    if(converted.length+9>SIZE){cache.set(text,0);return ptr}
    const slot=next++%slots, view=base+slot*SIZE;
    cache.delete(used[slot]);used[slot]=text;
    mem.setUint32(view,view+8,true);
    mem.setUint32(view+4,converted.length,true);
    heap.set(converted,view+8);
    heap[view+8+converted.length]=0;
    cache.set(text,view);
    return view;
  };
}
