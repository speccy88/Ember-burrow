# Reproducing Emberburrow

Use the exact version and evidence identifiers in [project history](docs/project-history.md). The repository is a technical reference and source/resource collection, not a complete game distribution.

## Start with the synthetic examples

Follow [examples/README.md](examples/README.md) to exercise all tool classes without retail inputs. Install Python, Node, FFmpeg and WABT; the tested desktop Python dependencies are pinned. The existing native regression test also uses exclusively synthetic files.

## Desktop

1. Install the matching DevilutionX build and supply your own legally acquired game data. Read [engine integration](docs/desktop/engine-integration.md).
2. Prepare a private working directory containing audited artwork and the legal matching palette, custom maps and audio you can supply. Native file names mirror the override paths. Use the [resource mapping](docs/assets/resource-mapping.md).
3. Generate additional sprites and audio with the documented tools; use the correct engine palette and frame dimensions. See [graphics](docs/desktop/graphics-pipeline.md) and [audio](docs/desktop/audio-pipeline.md).
4. Run package.py with loose or packed mode from local-devilutionx, then follow [INSTALL.md](local-devilutionx/INSTALL.md). Test with a new profile before using existing saves. A complete original package is not reproduced by these steps alone, because some original sources and generators are missing.

## Browser

1. Verify the release hashes and rebuild the binary with native WABT 1.0.32 and 1.0.41 as described in [WASM patching](docs/web/wasm-patching.md).
2. The included JS host is the modified historical output. Original glue is still necessary to reproduce that output from scratch.
3. Restore lawful matching support data, the appropriate replacement banks and metadata, and audited graphics into a separate working copy. See [deployment](docs/web/deployment.md).
4. Start the loopback server, select a local game archive, and follow the manual test sequence. Use a separate browser profile for save tests.

## What has been reproduced

| Subsystem | State |
| --- | --- |
| Desktop mod | Original Lua and manifest; tools validated, full installation not rerun. |
| WASM | Both binary patch stages byte-for-byte reproducible with exact tools. Full browser play not rerun. |
| Graphics | 1,278 reviewed output files; missing historical source sheets and some tooling. Synthetic CEL and CL2 tests pass. |
| Audio | Original procedural music program tested; replacement converter tested; browser sample-based rendering requires source samples and dependencies. |
| MPQ | Reconstructed packer verified synthetic data, not byte-identical historic archives. |
| Full Emberburrow | Partial reconstruction; original inputs, scripts and exact build context still needed. |

See [validation](docs/validation.md) for the evidence and remaining blockers.
