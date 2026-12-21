# Desktop and browser engineering comparison

| Concern | Native desktop | Browser mirror |
|---|---|---|
| Engine | Separate installed native C++ executable | Exact C++ engine compiled upstream to WASM, patched binary |
| Portability | OS/architecture-specific builds | Same binary on compatible browsers; shared memory needed |
| Compilation | Usually use official distribution; new source build optional | Historical adaptation of name-stripped WASM with two native WABT versions |
| Graphics | CEL/CL2/CLX/PCX, indexed palettes and SDL | Legacy replacement views plus true-color WebP overlays |
| Audio | WAV and MP3 resolved by native paths | Native mixer clock, light Web Audio overlay, sampled score/effects |
| Packaging | Loose tree or MPQ with optional manifest/Lua | Local virtual FS and separate web resource banks |
| Rendering | Native renderer loads replacements | Native draw hooks and separate transparent layer |
| Memory | Native address space and OS I/O | Shared WASM linear memory plus MPQ/decoded assets/JS |
| Files and storage | Filesystem profiles, .ebs save extension for packed mod | MEMFS game input, IDBFS saves, OPFS optional archive copy |
| Networking | Upstream transport in matching builds | Networking bridge needed for browser-specific transport, unimplemented here |
| Gameplay | Packed Lua modifies quests and shop behavior | One live simulation, presentation-only switching except input corrections |
| Deployment | Installer and user-provided archive | HTTPS or localhost, isolation headers, file picker, browser version |
| Debugging | Engine logs, resource paths, native debugger | WAT, imports/exports, heap views, JS console, network/storage tools |
| Upstream updates | Resource naming/format, Lua APIs may change | Exact offsets/signatures and JS glue contract must be rediscovered |
| Performance | Typically less resource duplication | CPU executes native simulation locally; overlays/memory and startup downloads add cost |

No performance benchmark was run for this documentation pass. The web approach favors presentation flexibility and no OS-specific client installation. The desktop approach favors native compatibility and simpler resource overrides. A stable upstream mod interface is preferable to direct binary hooks when it exposes the same features. Changes to game state must be synchronized in multiplayer; native quest maps and healing cannot safely be mixed with a presentation-only client without proving compatibility.
