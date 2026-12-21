// Emberburrow recordings and original synthesized voices. See ../../audio/credits.html. No decoded game audio is read here. The engine
// still runs playback clocks, retaining timings for quests and duplicate cues.
function MirrorSound(getHeap,getContext,getLand) {
  const paths=new Map(), playing=new Set(), rendered=new Map();
  let light=false, ctx=null, mix=null, zone=-1, variation=73;
  const score=typeof EmberScore==='function'?EmberScore('../audio/'):null;
  function load(ptr,pathPtr){
    const heap=getHeap();
    if(!ptr||!heap||pathPtr<=0||pathPtr>=heap.length)return;
    let path='';
    for(let i=pathPtr;i<pathPtr+240&&heap[i];i++)path+=String.fromCharCode(heap[i]);
    paths.set(ptr,path.toLowerCase().replaceAll('\\','/').replace(/\.(wav|mp3|ogg)$/,''));
  }
  function mute(){
    score?.suspend();
    for(const source of playing)try{source.stop()}catch{}
    playing.clear();
  }
  function world(on){
    light=!!on;
    if(!light)mute();
  }
  function audio(unlock=false){
    const audioCtx=getContext?.();
    if(!audioCtx||audioCtx.state==='closed')return null;
    if(ctx!==audioCtx){
      ctx=audioCtx;
      mix=ctx.createGain();
      mix.gain.value=.36;
      mix.connect(ctx.destination);
    }
    if(unlock&&ctx.state!=='running')ctx.resume()?.catch(()=>{});
    return ctx;
  }
  // The host supplies the native music stream level. f3066 already rolls
  // the user's FX fader into each one-shot. Apply it to ambience only.
  function update(section,volume,fxLevel,unlock,boss=false){
    if(!light)return;
    zone=section;
    const c=audio(unlock);
    if(!c)return;
    if(!fxLevel&&playing.size){
      for(const src of playing)try{src.stop()}catch{}
      playing.clear();
    }
    const area=zone===0?getLand?.()?.around?.():{};
    score?.update(c,zone,volume*.54,fxLevel,area,boss);
  }
  function ground(){
    return zone===0?getLand?.()?.surface?.()||'grass':zone===1?'wood':zone===4?'metal':'stone';
  }
  function record(path,volume,pan){
    const parts=path.split('/'),name=parts.pop(),kind=parts.pop();
    function hit(key,level,tune=1,choice=-1){
      return score?.cue(key,volume*level,pan,tune,choice);
    }
    if(name.startsWith('walk')){
      const key=ground();
      return hit(key,key==='metal'?.093:key==='wood'?.16:.125,key==='grass'?1.1:1.06);
    }
    if(kind==='monsters'||kind==='narrator'||kind==='towners'||path.includes('monsters/')){
      // Residents and woodland creatures also have individual, wordless voices.
      if(name.startsWith('bsmith'))hit('smith',.11,.95);
      if(name.startsWith('witch'))hit('gem',.062,1.16);
      if(/h[12]$/.test(name))hit('hit',.166,.93);
      return false;
    }
    switch(name){
      case 'titlslct':return hit('accept',.115,.88);
      case 'titlemov':return hit('tap',.066,.95);
      case 'dooropen':return hit('door',.31,.9);
      case 'doorclos':return hit('shut',.29,.96);
      case 'cropen':case 'chest':case 'sarc':
        hit('lever',.19,.91);return hit('coffer',.24,name==='chest'?1.09:.89);
      case 'crclos':return hit('barrel',.2,.95);
      case 'trapdis':return hit('key',.21,1.17);
      case 'lever':case 'trap':return hit('lever',.26);
      case 'repair':return hit('smith',.28);
      case 'gold':return hit('coin',.24);
      case 'readbook':case 'invbook':case 'invscrol':case 'flipscrl':case 'flipbook':return hit('cloth',.18,1.14);
      case 'invsword':case 'invaxe':return hit('draw',.21,1.06);
      case 'invpot':case 'flippot':return hit('flask',.16,name==='invpot'?1.15:.95);
      case 'invring':case 'flipring':return hit('gem',.2,1.13);
      case 'fliprock':case 'invrock':case 'invgrab':return hit('pack',.2);
      case 'flipanvl':case 'invanvl':return hit('iron',.27,.82);
      case 'flipswor':case 'flipaxe':return hit('blade',.17,.87);
      case 'flipshld':case 'invshiel':return hit('parry',.18,.82);
      case 'barrel':case 'barlfire':hit('barrel',.22);hit('woodhit',.26,.9);return false;
      case 'swing':case 'swing2':hit('cloth',.078,1.43);return false;
      case 'cast8':case 'teleport':case 'resur':hit('spell',.135,1.11,1);return false;
      case 'fountain':case 'caldron':case 'puddle':return hit('spell',.17,1.13,0);
      case 'questdon':hit('coins',.16,1.16);return false;
      default:if(kind==='items'&&/^(flip|inv)/.test(name))return hit(/harm|body/.test(name)?'gear':'pack',.19);
    }
    return false;
  }
  function render(path){
    const rate=22050, tau=Math.PI*2;
    let seed=83;
    for(let i=0;i<path.length;i++)seed=(Math.imul(seed,31)+path.charCodeAt(i))>>>0;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
    const pitch=.956+rand()*.088;
    const x=new Float32Array(rate*3);
    let used=0;
    // Linear pitch bend, quadratic decay, small breath or metallic partials.
    function tone(t,d,f,g,a,rise=.003,color=0){
      const start=Math.round(t*rate),n=Math.round(d*rate),attack=rise*rate;
      let angle=0,step=tau*f*pitch/rate,delta=tau*(g-f)*pitch/(n*rate);
      used=Math.max(used,start+n);
      for(let i=0;i<n;i++){
        const decay=1-i/n,amp=a*decay*decay*Math.min(i/attack,1);
        const s=Math.sin(angle);
        x[start+i]+=amp*(s+color*(Math.sin(2.011*angle)+.52*Math.sin(3.028*angle)));
        angle+=step;step+=delta;
      }
    }
    // Difference of low-pass filters for short bursts of sand, cloth, air.
    function air(t,d,a,hi=.4,lo=.05,rise=.008){
      const start=Math.round(t*rate),n=Math.round(d*rate),attack=rise*rate;
      let high=0,low=0;
      used=Math.max(used,start+n);
      for(let i=0;i<n;i++){
        const value=rand()*2-1,decay=1-i/n;
        high+=hi*(value-high);low+=lo*(value-low);
        x[start+i]+=a*(high-low)*decay*decay*Math.min(i/attack,1);
      }
    }
    function gem(t,f,d=.32,a=.29){
      tone(t,d,f,f*.999,a);
      tone(t,d*.6,2.683*f,2.68*f,a*.32);
      tone(t,d*.33,4.15*f,4.14*f,a*.09);
    }
    function knock(t,f=160,a=.55){
      tone(t,.101,f*1.4,f*.64,a,.002,.28);
      air(t,.056,a*.82,.74,.13,.002);
    }
    function chirp(t,f,d=.145,a=.33){
      tone(t,d,f*.82,f*1.14,a,.019,.31);
      tone(t+d*.41,d*.85,f*.96,f*.72,a*.47,.011,.18);
      air(t,d,a*.49,.64,.15,.014);
    }
    const parts=path.split('/'),name=parts.pop(),kind=parts.pop();
    const species=path.startsWith('monsters/')||path.includes('/monsters/')&&kind!=='monsters';
    if(species){
      const hard=/skel|black|golem|magma|mega/.test(kind);
      const big=/diablo|sking|rhino|fat|golem/.test(kind);
      const flying=/bat|sneak|gargoyle|succ/.test(kind);
      const f=(big?110:hard?175:flying?504:/fal|goat/.test(kind)?337:235)*(1+.14*rand());
      const action=name.match(/([ahds])\d$/)?.[1];
      if(action==='d'){
        air(0,.45,.49,.32,.04);
        tone(.012,.41,f*1.35,f*.32,.4,.025,.3);
        knock(.18,hard?180:110,.39);
        gem(.245,f*2,.32,.17);gem(.303,f*3,.35,.112);
      }else if(action==='h'){
        knock(0,hard?290:138,.55);
        tone(.02,.16,f*1.54,f*.83,.31,.008,.31);
        if(hard)gem(.004,790,.157,.2);
        else air(.034,.123,.39,.6,.2);
      }else{
        const special=action==='s';
        air(0,.258,.7,flying?.59:.39,.08,.054);
        chirp(.043,f,big?.31:.192,.39);
        if(special||big)chirp(.208,f*.67,.238,.29);
        if(hard)knock(.098,174,.37);
        if(flying)air(.098,.19,.48,.74,.1,.041);
      }
    }else if(kind==='monsters'||/lvl16int|questdon|^dead$/.test(name)){
      const victory=/questdon|diablod/.test(name);
      const notes=victory?[392,494,587,784]:name==='butcher'?[165,110,156,110]:[147,220,196,147];
      air(0,1,.55,.25,.012,.11);
      notes.forEach((f,i)=>{
        gem(i*.147,f,.84,.31);
        if(!victory)knock(i*.147,82,.44);
      });
      if(!victory)tone(.078,1.08,109,71,.32,.053,.39);
    }else if(kind==='towners'||kind==='narrator'){
      // Short pitched phrases stand in for speech. Each resident has a
      // different voice register, with variation per conversation cue.
      const who=name.replace(/[0-9].*/,'');
      const f=({bmaid:392,bsmith:176,cow:294,deadguy:185,drunk:221,healer:330,pegboy:440,priest:246,storyt:196,tavown:261,witch:349,wound:185})[who]||220;
      if(who==='bsmith')gem(.005,830,.29,.16);
      if(who==='witch')gem(.014,658,.51,.14);
      if(who==='cow'){
        tone(0,.49,428,237,.31,.049,.57);
        tone(.061,.373,362,311,.18,.062,.24);
      }else{
        const bend=rand()<.5?1.125:.89;
        chirp(0,f,.198,.29);chirp(.145,f*bend,.137,.25);
        chirp(.26,f*(rand()<.5?.75:1.25),.209,.275);
      }
    }else if(kind==='warrior'||kind==='sorceror'||kind==='rogue'||kind==='monk'){
      const f=kind==='warrior'?164:kind==='rogue'?295:208;
      if(/(14|15|16|69)[abc]?$/.test(name)){
        air(0,.172,.62,.41,.06,.011);
        tone(.014,.174,f*1.39,f*.72,.27,.017,.54);
      }else{
        chirp(0,f,.166,.286);chirp(.117,f*.89,.191,.249);
      }
    }else if(name.startsWith('walk')){
      knock(0,112,.296);air(0,.119,.276,.61,.098,.005);
      air(.043,.078,.229,.57,.14,.012);
    }else if(name.startsWith('swing')){
      air(0,.237,.91,.43,.03,.047);
      air(.03,.094,.59,.77,.15,.033);
      tone(.024,.174,465,186,.136,.034);
    }else if(name==='bfire'){
      tone(0,.109,309,133,.41,.002,.4);
      air(.008,.263,.67,.72,.083,.022);tone(.032,.192,996,453,.112,.028);
    }else if(name==='titlemov'||name==='titlslct'){
      gem(0,587,.098,.19);
      if(name==='titlslct')gem(.041,880,.206,.226);
    }else if(name.startsWith('door')||/chest|lever|sarc|trap/.test(name)){
      const opening=/open|chest|sarc/.test(name);
      knock(0,239,.41);
      air(.011,.283,.61,.41,.012,.047);
      tone(.02,.273,opening?170:261,opening?338:110,.229,.052,.58);
      knock(.212,opening?159:98,opening?.35:.71);
      if(name==='chest')gem(.261,880,.4,.21);
    }else if(/^bar/.test(name)){
      air(0,.41,.99,.58,.012);knock(.001,118,.64);
      for(let i=0;i<6;i++)knock(.041+i*.039,160+rand()*510,.21);
      if(name==='barlfire')tone(0,.387,142,38,.42);
    }else if(/gold|ring/.test(name)){
      [1175,1568,1976].forEach((f,i)=>gem(i*.046,f,.24,.26-i*.04));
    }else if(/pot|fountain|caldron|puddle|acid/.test(name)){
      for(let i=0;i<4;i++){
        const f=345+194*rand();
        tone(i*.049,.105,f,f*(1.68+rand()),.31,.009,.13);
      }
      air(0,.339,.27,.37,.021,.025);
    }else if(/book|scr|cap|larm|mush/.test(name)){
      air(0,.156,.495,.81,.13,.023);
      air(.076,.149,.33,.41,.062,.028);
      knock(.108,176,.193);
    }else if(kind==='items'&&!/magic/.test(name)||name==='repair'){
      const metal=/axe|swor|harm|shi|anvl|repair/.test(name);
      knock(0,metal?346:171,.45);
      if(metal){gem(.007,756,.259,.28);gem(.021,1633,.246,.12)}
      else air(.02,.133,.325,.51,.127);
      if(name.startsWith('flip'))knock(.12,273,.215);
    }else if(/fbolt|cast2|firimp|flam|wallloop|spoutstr|apoc|blsimpt|bsimpct|scurimp/.test(name)){
      tone(0,.344,226,57,.44,.013,.19);
      air(0,.563,.94,.34,.021,.041);
      for(let i=0;i<6;i++)air(.234*rand(),.072,.51,.74,.16,.002);
    }else if(/cast4|lning|elec|cbolt/.test(name)){
      for(let i=0;i<6;i++){
        const t=i*.043;
        tone(t,.072,1568-i*128,142,.203,.002,.22);
        air(t,.085,.612,.72,.08,.004);
      }
    }else{
      // Magic and unrecognized extension effects get a path-specific timbre.
      const f=440*(1+.2*rand());
      const heal=/cast8|resur/.test(name);
      const portal=/sentinel|teleport/.test(name);
      const notes=heal?[1,1.25,1.5,2]:portal?[2,1.5,1,1.5,2]:[1,1.5,1.89];
      notes.forEach((ratio,i)=>gem(.072*i,ratio*f,.49,.218));
      air(0,.446,.342,.47,.017,.085);
      tone(0,.382,portal?902:185,portal?152:490,.17,.073,.11);
    }
    // Single short echo, and a soft peak limiter before the distance gain.
    const length=used+1876,buffer=ctx.createBuffer(1,length,rate),dst=buffer.getChannelData(0);
    for(let i=0;i<length;i++)dst[i]=Math.tanh(x[i]+(i>=1876?.112*x[i-1876]:0));
    return buffer;
  }
  function play(ptr,vol,pan){
    if(!light||globalThis.document?.hidden||playing.size>=24||vol<=-6400)return;
    const path=paths.get(ptr)||'misc/trace';
    if(path.startsWith('music/'))return;
    try{
      const c=audio();
      if(!c||c.state==='closed')return;
      if(record(path,2**(Math.min(0,vol)/640),Math.sign(pan)*(1-10**(-Math.abs(pan)/6000))))return;
      let buffer=rendered.get(path);
      if(!buffer){
        buffer=render(path);
        if(rendered.size>=180)rendered.delete(rendered.keys().next().value);
        rendered.set(path,buffer);
      }
      const source=c.createBufferSource(),volume=c.createGain();
      source.buffer=buffer;
      variation=(Math.imul(variation,1664525)+1013904223)>>>0;
      source.playbackRate.value=.972+.056*(variation/4294967296);
      volume.gain.value=2**(Math.min(0,vol)/640);
      source.connect(volume);
      if(pan&&c.createStereoPanner){
        const panner=c.createStereoPanner();
        panner.pan.value=Math.sign(pan)*(1-10**(-Math.abs(pan)/6000));
        volume.connect(panner);panner.connect(mix);
      }else volume.connect(mix);
      source.onended=()=>{playing.delete(source);source.disconnect();volume.disconnect()};
      source.start();playing.add(source);
    }catch{/* Sound backend changes must never interrupt the game loop. */}
  }
  return {load,play,world,update,mute,dispose:()=>{mute();score?.dispose()}};
}
