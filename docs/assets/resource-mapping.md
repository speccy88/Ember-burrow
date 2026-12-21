# Resource mapping and identity

Desktop replacement is driven by native paths. The [inventory](../../assets/graphics/README.md) preserves plrgfx (classes), monsters (families), towners, objects, ctrlpan, gendata, ui_art. Identifiers such as plrgfx/warrior/wha/whaas.cl2 select a specific action/equipment combination; identical content may deliberately appear at many path variants. Resource names are compatibility identifiers, not original source art. Retain exact naming, dimensions and direction/frame counts from lawful specifications and target loader. The repository does not ship the base resources themselves.

Web replacement cannot reliably map by transient pointer because the same address can be reused when loading another region. The observed CLX frame header and payload have a source size and unsigned FNV-1a fingerprint. [mirror.js](../../web-port/public/classic/mirror.js) uses original size plus hash for a key, bank offset and length for replacement. Indexes are 16-byte uint32 records. FNV-1a starts at 2166136261, multiplies by 16777619 with 32-bit overflow, XORs each byte before multiply. A synthetic hash example:

```js
function key(bytes) {
  let h = 2166136261
  for (const byte of bytes) h = Math.imul(h ^ byte, 16777619)
  return [bytes.length, h >>> 0]
}
```

Do not apply this to base art and redistribute those pixels. For an engine you own/have permission to modify, a build-time stable resource ID is better if available. Check collisions during generation, use a stronger digest or exact equality if necessary, verify replacement frame and bounds before insertion, then default to the engine resource for unknown inputs. The original full catalogue generator was not retained. Although some frame banks and indexes survive privately, not every entry's source provenance could be established, so they are not part of this public repository.

Names and labels use another table, independent of pixels. Native English and French remain available; the light presentation parses complete item names and substitutes aliases without changing immutable IDs, rolls or quest progression. Recoverable runtime is alias.js and make_catalogue.py; translation input tables and compiled .mo not included.
