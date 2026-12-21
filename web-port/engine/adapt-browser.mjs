// Modified DevilutionX web runtime host. Build the matching WASM via engine/mirror.py and engine/presentation.py.
// Engine support resources remain unchanged. Run with the original 21cf11243 Emscripten host JS.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=readFileSync(process.argv[2],'utf8');
if(createHash('sha256').update(source).digest('hex')!=='caa505fb13e89be7e73ac79cd47d0e099aed3344cf36e3500d368b26552f8726')throw Error('Unexpected upstream runtime version');
const start=source.indexOf('Module["preRun"]=Module["preRun"]||[];',source.indexOf('remote_package_size:6246924'));
const end=source.indexOf('var arguments_=[];',start);
if(start<0||end<0||!source.slice(start,end).includes('spawn.mpq'))throw Error('Host layout mismatch');
const header='// Modified DevilutionX web host for Emberburrow. Changes to game data loading and browser saves. See NOTICE.txt and ../DevilutionX-LICENSE.md.\n';
const js=(source.slice(0,start)+source.slice(end)).replace(
 'var imports={a:wasmImports};',
 'var imports={a:wasmImports,mirror:Module["mirror"]||{sprite:p=>p,label:p=>p,palette:(p,s)=>s,terrain:()=>{},ground:()=>{},soundLoad:()=>{},soundPlay:()=>{},language:()=>{},stat:()=>{},plus:()=>{},object:()=>0,progress:()=>{},menu:()=>{},story:()=>{},actor:()=>0,hero:()=>0,setting:()=>{},stage:()=>{},shading:p=>p}};'
);
writeFileSync(new URL('../public/classic/devilutionx.js',import.meta.url),header+js);
