# Native graphics pipeline

The retained desktop asset archive and guide show original animal and fantasy art replacing engine resource paths for kitten classes, creatures, vendors, objects, loading plates and menu art. Exact historical native generation scripts and uncompressed source sheets were not recovered. The current [graphics inventory](../../assets/graphics/README.md) retains encoded outputs, not the missing generator. The workflow below describes the recovered outputs and a practical reconstruction.

```mermaid
flowchart TD
    A[Original concept and directional sheet] --> B[Clean alpha and extract frames]
    B --> C[Normalize dimensions and feet]
    C --> D[Quantize with target palette]
    D --> E[Encode CEL or CL2]
    E --> F[Engine resource paths]
    F --> G[Loose ZIP or MPQ]
```

1. Specify one visual style and action per sheet, consistent direction order and a common foot anchor. Keep weapons and extremities inside cells. Separate the eight directional rows, derive frame count and expected width/height from documentation for the target resource. Don't change an attack's frame timing just because art differs.
2. Use RGBA PNGs and inspect alpha. Remove background spill and disconnected noise, preserve deliberate accessories and semitransparent antialiasing until the native quantization stage. Match each frame's bounds and bottom-center anchor; pad to a uniform size rather than trimming every frame independently. Mirror direction only if equipment and handedness are consistent.
3. Convert to an indexed PNG using a palette appropriate to the target game and region, reserve one index for transparency. Native compression distinguishes transparent skips from color index data. Maintain palette/lighting semantics, and avoid dithering when it causes flicker across animations. For loading screens the corresponding palette matters. Standalone PALs have not been published due to uncertain provenance.
4. Encode with [sprites.py](../../local-devilutionx/sprites.py), a reconstructed converter. Input must already be a palette-indexed PNG. Example from repo root: `python local-devilutionx/sprites.py private/hero.png private/mod/plrgfx/example.cl2 --frames 8 --directions 8 --transparent 0`. The placeholder filename is deliberately not a complete override; inspect actual native paths in the inventory.
5. Copy the files to their resource paths. Validate by decoding output in isolation and then observing in-game action poses and hit targets. Test walk, idle, attack, block, hit, death, spell animation and every direction, including different armor/weapon variants. Many hero paths share the same bytes.

The legacy formats do not know the semantic meaning of a frame. For common animation files a header gives offsets, CL2 is compressed and CEL can be used for objects and UI with or without band headers; CLX is an engine-specific normalized format. Read [format guide](cel-cl2-formats.md). For CLX conversion use the upstream [CLX tools](https://github.com/diasurgical/clx-conversion-tools) with appropriate width, header and sheet settings. The reconstructed encoder does not implement CLX, special dungeon tile compression, tileset maps, auto alignment or automatic palette creation.

Native dungeon tiles use engine-specific CEL tile pieces, tile composition and collision tables. Layouts can reference tile IDs from the base game; the native mod's historical DUN layouts are omitted. Replacing only the sprite should preserve dimensions, offsets and interaction geometry. Changing walkability requires matching collision/layout data and testing all pathways. The web variant renders replacement scenery over unchanged geometry instead.

## Examples from the recovered work

[Original-style hero turnaround atlas](../../assets/graphics/web-port/hd/hero.webp) shows five views used by the web renderer, while [native kitten animation](../../assets/graphics/desktop/plrgfx/warrior/wha/whaas.cl2) is an encoded eight-direction native resource. These are distinct pipelines with related visual designs, not a verified direct derivation from one retained PNG. The [synthetic example](../../examples/README.md) demonstrates the missing normalization/encoding concept on entirely new art.
