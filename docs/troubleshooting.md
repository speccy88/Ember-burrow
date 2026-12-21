# Troubleshooting

| Symptom | Check |
|---|---|
| MPQ opens but mod not visible | Matching dev build, exact filename and active profile mods directory, only one content mod enabled. |
| Engine fails to load sprite | File path, frame count/offset sentinel, row width, direction list, header type and palette. Run test_tools.py. |
| Sprite feet slide or art overlaps walls | Ground anchor and action timing are separate from crop rectangle; inspect all directions, wall depth and interpolation. |
| Color corruption | Confirm source indexed PNG transparency, index semantics, correct palette and lighting ramps. Do not blindly reuse another level's palette. |
| Silent music | Verify path, ffprobe output, engine's audio settings and supported codec; WebAudio needs user interaction. |
| Different MPQ byte hash | Original packer unavailable; compare uncompressed entry bytes and order-independent inventory. |
| WASM rebuild rejects hash | Wrong exact binary. Fetch correct input, never disable checks. |
| WAT assembly error | Native WABT version, thread flags, symbolic names, offsets, balanced stack and roundtrip. npm wrappers failed here. |
| Adapt glue rejects input | Exact upstream JS is missing; use retained verified modified glue. |
| Cannot start either world | Both worlds preload identical missing resource sets; inspect network panel for missing packs, aliases, catalogue, HD sheets, audio and support. |
| SharedArrayBuffer unavailable | HTTPS or localhost, COOP/COEP headers on documents and iframe, proper CORS/CORP, browser feature support. |
| iOS memory errors | Browser storage and MPQ buffers coexist; try fresh tab and reduce other memory consumers. Do not clear saves. |
| Click hits previous target | Ensure host event sync and second WASM patch deployed together; test motion+press on same frame. |
| Save lost after restart | Check IDBFS sync error, correct origin/profile, explicit flush and storage quota. Back up before experimenting. |
| Dark UI retains light panels | Confirm cached panel swap and redraw, exact runtime pair and panel state. |
| Unrecognized sprite visible | Fingerprint coverage gap or wrong source build; inspect frame length, hash, and safe fallback. |

The historical project reported some later floors and edge cases needed playthrough validation. Keep precise distinctions between a valid archive, a module compiled successfully, a synthetic regression test and actually playing the game.
