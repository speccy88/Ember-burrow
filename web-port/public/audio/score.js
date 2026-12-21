'use strict';
// Same conductor in the standalone adventure and the Light side of the mirror.
// AudioBuffers need no new media-element autoplay grants on iPhone. The caller
// owns the AudioContext. Never suspend it when crossing between the worlds.
function EmberScore(root) {
  const sections=['valbois','galeries','aqueducs','geodes','creuset'];
  const file = path => root+path+'?v=18';
  const recent=new Map(), offsets=new Map(), live=new Set(), loops=new Map();
  let ctx, effects, music, bank, loading, requested='', playing, pending, stored, disposed=false;
  let musicLevel=0, fxOn=false, retry=0, fxRetry=0, nextBird=0, zone=-1;
  function disconnect(node){try{node?.disconnect()}catch{}}
  function stop(src,at=0){try{src.stop(at)}catch{}}
  function bus(target,level=1) {
    const g=ctx.createGain();
    g.gain.value=level;
    g.connect(target);
    return g;
  }
  function fade(bus,target,seconds=.045) {
    if(!bus)return;
    const t=ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(target,t,seconds);
  }
  async function get(path,signal) {
    const r=await fetch(file(path),{signal});
    if(!r.ok)throw Error(path);
    return path.endsWith('.json')?r.json():r.arrayBuffer();
  }
  function warmup(){
    if(loading||bank||ctx.currentTime<fxRetry)return;
    const c=ctx;
    loading=new AbortController();
    const job=loading;
    Promise.all([get('valbois/foley.json',job.signal),get('valbois/foley.mp3',job.signal)])
      .then(async ([data,raw])=>{
        const pcm=await c.decodeAudioData(raw);
        if(ctx!==c||loading!==job)return;
        if(data.hz!==44100||!Number.isFinite(data.length)||!data.cues?.grass?.length||
           Math.abs(pcm.duration-data.length/data.hz)>.11)throw Error('foley');
        // Some decoders keep an extra 1105 sample encoder lead-in.
        const extra=pcm.duration-data.length/data.hz;
        const shift=extra>.023?.025:0;
        for(const clips of Object.values(data.cues))for(const [a,n] of clips)
          if(!Number.isInteger(n)||!Number.isInteger(a)||a<0||n<1||a+n>data.length)throw Error('index');
        bank={...data,pcm,shift};
      }).catch(()=>{if(loading===job)fxRetry=c.currentTime+12})
        .finally(()=>{if(loading===job)loading=null});
  }
  function release(v) {
    live.delete(v);
    disconnect(v.source);disconnect(v.vol);disconnect(v.panner);
  }
  function cut(v,time=0) {
    if(!v)return;
    if(time){fade(v.vol,0,time/5);stop(v.source,ctx.currentTime+time)}
    else {stop(v.source);release(v)}
  }
  function silence(){
    for(const v of live)if(!v.name)cut(v);
    loops.clear();nextBird=0;
  }
  function halt(fadeTime=0) {
    if(!playing)return;
    const v=playing;playing=null;
    offsets.set(v.name,(v.offset+Math.max(0,ctx.currentTime-v.since))%v.source.buffer.duration);
    cut(v,fadeTime);
  }
  function cancel(){
    pending?.abort();
    pending=null;
  }
  function shutdown(){
    cancel();
    loading?.abort();loading=null;
    halt();silence();
    disconnect(music);disconnect(effects);
    ctx=null;music=effects=null;
    retry=fxRetry=0;fxOn=false;requested='';musicLevel=0;
  }
  function start(name,buffer) {
    if(name!==requested||!musicLevel||playing?.name===name||!buffer?.duration)return;
    const t=ctx.currentTime,source=ctx.createBufferSource(),vol=bus(music,0);
    source.buffer=buffer;source.loop=true;source.connect(vol);
    const offset=(offsets.get(name)||0)%buffer.duration;
    const v={name,source,vol,offset,since:t};
    source.onended=()=>release(v);
    source.start(t,offset);
    const cross=!!playing;
    halt(.85);live.add(v);playing=v;
    fade(vol,1,cross?.32:.1);
    stored={name,buffer};
  }
  function theme(name,gain){
    const now=ctx.currentTime;
    gain=Number.isFinite(gain)?Math.max(0,Math.min(1,gain)):0;
    if(musicLevel!==gain){
      musicLevel=gain;
      fade(music,gain,gain?.065:.008);
    }
    if(!gain){
      // Also cut a fading predecessor on mute. Retain only one cached buffer.
      if(requested){cancel();halt();requested=''}
      for(const v of live)if(v.name)cut(v);
      return;
    }
    if(name!==requested){cancel();requested=name;retry=0}
    if(playing?.name===name||pending||now<retry)return;
    if(stored?.name===name){start(name,stored.buffer);return}
    const c=ctx,task=pending=new AbortController();
    const fallback=name==='gardiens'?'boss':name==='valbois'||name==='ouverture'?'town':'dungeon';
    const load=async path=>c.decodeAudioData(await get(path+'.mp3',task.signal));
    load('valbois/'+name)
      .catch(e=>{if(task.signal.aborted)throw e;return load(fallback)})
      .then(buffer=>{if(task===pending)start(name,buffer)})
      .catch(()=>{if(task===pending){halt(.36);retry=c.currentTime+12}})
      .finally(()=>{if(task===pending)pending=null});
  }
  function voice(key,gain,pan=0,tune=1,loop=false,choice=-1) {
    const list=bank?.cues[key];
    if(!fxOn||!ctx||ctx.state!=='running'||!list||live.size>=28)return null;
    let index=choice;
    if(index<0){
      index=Math.floor(Math.random()*list.length);
      if(index===recent.get(key))index=(index+1)%list.length;
    }
    recent.set(key,index);
    const [first,length]=list[index%list.length];
    const at=first/bank.hz+bank.shift, d=length/bank.hz;
    const source=ctx.createBufferSource();
    const panner=(loop||pan)&&ctx.createStereoPanner?ctx.createStereoPanner():null;
    if(panner){
      panner.pan.value=Math.max(-1,Math.min(1,pan));
      panner.connect(effects);
    }
    const vol=bus(panner||effects,gain), v={source,vol,panner};
    source.buffer=bank.pcm;
    source.playbackRate.value=tune*(loop?1:.975+Math.random()*.05);
    source.connect(vol);source.onended=()=>release(v);
    if(loop){
      source.loop=true;
      source.loopStart=at;source.loopEnd=at+d;
      source.start(0,at);
    }else source.start(0,at,d);
    live.add(v);
    return v;
  }
  function cue(key,gain=1,pan=0,tune=1,choice=-1) {
    try{return !!voice(key,gain,pan,tune,false,choice)}catch{return false}
  }
  function bed(id,volume,side) {
    let v=loops.get(id);
    if(volume<=.0001){
      if(v){loops.delete(id);cut(v,.87)}
      return;
    }
    if(!v){
      v=voice(id,0,side,1,true);
      if(!v)return;
      loops.set(id,v);
    }
    if(v.level!==volume){fade(v.vol,volume,.26);v.level=volume}
    if(v.panner&&v.side!==side){
      v.panner.pan.setTargetAtTime(side,ctx.currentTime,.19);
      v.side=side;
    }
  }
  function ambience(level,area) {
    if(!bank||!level||ctx.state!=='running')return;
    const t=ctx.currentTime;
    bed('stream',level*(zone===0?(area.water||0)*.082:zone===2?.031:0),zone===0?(area.pan||0):-.27);
    bed('wind',level*(zone===1?.015:zone===4?.031:0),.19);
    bed('chimes',level*(zone===3?.014:0),-.35);
    if(zone===0&&area.trees){
      if(!nextBird)nextBird=t+2.8;
      if(t>=nextBird){
        cue('birds',.055*level,area.treePan||0,.92);
        nextBird=t+16+Math.random()*21;
      }
    }else nextBird=0;
  }
  function update(c,section,volume,effectsLevel,area={},boss=false){
    if(!c||c.state==='closed'||disposed){if(ctx)shutdown();return}
    if(c!==ctx){
      if(ctx)shutdown();
      ctx=c;music=bus(ctx.destination,0);effects=bus(ctx.destination);
    }
    if(zone!==section){nextBird=0;zone=section}
    fxOn=effectsLevel>0;
    if(fxOn){warmup();ambience(effectsLevel,area)}
    else silence();
    theme(boss?'gardiens':sections[section]||'ouverture',volume);
  }
  function suspend(){
    if(!ctx)return;
    theme('',0);
    fxOn=false;silence();
  }
  function dispose(){disposed=true;shutdown();bank=stored=null}
  function status(){
    return {context:ctx?.state,bank:!!bank,song:playing?.name,requested,volume:musicLevel,
      effects:fxOn,active:live.size,loops:[...loops.keys()],elapsed:playing?ctx.currentTime-playing.since+playing.offset:0};
  }
  return {update,cue,status,suspend,dispose};
}
