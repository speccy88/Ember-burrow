// One language per running game, shared by the library, host and renderer.
// A link is authoritative. Only a deliberate choice changes the saved preference.
(function setupLocale(root) {
  'use strict';
  const storageKey='emberburrow.lang';
  const valid=code=>code==='en'||code==='fr';
  function selected() {
    const query=new URLSearchParams(location.search).get('lang');
    if(valid(query))return query;
    try { if(parent!==root&&valid(parent.EmberLocale?.code))return parent.EmberLocale.code } catch {}
    try { const saved=localStorage.getItem(storageKey);if(valid(saved))return saved } catch {}
    return 'fr';
  }
  let code=selected();
  const apply=()=>{document.documentElement.lang=code==='en'?'en':'fr-CA'};
  const pick=(fr,en)=>code==='en'?en:fr;
  // Only messages authored in both languages are safe for the file picker.
  const problem=(fr,en)=>Object.assign(Error(pick(fr,en)),{name:'GameFileError'});
  function choose(value) {
    if(!valid(value))return;
    code=value;apply();
    try { localStorage.setItem(storageKey,code) } catch {}
    try {
      const url=new URL(location.href);
      url.searchParams.set('lang',code);
      history.replaceState(history.state,'',url);
    } catch {}
  }
  // Capture static text once. Never walk the player's name, game state or saves.
  function bind(container,translations) {
    const entries=[];
    const add=(node,key)=>{
      const literal=node[key],origin=literal?.trim();
      if(!origin||!Object.hasOwn(translations,origin))return;
      const translated=literal.replace(origin,translations[origin]);
      entries.push(()=>{node[key]=pick(literal,translated)});
    };
    const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
    while(walker.nextNode())add(walker.currentNode,'nodeValue');
    for(const node of container.querySelectorAll('[title],[aria-label],[placeholder]'))
      for(const attr of ['title','aria-label','placeholder']){
        const target=node.getAttributeNode(attr);
        if(target)add(target,'value');
      }
    const update=()=>entries.forEach(f=>f());
    update();
    return update;
  }
  apply();
  root.EmberLocale=Object.freeze({get code(){return code},get english(){return code==='en'},choose,pick,bind,problem});
})(globalThis);
