# Emberburrow desktop mod

The original Lua and manifest come from the 1.1.0 desktop mod. The music synthesis program is covered by [CC0](MUSIC-LICENSE.md). The desktop engine is installed separately. [Installation notes](INSTALL.md) describe the original releases and their historical tests.

## Packaging

The original packaging tool was absent from the Sites history. The replacement package.py uses Python 3.10+ and requires Node.js 18+ with the pinned mopaq library for packed builds. Supply a clean directory containing only your own mod resources with their in-game relative paths. Review the inputs yourself. Extension checks cannot determine ownership. Use version-specific resources for each edition.

```sh
python3 package.py loose /path/to/loose-resources Emberburrow-1.5.5.zip
python3 package.py packed /path/to/packed-resources emberburrow.mpq
```

The loose ZIP has an Emberburrow directory and excludes Lua and manifest.ini. The packed edition adds the manifest and lua/mods/emberburrow/init.lua for builds supporting the Mods menu. It provides quest tracking, store healing and the ebs save extension. Neither operation generates art, maps or sound files. The helper does not verify completeness or reproduce the original archives byte for byte.

## Native sprite and audio conversion

Run these commands from local-devilutionx with Python 3.10+, Node 18+ and FFmpeg with libmp3lame on PATH. Use a Python virtual environment.

```sh
npm ci --ignore-scripts
python -m pip install Pillow numpy scipy
python test_tools.py
```

The following examples use placeholder paths. Match the target resource names, frame dimensions, direction order and frame counts to your installation. Keep inputs, outputs and generated archives private.

```sh
python sprites.py private/actor.png private/mod/monsters/example/walk.cl2 --frames 8 --directions 8
python sprites.py private/object.png private/mod/objects/example.cel --frames 4
python sprites.py private/panel.png private/mod/ctrlpan/example.cel --frames 1 --headerless
python audio.py sfx private/effects private/mod/sfx
python audio.py music private/tracks private/mod/music
python package.py packed private/mod emberburrow.mpq
```

The replacement sprite encoder takes palette-indexed PNGs with frames across columns and one or eight direction rows. It preserves palette indices. Supply the correct palette before encoding. Use a single PNG transparency index or pass --transparent 0 if index zero should be skipped. Without transparency all pixels are opaque. The default writes 10-byte band headers. Headerless output is for plain CEL resources only. Dungeon terrain tiles with special encodings and CLX conversion are outside this tool's scope.

The audio converter preserves relative paths and writes 22,050 Hz mono 16-bit PCM effects or 44,100 Hz stereo MP3 music. It refuses overwrites. The original compose.py synthesizes town, dungeon and boss tracks alongside the script. Move the resulting MP3s into your private input directory under the required resource names.

The MPQ writer adds manifest.ini, the mod Lua script and documentation. It compresses entries and checks each against its staged input before writing the archive. The synthetic test decodes the generated sprite rows, checks audio and creates both package types. It does not launch DevilutionX.

## Recoverable artwork

The audited native graphics are in [assets/graphics/desktop](../assets/graphics/desktop). Their relative paths match the native MPQ. They do not include palettes, maps or audio. See the [graphics inventory](../assets/graphics/README.md).
