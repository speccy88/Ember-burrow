'use strict';
const tr=EmberLocale.pick;
const localize=EmberLocale.bind(document.body,{
 "Mondes": "Worlds",
 "Les deux mondes partagent le même personnage, le même inventaire et les mêmes sauvegardes. Certaines scènes et voix du monde des Ténèbres peuvent faire peur.": "Both worlds share your hero, inventory and saved games. Some scenes and voices in the World of Darkness may be scary.",
 "Choisis le fichier": "Choose",
 "de ton installation du jeu. Le fichier local reste sur cet appareil.": "from your game installation. Your local file stays on this device.",
 "Jouer": "Play",
 "Archive du jeu": "Game archive",
 "Choisir DIABDAT.MPQ": "Choose DIABDAT.MPQ",
 "Conserver ce fichier dans ce navigateur": "Keep this file in this browser",
 "Retirer la copie locale du MPQ": "Remove local MPQ copy",
 "DevilutionX 1.6.0-dev modifié": "Modified DevilutionX 1.6.0-dev",
 "Licence": "License",
 "Musique": "Music",
 "Retour aux mondes": "Back to worlds",
 "Changer de monde (Maj + M)": "Switch worlds (Shift + M)",
 "Lumière": "Light",
 "Échap": "Esc",
 "Sauvegarder ou charger": "Save or load",
 "Aide": "Help",
 "Plein écran": "Full screen",
 "Objets": "Items",
 "Carte": "Map",
 "Sorts": "Spells",
 "Lancer": "Cast",
 "Saisir le nom du héros": "Enter hero name",
 "Entrée": "Enter",
 "Préparation du jeu…": "Preparing game…",
 "Vérification des données du jeu…": "Checking game data…",
 "Utiliser un fichier local": "Use a local file",
 "Annuler": "Cancel"
});
const el=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const dialog=el('dialog'), picker=el('file'), message=el('error'), stage=el('stage');
let frame=null,bytes=null,active=false,busy=false,ratio=4/3,secondary=false,stored=false,retry=false,timeout=0,warningTimer,requestID=0,blocked=false;
const library=(()=>{try{return parent.gameLibrary}catch{return null}})();
let remote=null,download=null,localCopy=null,tabOnly=false,reservedHeap=null;
let light=params.get('world')!=='dark';
function displayWorld(){
 el('musicCredits').href='audio/credits.html?lang='+EmberLocale.code;
 const name=light?'Emberburrow':'Diablo';
 document.body.classList.toggle('light',light);
 el('brand').textContent=el('setupTitle').textContent=name;
 el('destination').textContent=light?tr('Ténèbres',"Darkness"):tr('Lumière',"Light");
 el('cross').setAttribute('aria-label',light?tr('Passer dans le monde des ténèbres',"Switch to the World of Darkness"):tr('Passer dans le monde de la lumière, Emberburrow',"Switch to the World of Light, Emberburrow"));
 document.title=name;library?.world?.(name);
 if(frame)frame.title=name;
}
function cross(){
 if(!active||blocked||dialog.open)return;
 if(!controls()?.world(!light))return;
 light=!light;displayWorld();
 const url=new URL(location.href);
 url.searchParams.set('world',light?'light':'dark');
 history.replaceState(null,'',url);
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  stage.animate([{opacity:.68},{opacity:1}],{duration:260,easing:'ease-out'});
 }
 controls().focus();
}
function shortcut(e){
 if(!e.isComposing&&!e.target?.isContentEditable&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)&&e.code==='KeyM'&&e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!dialog.open){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat)cross();
 }
}
displayWorld();
el('cross').onclick=cross;
el('cross').onpointerdown=e=>e.preventDefault();
addEventListener('keydown',shortcut,true);
const controls=()=>frame?.contentWindow?.gameControls;
const key=k=>{controls()?.focus();controls()?.key(k)};
function showError(error,recover=false){
 message.textContent=error;message.hidden=!error;
 const fresh=el('fresh');
 const address=el('restartAddress');
 address.hidden=recover!=='memory'||!error;
 if(!address.hidden){
   address.value=new URL('./?lang='+EmberLocale.code,location.href).href;
   address.setAttribute('aria-label',tr('Adresse du jeu à copier','Game address to copy'));
 }
 fresh.hidden=recover!==true||!error;
 if(!fresh.hidden){
   fresh.href='./?lang='+EmberLocale.code;
   fresh.textContent=tr('Ouvrir le jeu dans un nouvel onglet','Open the game in a new tab');
 }
}
el('restartAddress').onclick=()=>el('restartAddress').select();
el('fresh').onclick=()=>{
 if(!window.classicBridge.idle)return false;
 library?.releaseCloud?.();
};
function warn(text){
 const note=el('warning');note.hidden=false;note.textContent=text;
 clearTimeout(warningTimer);warningTimer=setTimeout(()=>note.hidden=true,7200);
}
function dimensions(){
 if(!frame)return;
 const w=Math.min(stage.clientWidth,stage.clientHeight*ratio);
 frame.style.width=Math.floor(w)+'px';frame.style.height=Math.floor(w/ratio)+'px';
}
new ResizeObserver(dimensions).observe(stage);
addEventListener('resize',dimensions);
function cta(settings){
 localCopy=settings;
 if(tabOnly)el('remember').lastChild.textContent=tr('Conserver le fichier dans cet onglet',"Keep the file in this tab");
 stored=!!settings;
 el('stored').hidden=el('remove').hidden=!stored;
 el('instructions').hidden=stored;
 el('cloudPlay').disabled=false;
 el('cloudPlay').textContent=remote?tr('Jouer','Play'):tr('Réessayer en ligne','Retry online');
 el('cloudInfo').textContent=remote
   ?tr('Jeu en ligne · ','Online game · ')+Math.round(remote.bytes/1048576)+tr(' Mo',' MB')
   :tr('Le jeu en ligne est temporairement indisponible. Vérifie ta connexion et réessaie.','The online game is temporarily unavailable. Check your connection and try again.');
 el('play').textContent=tr('Jouer avec le fichier local',"Play with local file");
 el('play').className='outline';
 el('detail').textContent=stored?'DIABDAT.MPQ · '+Math.round(settings.bytes/1048576)+tr(' Mo'," MB")+(settings.temporary?tr(' dans cet onglet'," in this tab"):tr(' sur cet appareil'," on this device")):'';
 el('browse').className='outline';
 el('browse').querySelector('span').textContent=remote?tr('Choisir un fichier local',"Choose a local file"):stored?tr('Choisir un autre fichier',"Choose another file"):tr('Choisir DIABDAT.MPQ',"Choose DIABDAT.MPQ");
}
function fail(s,recover=!!frame){
 clearTimeout(timeout);requestID++;bytes=null;reservedHeap=null;busy=active=false;
 if(frame){controls()?.dispose?.();frame.remove()}frame=null;el('cross').disabled=true;keyboardLabel('');
 window.classicBridge.spent();
 if(dialog.open)dialog.close('no');
 el('warning').hidden=true;
 el('session').hidden=true;el('setup').hidden=false;
 el('busy').hidden=false;document.body.classList.remove('playing');
 cta(localCopy);showError(s,recover);picker.value='';
}
function progress(s,done,total){
 el('status').textContent=s;
 const bar=el('transfer');
 bar.hidden=!total;
 if(total){bar.max=total;bar.value=done}
}
function go(){controls()?.dispose?.();CloudGame.discard?.();if(library)library.home();else location.replace('./?lang='+EmberLocale.code)}
document.querySelector('.back').onclick=e=>{e.preventDefault();go()};
function cancel(){requestID++;reservedHeap=null;download?.abort();go()}
function modal(title,html,yes,no=tr('Annuler',"Cancel")){
 if(dialog.open)return Promise.resolve(false);
 if(active)controls()?.pause();
 dialog.querySelector('h2').textContent=title;el('body').innerHTML=html;
 el('no').hidden=!no;el('no').textContent=no;el('yes').textContent=yes;
 dialog.returnValue='';dialog.showModal();
 return new Promise(resolve=>{
   dialog.onclose=()=>{dialog.onclose=null;if(active)controls()?.resume();resolve(dialog.returnValue==='yes')};
 });
}
el('no').onclick=()=>dialog.close('no');el('yes').onclick=()=>dialog.close('yes');
async function leave(confirm=true){
 if(busy)return cancel();
 if(blocked)return;
 if(confirm&&!await modal(tr('Quitter la partie ?',"Leave the game?"),tr('<p>Utilise <b>Échap → Sauvegarder</b> ou <b>F2</b> avant de quitter. Les progrès non sauvegardés seront perdus.</p>',"<p>Use <b>Esc → Save Game</b> or <b>F2</b> before leaving. Unsaved progress will be lost.</p>"),tr('Quitter',"Leave"),tr('Continuer',"Keep playing")))return;
 blocked=true;
 try{await controls()?.flush()}catch{
   if(!await modal(tr('Sauvegarde indisponible',"Couldn’t save"),tr('<p>Le navigateur n’a pas pu enregistrer les changements. Quitter maintenant risque de te faire perdre ta progression.</p>',"<p>Your browser couldn’t save your changes. You may lose progress if you leave now.</p>"),tr('Quitter quand même',"Leave anyway"),tr('Rester',"Stay"))){blocked=false;return}
 }
 go();
}
let currentField='';
function keyboardLabel(field){
 currentField=field;
 el('saves').hidden=!!field;
 el('typeName').hidden=!field;
 const label=field==='gold'?tr('Saisir la quantité de pièces','Enter gold amount'):tr('Saisir le nom du héros','Enter hero name');
 el('typeName').title=label;
 for(const id of ['typeName','name'])el(id).setAttribute('aria-label',label)
}
window.classicBridge={
 get light(){return light},get idle(){return !active&&!busy&&!frame},shortcut,
 field:keyboardLabel,
 language(code){
   EmberLocale.choose(code);localize();keyboardLabel(currentField);cta(localCopy);
   el('warning').hidden=true;
   library?.language?.(code);
   displayWorld();
 },
 take(){const b=bytes;bytes=null;return b},
 takeHeap(){const h=reservedHeap;reservedHeap=null;return h},
 failed:fail,memoryFailure,progress,warn,ratio:r=>{if(r>.25&&r<6){ratio=r;dimensions()}},
 started(){if(!frame)return;clearTimeout(timeout);active=true;busy=false;el('cross').disabled=false;el('busy').hidden=true;dimensions();if(retry)warn(library?tr('Le MPQ restera disponible tant que cet onglet est ouvert.',"The MPQ will be available while this tab is open."):tr('Sélectionne à nouveau le MPQ à la prochaine session.',"Choose your MPQ again next time."))},
 ended(){leave(false)},spent(){secondary=false;el('alt').setAttribute('aria-pressed','false')}
};
// The browser may refuse a 2 GiB reservation after repeated sessions.
// DX maps the archive outside the heap. Its shared memory import allows
// any smaller maximum with the same 16 MiB initial size and sharing mode.
function reserveHeap(){
 for(const maximum of [32768,16384,8192]){
   try{return new WebAssembly.Memory({initial:256,maximum,shared:true})}
   catch(e){
     if(e?.name!=='RangeError'&&!/memory|allocation/i.test(e?.message||''))throw e
   }
 }
}
// A new tab opened from a link can reuse the exhausted WebKit process.
// Keep only the language in the address. The browser will restore its own saves.
function memoryFailure(){
 fail(tr('Cet onglet manque de mémoire. Copie cette adresse et colle-la dans un nouvel onglet créé avec le bouton + du navigateur.',"This tab is low on memory. Copy this address and paste it into a new tab using your browser’s + button."),'memory');
 CloudGame.discard?.();
 library?.releaseCloud?.();
}
async function launch(file,remember=false,cloudSource=null){
 if(busy||active)return;
 busy=true;retry=false;const request=++requestID;showError('');
 try{
  if(!cloudSource){await Archive.check(file);CloudGame.discard?.()}
  if(request!==requestID)return;
  try{reservedHeap=reserveHeap()}catch{
    fail(tr('Ce navigateur ne permet pas de démarrer le jeu. Essaie un navigateur récent.',"This browser can’t start the game. Try a recent browser."));return
  }
  if(!reservedHeap)return memoryFailure();
  document.body.classList.add('playing');el('session').hidden=false;el('setup').hidden=true;
  el('busy').hidden=false;progress(cloudSource?tr('Préparation du jeu…','Preparing game…'):tr('Lecture de DIABDAT.MPQ…',"Reading DIABDAT.MPQ…"));
  let buf;
  if(cloudSource){
   download=new AbortController();
   buf=await CloudGame.load(cloudSource,library,progress,download.signal);
   download=null;
  }else buf=await file.arrayBuffer();
  if(buf.byteLength!==(cloudSource?.bytes??file.size))throw EmberLocale.problem('Le fichier est incomplet.',"The file is incomplete.");
  if(request!==requestID)return;
  bytes=new Uint8Array(buf);
  if(remember){
   progress(tr('Enregistrement sur cet appareil…',"Saving on this device…"));
   try{
    await Archive.put(file);library?.cache(null);cta({bytes:file.size});
   }catch(e){
    console.warn('MPQ storage',e.name,e.message);retry=true;
    library?.cache(file);if(library)cta({bytes:file.size,temporary:true});
   }
  }
  if(request!==requestID)return;
  progress(tr('Démarrage du jeu…',"Starting the game…"));
  frame=document.createElement('iframe');frame.title=light?'Emberburrow':'Diablo';frame.allow='autoplay; gamepad; fullscreen';frame.src='classic/run.html?v=41&lang='+EmberLocale.code;
  stage.appendChild(frame);dimensions();
  timeout=setTimeout(()=>{if(!active)fail(tr('Le démarrage du jeu a échoué. Vérifie la connexion ou le fichier MPQ.',"Couldn’t start the game. Check your connection or MPQ file."))},65000);
 }catch(e){download?.abort();download=null;if(request!==requestID)return;
  if(e?.name==='RangeError')return memoryFailure();
  if(e?.name==='GameFileError')return fail(e.message);
  fail(cloudSource?tr('Chargement interrompu. Clique sur « Jouer » pour réessayer.','Loading interrupted. Select Play to retry.'):tr('Ce fichier est illisible. Télécharge-le sur cet appareil avant de le sélectionner.',"Couldn’t read this file. Download it to your device before selecting it."))
 }
}
async function playStored(){
 try{
  const saved=library?.get()||await Archive.load();
  if(!saved){cta(null);showError(tr('Choisis à nouveau le MPQ.',"Choose the MPQ again."));return}
  await launch(saved);
 }catch{showError(tr('Copie locale illisible. Choisis à nouveau le MPQ.',"Couldn’t read the local copy. Choose the MPQ again."))}
}
el('cloudPlay').onclick=async()=>{
 if(active||busy||el('cloudPlay').disabled)return;
 const request=++requestID;
 el('cloudPlay').disabled=true;showError('');
 el('cloudInfo').textContent=tr('Vérification des données du jeu…','Checking game data…');
 const fresh=await CloudGame.info();
 if(request!==requestID||busy||active)return;
 remote=fresh;cta(localCopy);
 if(remote)await launch(null,false,remote);
};
el('play').onclick=playStored;el('cancel').onclick=cancel;
el('browse').onclick=()=>{picker.value='';picker.click()};
picker.onchange=()=>{const file=picker.files?.[0];if(file)launch(file,el('keep').checked)};
el('remove').onclick=async()=>{
 if(!await modal(tr('Retirer la copie locale ?',"Remove the local copy?"),tr('<p>Seule la copie du navigateur sera retirée. Tes sauvegardes, la copie en ligne et le fichier original resteront intacts.</p>',"<p>This only removes the browser copy. Your saved games, online copy and original file will stay intact.</p>"),tr('Retirer',"Remove")))return;
 try{const temp=library?.get();library?.cache(null);if(!temp||await Archive.meta().catch(()=>null))await Archive.remove();cta(null);showError('');picker.value=''}catch{showError(tr('Impossible de retirer le fichier. Vérifie les réglages du navigateur.',"Couldn’t remove the file. Check your browser settings."))}
};
el('switch').onclick=()=>leave();
el('expand').hidden=!document.fullscreenEnabled;
el('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{warn(tr('Plein écran indisponible dans ce navigateur.',"Full screen is unavailable in this browser."))}controls()?.focus()};
document.addEventListener('fullscreenchange',dimensions);
el('keys').onclick=()=>modal(tr('Commandes',"Controls"),tr('<p><b>Maj + M</b> ou le bouton avec le soleil ou la lune permet de changer de monde à tout moment, sans quitter la partie.</p><p>Choisis <b>Solo</b> pour commencer. Clique ou touche le sol pour marcher et une cible pour interagir. Utilise le bouton droit pour lancer un sort. Sur écran tactile, touche <b>Lancer</b> puis la cible.</p><p><b>I</b> Sac · <b>C</b> Héros · <b>Q</b> Quêtes<br><b>B</b> Grimoire · <b>S</b> Sorts rapides<br><b>Tab</b> Carte · <b>1–8</b> Ceinture · <b>Échap</b> Menu</p><p><b>F2</b> Sauvegarder · <b>F3</b> Charger<br>Les deux mondes partagent la même sauvegarde locale par héros. Sauvegarde avant de quitter le jeu.</p><p>En partie, <b>F1</b> affiche le guide. Choisis la langue sur l’écran des mondes ou dans les paramètres.</p><p><a href="audio/credits.html?lang=fr" target="_blank" rel="noopener">Musique et bruitages · Écoute et crédits</a></p>',"<p>Press <b>Shift + M</b> or select the sun or moon to switch worlds without leaving the game.</p><p>Choose <b>Single Player</b> to start. Click or tap the ground to walk and a target to interact. Right-click to cast a spell. On a touchscreen, tap <b>Cast</b>, then the target.</p><p><b>I</b> Pack · <b>C</b> Hero · <b>Q</b> Quests<br><b>B</b> Spellbook · <b>S</b> Quick spells<br><b>Tab</b> Map · <b>1–8</b> Belt · <b>Esc</b> Menu</p><p><b>F2</b> Save · <b>F3</b> Load<br>Both worlds share one local save per hero. Save before leaving.</p><p>Press <b>F1</b> in game for the guide. Choose the language on the world selection screen or in Settings.</p><p><a href=\"audio/credits.html?lang=en\" target=\"_blank\" rel=\"noopener\">Music and sound effects · Listen and credits</a></p>"),tr('Reprendre',"Resume"),'');
el('saves').onclick=async()=>{
 const save=await modal(tr('Partie solo',"Single player"),tr('<p>La sauvegarde de ce héros est commune aux deux mondes dans ce navigateur. Sauvegarder remplace le dernier enregistrement.</p><p>Utilise ces commandes pendant la partie, en dehors des menus.</p><button id="loadSave" class="outline">Charger la partie · F3</button>',"<p>Both worlds share this hero’s save in this browser. Saving replaces the previous save.</p><p>Use these shortcuts during play with the menus closed.</p><button id=\"loadSave\" class=\"outline\">Load game · F3</button>"),tr('Sauvegarder · F2',"Save game · F2"));
 if(save){key('F2');return}
 if(dialog.returnValue==='load'&&await modal(tr('Charger la partie ?',"Load saved game?"),tr('<p>Tu perdras les changements effectués depuis la dernière sauvegarde de ce héros.</p>',"<p>You’ll lose all changes since you last saved this hero’s game.</p>"),tr('Charger',"Load")))key('F3');
};
dialog.addEventListener('click',e=>{if(e.target.id==='loadSave')dialog.close('load')});
// The name field in the shared profile is 15 UTF-8 bytes plus NUL.
// Reject an overlong name instead of cutting it in the middle of a letter.
function heroInput(value){
 const name=value.trim().normalize('NFC');
 if(!/^[A-Za-z0-9À-ÖØ-öø-ÿŒœŸ]+$/.test(name))return {error:'letters'};
 if(new TextEncoder().encode(name).length>15)return {error:'length'};
 return {name}
}
function validGold(value,cap){
 if(!/^[0-9]{1,10}$/.test(value))return false;
 const n=Number(value);return n>0&&n<=cap
}
el('typeName').onclick=el('name').onclick=async()=>{
 if(dialog.open)return;
 const gold=controls()?.gold();
 if(!gold&&!controls()?.naming()){
   warn(tr('Ouvre la saisie du nom du héros ou d’une quantité de pièces.',"Open the hero name or gold amount field first."));return
 }
 const prompt=gold?(gold.stash?tr('Retirer de l’or','Withdraw gold'):tr('Séparer la pile','Split gold')):tr('Nom du héros','Hero name');
 const number=new Intl.NumberFormat(EmberLocale.english?'en-US':'fr-FR');
 const limit=gold?number.format(gold.cap):'';
 const text=gold?(gold.cap?
   tr('De 1 à '+limit+'. Appuie ensuite sur Entrée dans le jeu pour valider.','From 1 to '+limit+'. Then press Enter in the game to confirm.'):
   tr('Aucun retrait possible.','No gold available.')):
   tr('Utilise des lettres et des chiffres. Les accents sont permis.','Use letters and numbers. Accents are welcome.');
 const options=gold?'inputmode="numeric" maxlength="10"':'autocapitalize="words"';
 const answer=modal(prompt,'<input type="text" id="heroName" '+options+' aria-label="'+prompt+'" autocomplete="off" spellcheck="false" placeholder="'+prompt+'" aria-describedby="nameHint"><p id="nameHint" aria-live="polite">'+text+'</p>',tr('Saisir',gold?'Enter amount':'Enter name'));
 const field=el('heroName'),yes=el('yes');
 if(gold)field.value=gold.amount;
 function validate(){
   const error=gold?!validGold(field.value,gold.cap):heroInput(field.value).error;
   yes.disabled=!!error;
   field.setAttribute('aria-invalid',String(field.value.length>0&&!!error));
   el('nameHint').textContent=error==='length'?tr('Choisis un nom plus court. Les lettres accentuées prennent plus de place.','Choose a shorter name. Accented letters take more space.'):text;
 }
 field.oninput=validate;validate();field.focus();field.select();
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!yes.disabled)dialog.close('yes')}};
 const ok=await answer;
 yes.disabled=false;
 if(!ok)return;
 if(gold){
   const live=controls()?.gold();
   if(!live||live.stash!==gold.stash||live.cap!==gold.cap||live.amount!==gold.amount||!validGold(field.value,live.cap))return;
   key('End');
   for(let i=0;i<live.amount.length;i++)key('Backspace');
   // Only fill the field. Confirmation always stays with the player.
   for(const digit of String(Number(field.value)))key(digit);
   return
 }
 const {name}=heroInput(field.value);
 if(name&&controls()?.naming()){
   key('End');
   for(let i=0;i<15;i++)key('Backspace');
   for(const ch of name)key(ch)
 }
};
el('alt').onclick=()=>{secondary=!secondary;controls()?.secondary(secondary);el('alt').setAttribute('aria-pressed',secondary?'true':'false');if(secondary)warn(tr('Touche une cible pour lancer le sort.',"Tap a target to cast the spell."));controls()?.focus()};
for(const btn of document.querySelectorAll('[data-key]'))btn.onclick=()=>key(btn.dataset.key);
for(const name of ['dragover','drop'])document.addEventListener(name,e=>{e.preventDefault();if(name==='drop'&&!active&&!busy&&e.dataTransfer.files[0])launch(e.dataTransfer.files[0],el('keep').checked)});
async function localSettings(){
 const file=library?.get();
 if(file)return {bytes:file.size,temporary:true};
 try{return await Archive.meta()}catch{
   if(!library){el('keep').checked=false;el('remember').hidden=true}
   else tabOnly=true;
   return null
 }
}
async function setup(){
 const auto=params.has('play')||['light','dark'].includes(params.get('world'));
 const request=requestID;
 // Reveal the correct view only after the world and language are known.
 el('setup').hidden=auto;
 if(auto){
   el('session').hidden=false;
   progress(tr('Vérification des données du jeu…','Checking game data…'));
 }
 // Never wait for IndexedDB, the file picker or sign-in on a public launch.
 const found=await CloudGame.info();
 if(request!==requestID||busy||active)return;
 remote=found;
 cta(null);
 if(auto&&remote){await launch(null,false,remote);return}
 el('session').hidden=true;el('setup').hidden=false;
 const meta=await localSettings();
 if(request!==requestID||busy||active)return;
 cta(meta);
 if(auto&&meta)await playStored();
}
// Local files remain optional, including after a failed online launch.
el('local').ontoggle=async()=>{
 if(!el('local').open||busy||active)return;
 const request=requestID,meta=await localSettings();
 if(request===requestID&&!busy&&!active)cta(meta)
};
setup();
