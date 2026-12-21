# AI-assisted visual and audio identity

The visual record [ART.md](../../assets/graphics/web-port/ART.md) preserves original ImageGen prompt text and source file references for the light-world art. It is the strongest retained evidence of art direction. Example excerpts of the project's own prompts, from sections hero, gear and village assets:

- Hero: "five separate disembodied HOODED HEAD sprites of this same adorable kitten on transparent background" and five views from front, three-quarter right, profile, three-quarter rear to back.
- Gear: "EXACTLY 16 individual equipment icons on transparent background, arranged on a precisely regular invisible 4-column 4-row grid."
- Monster: original fictional creatures in a 4 × 4 atlas, same three-quarter viewpoint, with specific body plans (stone biped, field mouse, clockwork soldier, ferret, ram, bat and others).

These are retained prompts, not newly invented historical instructions. See their full context and source names in the artwork record. Some entries are labeled intermediate and one contains an incomplete prompt fragment. No original pre-atlas PNGs were recovered. The deployed WebP sheets are available. Generation with a nondeterministic model cannot guarantee byte-identical artwork even with the same prompt.

The art direction uses warm lanterns, woodland and machinery motifs, colored gems, animal adventurers, crisp silhouettes and inviting isometric scenes. Region presentation follows village, mine, aqueducts, geodes and forge. Gear, heads, bodies and action references share a palette and line treatment. Character/monster generation separates front, rear and attack poses; the HD engine assembles bodies and motion using runtime animation data. Native eight-direction sprite conversion is separate and the original native generation code is missing.

| Retained visual | What it illustrates |
|---|---|
| [Hero head atlas](../../assets/graphics/web-port/hd/hero.webp) | Consistent directional character design |
| [Costume atlas](../../assets/graphics/web-port/hd/torso.webp) | Rigged parts with matching perspective |
| [Monster sheet](../../assets/graphics/web-port/hd/monsterClean.webp) | Distinct creature silhouettes |
| [Village art](../../assets/graphics/web-port/hd/villageHD.webp) | Architectural forms at a shared angle |
| [Mine loading illustration](../../assets/graphics/web-port/hd/chapterMine.webp) | Region art |
| [Gear atlas](../../assets/graphics/web-port/hd/gear.webp) | Cropped and packed item slots |

The original packer automates slicing, quiet-seam search, component filtering, bounds, resizing and metadata. Art direction, choosing outputs, inspecting transparent gaps, exact layout source decisions and in-game checks required iterative human/assistant judgment. Historical intermediate sources are absent, so there is no complete before/after image pair from the original process. The synthetic example generates both an indexed source and compatible native frames/HD atlas as a reproducible visual progression.

Sound is a separate pipeline. Original synth compose.py creates fully procedural native pieces (see [native audio](../desktop/audio-pipeline.md)). The later browser score.py composes seven instrumental pieces through seeded event scheduling and legally sourced instrument recordings. See its [source and credits](../../web-port/engine/audio/README.md), fetch.py and sources.json. fetch.py uses pinned sources; verify each grant and preserve credit. The generator indexes samples by pitch, selects nearest sample with deterministic variation, resamples pitch via rational resample_poly ratios, trims noise, filters and shapes envelopes, pans into stereo plus reverb/echo buses. Mix tails wrap around loop boundaries and loudness is near -18.8 LUFS. The browser conductor (public/audio/score.js) transitions between cues, retains previous playback position and uses Web Audio.

fx.py converts licensed samples to mono 44.1 kHz, resamples when needed, removes rumble with a 53 Hz high-pass, clips silence or crossfades loops, normalizes by peak and short-window RMS, concatenates effects with 87 ms padding and emits foley.mp3 plus foley.json sample offsets. sound.js maps events to clips, varies pitch and pan and includes seeded procedural fallback synths. The retained dependencies are listed in engine/audio/requirements.txt. Fetching and rendering the whole third-party bank was not necessary for synthetic validation and has not been tested in this documentation pass; some historical versions may be unavailable. The programmatic music test uses no external samples.
