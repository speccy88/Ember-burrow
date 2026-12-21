# Emberburrow port source

**Modified DevilutionX engine included.** DevilutionX by diasurgical and contributors is distributed here free of charge for non-commercial use under the [Sustainable Use License 1.0](web-port/public/DevilutionX-LICENSE.md). Keep the license, modification notices and upstream credits with any redistribution. See [runtime notices](web-port/public/classic/NOTICE.txt) and [upstream credits and dependencies](https://github.com/diasurgical/DevilutionX/tree/21cf11243ca9cbe111923f277c4ffdbc711b5135). No blanket license is granted for other material.

| Directory | Contents |
| --- | --- |
| [web-port](web-port/) | Modified Emscripten WebAssembly engine, JavaScript host, patch passes, resource processing tools and tests |
| [local-devilutionx](local-devilutionx/) | Desktop mod source, Lua logic, manifest and packaging helper |

The [graphics inventory](assets/graphics/README.md) includes audited Emberburrow artwork. This source export omits retail game archives, uncertain resource bundles, standalone palette tables, audio recordings, fonts, maps, story and translation data, saves and private hosting infrastructure. It cannot be played as a standalone game. Supply your own lawfully obtained inputs locally. Do not commit generated packages or private resources.

## Technical documentation

- [Architecture and resource loading](ARCHITECTURE.md)
- [Reproduction procedures and assessments](REPRODUCING.md)
- [Project history and recovered vs reconstructed code](docs/project-history.md)
- [Engineering decisions](docs/design-decisions.md)
- Desktop: [engine integration](docs/desktop/engine-integration.md), [Lua](docs/desktop/lua-modding.md), [graphics](docs/desktop/graphics-pipeline.md), [CEL/CL2](docs/desktop/cel-cl2-formats.md), [audio](docs/desktop/audio-pipeline.md), [MPQ packaging](docs/desktop/mpq-packaging.md)
- Browser: [Emscripten](docs/web/emscripten.md), [WASM architecture](docs/web/wasm-architecture.md), [binary patching](docs/web/wasm-patching.md), [individual patches](docs/web/engine-patches.md), [graphics](docs/web/graphics-pipeline.md), [browser integration](docs/web/browser-integration.md), [deployment](docs/web/deployment.md)
- Assets: [AI generation](docs/assets/ai-generation.md), [spritesheets](docs/assets/spritesheets.md), [palettes](docs/assets/palettes.md), [resource mapping](docs/assets/resource-mapping.md), [provenance](docs/assets/provenance.md)
- [Desktop/web comparison](docs/platform-comparison.md), [troubleshooting](docs/troubleshooting.md)
- [Synthetic worked examples](examples/README.md), [validation results](docs/validation.md)
- [Contribution guidelines](CONTRIBUTING.md), [third-party notices](THIRD_PARTY_NOTICES.md)
