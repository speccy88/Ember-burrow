# Emscripten and the upstream browser build

DevilutionX is C++ software. A normal native compiler emits machine code for the target operating system/CPU. Emscripten uses Clang/LLVM and the WebAssembly linker to emit WASM, JavaScript integration code and, when configured, packaged resources. The browser validates and compiles WASM into machine instructions for its local CPU. SDL's browser backend implements windows using canvas, input using browser events and audio using browser audio APIs. JavaScript glue supplies imports, manages memory, initializes runtime and exposes filesystem and C-call wrappers. WASM is not a GPU API, emulator or remote stream.

```mermaid
flowchart TD
    A[C++ engine and dependencies] --> B[LLVM and Emscripten]
    B --> C[WASM machine-independent module]
    B --> D[JS runtime and resource bundle]
    C --> E[Browser WASM execution]
    D --> E
    E --> F[Canvas, Web Audio, input, storage]
```

The original upstream release identified by the retained [NOTICE](../../web-port/public/classic/NOTICE.txt) is 1.6.0-dev-Release-21cf11243 ([source revision](https://github.com/diasurgical/DevilutionX/tree/21cf11243ca9cbe111923f277c4ffdbc711b5135)). The exact Emscripten SDK version, compiler flags, link command and build environment were not recovered. Upstream [building.md](https://github.com/diasurgical/DevilutionX/blob/21cf11243ca9cbe111923f277c4ffdbc711b5135/docs/building.md), CMake and workflows are the source for a new build. A fresh build can change function order, offsets, optimization and Asyncify transformations even from identical C++ source.

Emberburrow's mirror port **patches an existing compiled binary**. It does not compile the full C++ engine in this repository. The older standalone Zig-built adventure had a different, small WASM and JS simulation. That build is not interchangeable with this one.

| File | Role |
|---|---|
| upstream/devilutionx.wasm | Exact original engine module recovered for reproducibility |
| public/classic/devilutionx.wasm | Patched engine |
| public/classic/devilutionx.js | Modified Emscripten glue |
| devilutionx.data | Original upstream support package, unchanged in the Site and intentionally omitted |
| host.js | Configuration, virtual FS, profile, input, audio and UI control |
| mirror.js | Presentation bridge and resource bank loader |

Emscripten reference: [Compiling C/C++ to WebAssembly](https://emscripten.org/docs/compiling/index.html), [Module API](https://emscripten.org/docs/api_reference/module.html), [file system API](https://emscripten.org/docs/api_reference/Filesystem-API.html) and [pthreads](https://emscripten.org/docs/porting/pthreads.html). The [patch guide](wasm-patching.md) explains why using emcc on these scripts is not the historical build procedure.
