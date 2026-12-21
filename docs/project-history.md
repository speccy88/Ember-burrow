# Project history and evidence

## Evidence convention

**Original** means the file is present in the recovered Sites history or the native add-on. **Reconstructed** means implemented during publication from the retained formats and working outputs. **Verified** identifies a test actually run in the current documentation effort. **Historical** identifies a result recorded by the earlier project, not rerun here. **Recommendation** is a proposed workflow. These classes matter when teaching a technique.

The latest available Sites source snapshot has 42 commits and revision 925e8b48d3381eb1d2d694676955ccdedd09ffcd. Its Git history contains the earlier standalone game, original browser binary, mirror assets, modified engine, desktop ZIP and MPQ. It is not the public GitHub history. The desktop archive's original temporary generators (including a documented native2-pack/pack.py), original PNG sources and runtime playtest harness are not present in the accessible workspace.

| Checkpoint | Evidence |
|---|---|
| 4a7a0b0 / 7eece05 (Sites) | Original WASM matches mirror.py input hash. Glue already differs from its pristine expected hash. |
| 746cd28 | Later native mod MPQ and additional custom art. |
| ea75233 | First mirror scripts and resource packs. |
| 68b5d12 | Intermediate WASM exactly matches presentation.py BASE guard. Terrain and presentation improved. |
| 79c9812 through 3733d17 | Presentation and UI iterations; final WASM bytes at 3733d17. |
| 925e8b4 | Latest available source, exact bundled runtime. |
| [51f29b3](https://github.com/speccy88/Ember-burrow/commit/51f29b32036ac0eac50a067194848a8109133310) | Initial public exclusions. |
| [b085ada](https://github.com/speccy88/Ember-burrow/commit/b085ada32dc461c7e03f76a8d8caf58d0aaf7ebe) | Source/runtime export. |
| [604a3b1](https://github.com/speccy88/Ember-burrow/commit/604a3b158a6deb2339e13c64a64061d1c6fc0ae0) | Reconstructed native encoders and packaging tools. |
| [7eb4b07](https://github.com/speccy88/Ember-burrow/commit/7eb4b07db3e2f6843e69f19652176b7a6c0563d3) | Audited graphics inventory with older desktop variants. |

## Recovered implementation

Original mirror.py, mirror_audio.py, presentation.py, adapt-browser.mjs, pack-art.cjs, make_catalogue.py, JS runtime, tests, sample-based score.py and fx.py are documented under web-port. The native Lua, manifest and synth compose.py are extracted from the Emberburrow-only MPQ. The original native art encoding tools, palette construction, prior full resource hashing/index generation, and quest map generators remain missing. Current sprites.py, audio.py, package.py, pack-mpq.mjs and test_tools.py were created after the original mod. serve.py and rebuild.sh are also publication-time wrappers. The documentation adds rebuild-wasm.sh, requirements manifests and synthetic examples.

The source history records a separate standalone Valbois adventure using selected C++ path/animation/vision routines, built by engine/build.sh with Zig. The mirror approach was chosen because a separate campaign did not preserve native progression. A handoff warns against making a second simulation or forced warp/debug exports. Other known failures included reused sprite addresses, hash-only alias collisions, stale pointer targets when motion and press arrived together, cached HUD surfaces retaining the previous world, and terrain visually matching the dark world too closely. These explain the longer-key lookup, redraw/surface synchronization and HD layering.

Upstream engine versions and validation hashes are in [the patch guide](web/wasm-patching.md). No historical asset prompt or input is claimed unless present in the retained source.
