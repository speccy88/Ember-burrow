# Emberburrow browser runtime

The included [modified DevilutionX WASM](public/classic/devilutionx.wasm) and [Emscripten host](public/classic/devilutionx.js) match Sites source revision 925e8b48. See [license](public/DevilutionX-LICENSE.md) and [modification notice](public/classic/NOTICE.txt). Upstream [1.6.0-dev-Release-21cf11243](https://github.com/diasurgical/DevilutionX/tree/21cf11243ca9cbe111923f277c4ffdbc711b5135) was already compiled with Emscripten. The project modifies that binary. A new C++ build can have different function numbers and memory offsets.

## Verify or reproduce the engine

From this directory run the following checks with Node 20+ and Linux coreutils.

```sh
sha256sum -c engine.sha256
node tests/host-languages.cjs
node -e "new WebAssembly.Module(require('fs').readFileSync('public/classic/devilutionx.wasm'))"
```

To reproduce the modifications, supply pristine devilutionx.wasm and devilutionx.js from that exact browser release, Python 3, Node, Bash and both WABT bin directories.

```sh
bash rebuild.sh /path/to/upstream /path/to/wabt-1.0.32/bin /path/to/wabt-1.0.41/bin
```

The script checks the original inputs, applies mirror.py with mirror_audio.py, applies presentation.py, adapts the JS glue and compares both outputs to the published runtime. Keep the version checks enabled. No upstream compiler or build cache is bundled.

## Private integration

The launcher and iframe are under documents. Run python3 serve.py and open http://127.0.0.1:8080/classic.html for a local integration test. The server sets cross-origin isolation headers and has no archive delivery route. Use the local file picker. Keep DIABDAT.MPQ outside public.

Both worlds preload resources. Restore your own matching public tree before launching, including classic/devilutionx.data (SHA-256 331752e4adebcd3d0254de9e9a161f264cf2746d8de5e51ebdc54a2233b0876e), mirror packs and indices, HD sheets, fonts, UI images, audio, catalogues and tables. See public/classic/mirror.js for the required files. The private palette rows were removed from palette.js. Supply globalThis.EmberPaletteRows before initialization as [hash, base64 palette, cycle] rows if needed. The default is empty. The full resource regression is node tests/mirror.cjs.

The optional engine/make_catalogue.py tool needs polib, the matching Translations/fr.po and private engine/fr-changes.json and engine/affixes.json. The HD packer uses sharp and private source sheets. See engine/audio/README.md for audio dependencies. The audio source list is metadata only. Check third-party licenses before distributing any generated output. The original Sites checkout did not include generators for every packed resource.

## Recoverable artwork

The audited WebP artwork and atlas coordinates are in [assets/graphics/web-port](../assets/graphics/web-port). Copy them into the corresponding public directories as described in the [graphics inventory](../assets/graphics/README.md). Other inputs are still required.

The recovered pristine WASM is now included under [upstream](upstream/README.md). The independently verified WASM-only reproduction command is:

```sh
bash rebuild-wasm.sh /path/to/wabt-1.0.32/bin /path/to/wabt-1.0.41/bin
```

Both passes are byte-identical to their historical outputs. The pristine JS glue required by the older combined wrapper has not been recovered.
