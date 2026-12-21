# Specific engine patches

The following links identify original source scripts. Function numbering is local to the pinned binary. Descriptions come from retained comments and code, not a complete recovered symbol map. Implementations are deterministic text transformations with assertions; validate with [wasm-patching](wasm-patching.md).

## First pass [mirror.py](../../web-port/engine/mirror.py)

Inputs: pristine upstream WASM, native WABT 1.0.32, Python and sibling mirror_audio.py. Output: the first-pass binary. Adds mirror.sprite, label, ground, terrain, palette and audio imports; exports setMirrorLight, refreshMirrorPalette (f2693), redrawMirror (f376). Globals echoOn and echoFirst store presentation enable and first tile per frame. --test also exposes draw function wrappers; do not use it for production reproduction.

| Patch area | Native path / observed identifiers | Modified mechanism |
|---|---|---|
| Sprite or label | f321, f574, f3164, f1247, f1251, f359 | Conditional local argument substitution through JS imports. Some panel sizes are monitored even in darkness for cache restoration. |
| Palette | f2693 | Swap only passed palette data pointer when enabled; native SDL palette call remains. |
| Terrain | f1012, f3226, f1110, f3227 | In light, skip original tile drawing, mark first tile per frame, pass tile position/type to JS; suppress native canopy/arch overlays. |
| Draw state | global g12 guard | Avoid Asyncify-related re-entry; engine collision and game data unchanged. |

A simplified exact first-pass instruction pattern with f321's optional cache test omitted is below. Originally the function proceeded with p2, the existing sprite view. New code conditionally replaces that local:

```wat
global.get $echoOn
global.get $g12
i32.eqz
i32.and
if
  local.get $p2
  local.get $p0
  call $echoSprite
  local.set $p2
end
```

The callback returns original pointer for unrecognized frames; the pointer stored in persistent game state is not overwritten.

## Audio helper [mirror_audio.py](../../web-port/engine/mirror_audio.py)

Invoked by first pass, not a CLI. Adds soundLoad(ptr,pathPtr) and soundPlay(ptr,volume,pan). Four function-scoped anchors are asserted unique, edits applied from highest position to lowest to avoid shifting the earlier offsets.

| Function | Behavior |
|---|---|
| f2989 | Record loaded SoundSample* and source path even in darkness |
| f2071, f3058 | Observe actual play after native checks, only when light is enabled |
| f4362 | OR light flag into native mixer mute condition |

Original mix playback clocks and completion callbacks continue to advance while muted. JS provides appropriate light effect/music. This keeps game timing and dialogue progression separate from the audio device. Browser audio unlock and volume preferences still constrain playback; memory offsets and path mapping are version sensitive.

Example from f4362 patch: the original anchor `i32.load8_u offset=100` reads a mute byte. The inserted `global.get $echoOn i32.or` combines it with the light flag. The stack still contains one i32 condition. It does not stop native playback.

## Second pass [presentation.py](../../web-port/engine/presentation.py)

Input: exact base digest, WABT 1.0.41. Output: final module. This pass broadens both signatures and UI integration. After byte-identical WABT roundtrip, it modifies:

| Area | Observed identifiers | What changed and why |
|---|---|---|
| Sprite coordinates / text | sprite import 4 arguments, label import 4; f367 and other draw paths | Pass drawing position, surface and style/rect information for HD overlay; consult actual signature declarations and JS consumers when extending |
| Language | language list and f5578 | Restrict built-in options to native English and supplied French, report code after native selection |
| Pointer target | f2210, f5931 | Record last sampled hover coordinate. Before a new live left/right press, invoke native re-evaluation if coordinates differ. Guard paused/menu/timeouts and Asyncify continuation. Prevent stale target without duplicate click |
| Progress | f3391, f386, f5528 | Start/update/complete loading plates without modifying native loading |
| Quest text and character panel | f388, f1118 | Observe actual speech index, preserve TextLines and dismissal clock; forward finished display strings for 28 stat layout entries rather than recomputing rolls |
| Menu | f1118, f1031, f1714, f3288 | Observe selected menu item/entry positions after native movement callbacks; stage clears frames and paints after native positions are known |
| Hero and creatures | f3230, f3235 | Observe movement/stride phase and clipped/interpolated native coordinates. A recognized replacement may consume that draw only |
| Objects | f3232 | Reuse resolved native displacement/lighting/selection of multi-cell objects |
| Shading | f582 | Apply replacement shading ramp only if local sprite pointer changes |
| Asyncify | g14, local continuations | Guard callbacks outside rewind; original time and state preserved |

For example, actual f582 replacement:

```wat
;; original
call $mirror.sprite
local.set $p2
;; modified (added local replacement)
call $mirror.sprite
local.tee $replacement
local.get $p2
i32.ne
if
  local.get $p3 call $shading local.set $p3
  local.get $replacement local.set $p2
end
```

This applies the proper palette lighting only when a replacement is used. It is not a global palette mutation.

## Glue [adapt-browser.mjs](../../web-port/engine/adapt-browser.mjs)

Reads the exact upstream JS digest, detects the data preRun block using the 6246924-byte package marker and the spawn.mpq substring, removes the block before arguments_ initialization and expands var imports to include Module.mirror with fallback functions. It writes modified glue to public/classic/devilutionx.js. The original support-package file remains unchanged in historical Sites; the public export lacks that resource. The required pristine glue is missing, so regeneration cannot be verified. The included final glue has been hash-verified. Treat this file and WASM as a matching pair.

## Validation

Run rebuild-wasm.sh with matching native tools, compare hashes, inspect module imports and compile it with Node. Site mirror.cjs exercised synthetic surfaces, shared memory sizes, labels and repeated switching without simulated gameplay-memory changes; see [test status](../validation.md). Actual SDL/UI, audio and game startup require lawful game input plus the missing resource packs. A passing binary hash alone does not prove behavior across devices or future builds.
