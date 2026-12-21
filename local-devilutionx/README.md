# Emberburrow desktop mod

The original Lua and manifest come from the 1.1.0 desktop mod. The music synthesis program is covered by [CC0](MUSIC-LICENSE.md). The desktop engine is installed separately. [Installation notes](INSTALL.md) describe the original releases and their historical tests.

## Packaging

The original packaging tool was absent from the Sites history. The replacement package.py uses Python 3.10+ and requires smpq on PATH for packed builds. Supply a clean directory containing only your own mod resources with their in-game relative paths. Review the inputs yourself. Extension checks cannot determine ownership. Use version-specific resources for each edition.

```sh
python3 package.py loose /path/to/loose-resources Emberburrow-1.5.5.zip
python3 package.py packed /path/to/packed-resources emberburrow.mpq
```

The loose ZIP has an Emberburrow directory and excludes Lua and manifest.ini. The packed edition adds the manifest and lua/mods/emberburrow/init.lua for builds supporting the Mods menu. It provides quest tracking, store healing and the ebs save extension. Neither operation generates art, maps or sound files. The helper does not verify completeness or reproduce the original archives byte for byte.
