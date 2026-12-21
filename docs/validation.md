# Validation record

## Executed in the documentation environment

| Test | Result |
| --- | --- |
| Fresh Python environment with pinned Pillow, NumPy and SciPy, npm ci for mopaq | Passed |
| local-devilutionx/test_tools.py | Passed: independent decoding of two CEL variants and eight-direction CL2, FFmpeg audio conversion, seven or more MPQ entries checked by packer, ZIP integrity |
| Original compose.py town | Passed; MP3 produced, ffprobe confirmed 72 s, 48 kHz stereo |
| examples/make_demo.py, CEL/CL2 encoding, both FFmpeg conversions, MPQ/ZIP packaging | Passed, seven MPQ entries verified |
| examples/patch_demo.py and check_demo.mjs | Passed; original export returned 7 and patched export returned 12 |
| web-port/rebuild-wasm.sh with native WABT 1.0.32 and 1.0.41 | Passed; first and final outputs match expected hashes exactly |
| Final module wasm-validate --enable-threads; engine.sha256 | Passed |
| Published host-languages.cjs | Passed FR/EN initialization flow, error handling and teardown using mocks |
| Recovered historical source checkout: mirror.cjs, host-languages.cjs, audio.cjs | Passed resource/memory regression, 2,452 labels, 100 world switches, audio cue/foley mocks, loader cases |
| Earlier independent StormLib roundtrip comparison | Historical check: 1,348 resource payloads compared within 1,353-entry reconstructed archive |

Native WABT command-line release executables were used. npm-packaged WABT 1.0.32 and 1.0.39 did not complete the required conversion; do not substitute them.

## Not verified by these checks

No new full native gameplay test or complete browser session was performed. Those require the matching lawful base game, auxiliary resource inputs and engine environments. The synthetic browser atlas page was created but not visually tested in a browser. The entire engine was not recompiled from C++ source. Exact pristine JS glue, all original native conversion scripts, palette construction, custom map sources, and original resource-bank generation are not recovered. These are specific limits, not evidence that the implementation cannot work. The original music sample-based web pipeline dependencies were recorded, not installed and rerendered.

## Repository review

The prior main history at 7eb4b07db3e2f6843e69f19652176b7a6c0563d3 comprises four commits. File paths throughout that history were checked for MPQ, ZIP, palette, dungeon, audio, data, private-key and environment-file extensions. A text pattern scan checked for recognizable GitHub/OpenAI/AWS credential formats and private-key markers. No matches were found in those limited checks. This is not an exhaustive content or legal audit. The existing 1,278 graphics files were reviewed by the previous asset provenance pass. The new additions are technical documents, synthetic generators, code/dependency metadata and the exact upstream engine with its retained notices. No history rewrite was performed.

Repeat the tests when changing encoders or runtime patches. For a private full validation, follow the manual checklists in [native integration](desktop/engine-integration.md) and [browser deployment](web/deployment.md).
