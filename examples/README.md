# Copyright-safe reproducible examples

Run from the repository root on Linux, macOS or WSL. Install Python 3.10+, Node 18+, FFmpeg (with libmp3lame), and WABT. All example inputs are independently generated; no game data is used. Outputs go under ignored examples/out. The sprite palette is deliberately synthetic and must not be confused with the engine palette.

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r local-devilutionx/requirements.txt
(cd local-devilutionx && npm ci --ignore-scripts)
python examples/make_demo.py
python local-devilutionx/sprites.py examples/out/sprite.png examples/out/encoded/actor.cl2 --frames 4 --directions 8
python local-devilutionx/sprites.py examples/out/cel.png examples/out/encoded/object.cel --frames 4
python local-devilutionx/audio.py sfx examples/out/input-audio examples/out/sfx
python local-devilutionx/audio.py music examples/out/input-audio examples/out/music
python local-devilutionx/package.py packed examples/out/encoded examples/out/demo.mpq
python local-devilutionx/package.py loose examples/out/encoded examples/out/demo.zip
python examples/patch_demo.py
node examples/check_demo.mjs
python local-devilutionx/test_tools.py
```

Run in an empty output directory to avoid overwrite guards. The demo MPQ contains arbitrary synthetic names, so it tests the archive rather than claiming to be a playable mod.

| Example | Output and validation |
| --- | --- |
| 1. Generate animated sprite | sprite.png is a 128×256 indexed atlas of four 32×32 frames and eight rows; transparent index 0. |
| 2. Native conversion | actor.cl2 includes eight frame-list offsets; object.cel is a single list. test_tools.py independently decodes CEL and CL2 rows and checks the source pixels. |
| 3. HD sprite | hd.webp is 256×512 RGBA, lossless; hd.json describes crops. |
| 4. Audio conversion | Inspect sfx/tone.wav (22,050 Hz mono PCM) and music/tone.mp3 (44,100 Hz stereo) with ffprobe. |
| 5. Procedural music | See below; original compose.py writes a full track. |
| 6. MPQ | demo.mpq. The packer reopens each entry and compares it to its source. demo.zip can also be checked with python -m zipfile -t. |
| 7. Override | Use the separate minimal music example below for an actual engine path. |
| 8. WASM | Original and patched modules return 7 and 12; Node verifies the behavior. |
| 9. Browser resource | Serve this directory and open demo.html; the atlas fetch and image decode produce an animated view. |
| 10. Tests | test_tools.py validates sprite decoding, audio, packed and loose outputs. |

## Generate a music override

```sh
mkdir -p examples/out/synth examples/out/minimal-mod/music
cp local-devilutionx/compose.py examples/out/synth/
python examples/out/synth/compose.py town
cp examples/out/synth/town.mp3 examples/out/minimal-mod/music/dtowne.mp3
python local-devilutionx/package.py loose examples/out/minimal-mod examples/out/music-override.zip
```

The original synthesis script constructs a 72-second stereo town arrangement from programmatic sound sources. Confirm file duration and format using ffprobe. Install the loose resources using the [native guide](../local-devilutionx/INSTALL.md), supply your own lawful game data and listen in town. Back up saves and test with a fresh profile. Resource lookup and playback require the matching native engine version; archive verification alone cannot confirm playback.

## Browser test

```sh
python -m http.server 8081 --bind 127.0.0.1 --directory examples
```

Open http://127.0.0.1:8081/demo.html. Expect four frames cycling through eight directions. This demo is independent of DevilutionX and uses ordinary canvas drawing. The actual engine integration is explained in [browser graphics](../docs/web/graphics-pipeline.md).
