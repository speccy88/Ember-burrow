# WASM binary transformation

## Exact inputs and output

| Stage | SHA-256 |
|---|---|
| Original upstream engine | 2d9c6eaa72f42298b3f355dca20a9c3a9ac8daff7db5137ce128dcd610c1c000 |
| Mirror first pass | a9577dcc2d8fcadc7e92faad93cb9a8fda9e2c19f6f9172df2d7f0c43b932b66 |
| Final deployed engine | 12c8e00ce4b2a59149844ebf855efe8897ed23a317febec08652f89f0ea56314 |
| Required pristine glue | caa505fb13e89be7e73ac79cd47d0e099aed3344cf36e3500d368b26552f8726 |
| Actual modified glue | ff03deb76b8cd26867a4d4d7ecb00939604fd81aed543318a18d65f5f3747e5a |
| Unchanged upstream support data (not included) | 331752e4adebcd3d0254de9e9a161f264cf2746d8de5e51ebdc54a2233b0876e |

The engine input was recovered from Sites rev 7eece05, and the first-pass checkpoint from rev 68b5d12. The recovered earliest JS digest is 0775a470af33a3937a39185452433d76897a51fe1073762d7cbee21adef3f1b2, which does not satisfy adapt-browser.mjs. Every retained glue revision was checked. Do not bypass the input guard. The final modified JS remains available and can be used with the reproduced WASM.

Use the **native** WABT releases [1.0.32](https://github.com/WebAssembly/wabt/releases/tag/1.0.32) and [1.0.41](https://github.com/WebAssembly/wabt/releases/tag/1.0.41) corresponding to each pass. On tested x86-64 Linux, download the official 1.0.32 Ubuntu archive and 1.0.41 Linux x64 archive, verify published checksums where available, and extract to separate directories. The 1.0.32 release tarball checksum verified against its published checksum was ba72b461c952d9c6bd9d422ae85163d17a4e652420f9b59d05171eb075d16289. Do not substitute npm's JS/WASM WABT CLI wrapper. npm 1.0.32 disassembled but failed assembly with TypeError under Node 24; 1.0.39 assembly of the intermediate also aborted, and npm did not offer 1.0.41.

```sh
bash web-port/rebuild-wasm.sh /path/to/wabt-1.0.32/bin /path/to/wabt-1.0.41/bin
(cd web-port && sha256sum -c engine.sha256)
```

**Verified** with the native releases. Both stage hashes match and final byte comparison passes. The original scripts can be run directly:
```sh
PATH="/path/to/wabt-1.0.32/bin:$PATH" python3 web-port/engine/mirror.py web-port/upstream/devilutionx.wasm /tmp/mirror-base.wasm
PATH="/path/to/wabt-1.0.41/bin:$PATH" python3 web-port/engine/presentation.py /tmp/mirror-base.wasm /tmp/ember-final.wasm
cmp /tmp/ember-final.wasm web-port/public/classic/devilutionx.wasm
```

The preexisting rebuild.sh additionally tries to reproduce the glue. Only use it if you have both pristine upstream binaries with the expected hashes. Neither pass mutates the input files.

## Mechanism

```mermaid
flowchart TD
    A[Verify exact upstream bytes] --> B[wasm2wat with generated names]
    B --> C[Inject mirror imports and guards]
    C --> D[wat2wasm 1.0.32]
    D --> E[Verify intermediate hash]
    E --> F[Disassemble and round-trip with 1.0.41]
    F --> G[Patch presentation and input]
    G --> H[Reassemble and compare final hash]
```

The first pass disassembles with --enable-all --generate-names, inserts symbolic imports and exports before the first defined function, finds function names and exact text anchors, preserves stack-balanced control flow and assembles. The second uses --enable-threads --generate-names. It round-trips the intermediate **before** patching and rejects any byte difference. change() requires exactly one match within a named function. A source hash alone cannot guarantee a correct WAT toolchain, hence both controls.

Historical scripts contain function IDs and memory constants; the initial discovery notebook, debugger traces and symbol mapping tool are absent. Function intent is inferred from the retained code comments and observed hook consumers. For a different engine, compare a symbol-bearing/debug build against a release using source, disassembler, signatures and call graphs; trace controlled camera/UI actions, inspect pointers on inputs with a known test fixture, then confirm with independent tests. Different compiler versions can alter every number. Preserve the original, use exact anchors, maintain function signatures and operand stack balance. Add imports by symbolic names rather than manually shifting numeric call indices.

Debugging: disassemble the reference and output, diff instruction changes within functions, inspect imports and exports, validate module type and memory settings, instantiate with controlled stubs where possible, then instrument render-only hook counters. Move one patch at a time; a bad continuation during Asyncify can duplicate actions or unwind incorrectly. Never blindly replace matching bytes throughout a binary. See [specific patch inventory](engine-patches.md).
