import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
for (const [name,value] of [['original',7],['patched',12]]) {
  const {instance} = await WebAssembly.instantiate(await fs.readFile(new URL('out/'+name+'.wasm',import.meta.url)));
  assert.equal(instance.exports.color(),value);
}
console.log('WASM behavior verified: 7 -> 12');
