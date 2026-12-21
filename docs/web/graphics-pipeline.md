# Browser graphics pipeline

The original [pack-art.cjs](../../web-port/engine/pack-art.cjs) and [ART.md](../../assets/graphics/web-port/ART.md) document the ImageGen-to-HD atlas workflow. The original per-resource legacy bank generation tools and source PNGs are absent. The retained WebP images and sheets.json are in [assets/graphics/web-port](../../assets/graphics/web-port/).

The HD packer uses sharp to read RGBA, partitions a nominal grid, searches nearby quiet seams (alpha above 96, penalty for moving from expected split), finds connected components and keeps material relative to the largest component. It crops occupied bounds, verifies minimum dimensions, scales to fit with a three-pixel margin without enlargement, composites onto a transparent sheet and writes WebP quality 94 and alphaQuality 100. The rectangles are stored as [x,y,width,height] arrays. Certain buildings, backgrounds and textures use custom sizing and placement. The script is project-specific and includes generated source filenames. It needs those actual source PNGs and the retained public/art tree. No claim of regenerating the original images from prompts is made.

```mermaid
flowchart TD
    A[Native CLX frame and draw coordinates] --> B[Mirror lookup by length and hash]
    B --> C[Recognized frame]
    B --> D[Unknown frame, native fallback]
    C --> E[Replacement CLX view]
    C --> F[HD canvas layer]
    F --> G[Composited visual result]
    E --> G
```

[mirror.js](../../web-port/public/classic/mirror.js) preloads the six gzip banks mirror, mirror-ui, mirror-wide, mirror-items, mirror-props, mirror-interface plus indexes, terrain, label tables, buttons, fallback/extra index, French catalogue and HD data. Each index record comprises four LE uint32s (hash, offset in bank, replacement length, original size). It validates offsets and header size 6. It accumulates banks, allocates one arena in WASM memory for data, 8-byte CLX wrappers, label buffers and lighting tables, then copies bytes and drops bank references. FNV-1a hashes header-plus-pixel-stream bytes from the observed CLX view. Lookup key is original byte length * 4294967296 + unsigned hash, guarded by a set of original sizes. Hash alone or pointer alone was insufficient. Unknown frames fall back. The position, lighting and game state are still native.

The HD renderer [hd.js](../../web-port/public/classic/mirror/hd.js) loads the sheets rectangles, story data, WebP images and typefaces. Its transparent surface has no input handlers interfering with native selection. EmberArt.draw uses drawImage with a source crop and destination anchor. actors.js uses authored front/rear/strike/rig sprites and observes native pose and interpolation. emberPaw computes foot lead and raise to reduce sliding. village.js resolves street depth, bridge steps and railing/wall ordering; underworld.js, props.js and land.js construct scenery based on engine positions and cell state. panels.js, chapters.js and alias.js render local UI and narrative presentation. Original game state remains authoritative.

Palette and indexed rendering still matter because some replacements use native CLX and cached SDL surfaces. The library switches cached panel pixels in place only when world changes and native refreshes need it. palette.js maintains a fingerprint table and derives a lookup from the native logical-to-system palette transformation. The public export intentionally omits the original encoded color rows; see [palettes](../assets/palettes.md).

Actual sprite banks contain thousands of frame index entries, many repeated; the full byte-and-length catalogue generation script is unavailable. The public art inventory is not a complete browser resource pack and cannot replace the omitted indexes by renaming a WebP file. For an entirely different engine, capture stable resource identifiers or a content hash, define normalized frame metadata, draw at authoritative coordinates and maintain a conservative fallback. Cache textures, destroy temporary buffers, and test depth ordering, UI clicks and memory on real devices.
