# WebAssembly architecture

WASM starts with magic bytes 00 61 73 6d and version 01 00 00 00. Standard sections encode types, imports, functions, tables, memories, globals, exports, code and data. Custom sections may contain names or debug metadata. Function indices and type indices are module-local. Imported functions precede defined functions in the function index space. In WAT (WebAssembly Text Format), symbolic names resolve to the correct indices when reassembled. Wasm32 pointers are 32-bit byte offsets into linear memory. Typed-array heap views interpret those bytes, not native JS object references.

The pinned build imports shared memory through Emscripten. [classic.js reserveHeap](../../web-port/public/classic.js) tries initial 256 64-KiB pages (16 MiB) and maximum 32768, 16384 or 8192 pages (2 GiB, 1 GiB or 512 MiB), with shared:true. Maximum is reservation/limit, not initial consumption. It passes one heap to the child host. The MPQ buffer, compressed and decompressed packs, decoded images, workers, JS heap, native surfaces and audio coexist with WASM memory, so memory pressure is greater than the module size.

[mirror.js](../../web-port/public/classic/mirror.js) uses HEAPU8, HEAPU32, DataView and _malloc. refresh updates views when the underlying memory changes. A CLX view is two uint32 words: frame start and compressed byte count excluding a six-byte header. The same pattern is used for UTF-8 views (pointer and length) in alias.js. Validate pointer range and length before dereferencing. Avoid copying the entire shared heap to JS; hd.js copies only bounded text before decoding because some browsers reject a shared-memory view.

```mermaid
flowchart TD
    A[WASM linear memory] --> B[Native game state]
    A --> C[Native surfaces and frame pointers]
    A --> D[Replacement arena allocated by host]
    C --> E[JS mirror import]
    D --> E
    E --> F[Pointer for draw call]
```

Imports added by the patch are in namespace mirror. Emscripten's var imports object passes Module.mirror to the instantiation. Exports setMirrorLight, refreshMirrorPalette and redrawMirror allow JS to update presentation state and refresh caches. Asyncify rewinds occur because the native game can yield to the browser. Hooks must avoid extra effects during unwind/rewind; guards in WAT are specific to this binary. Never copy an absolute pointer or global name into a new version without discovering the ABI again.

Useful verification commands: `wasm-objdump -h web-port/public/classic/devilutionx.wasm` for sections, `wasm-objdump -x ...` for imports/exports and memory types, and `wasm-validate --enable-threads ...` using the matching WABT release. Node's WebAssembly.Module validates and exposes imports without executing the module. The synthetic WASM example in [examples](../../examples/README.md) demonstrates a small independently authored module.
