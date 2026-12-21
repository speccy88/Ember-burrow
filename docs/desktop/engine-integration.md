# Desktop engine integration

Install a native DevilutionX release for your OS and supply the full Diablo archive obtained legally. See the upstream [installation README](https://github.com/diasurgical/DevilutionX/tree/9c2c9388771be059df9e2ffd4c8fae636cd26199) and [build instructions at the development revision](https://github.com/diasurgical/DevilutionX/blob/9c2c9388771be059df9e2ffd4c8fae636cd26199/docs/building.md). Upstream supports Linux, Windows and macOS among other platforms. The historical native smoke tests ran Linux only, using 1.5.5 and a mods/Lua-enabled build at the revision above. The web engine revision is different.

A source build is optional for the loose mod. For a development build, install the compiler, CMake, SDL2, SDL2_image and the remaining libraries specified in that revision's build guide (including libsodium, libpng, bzip2, fmt and test dependencies where appropriate). On a compatible Linux environment, use a checkout pinned to the revision, then configure and build:

```sh
git clone https://github.com/diasurgical/DevilutionX.git
cd DevilutionX
git checkout 9c2c9388771be059df9e2ffd4c8fae636cd26199
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel
```

Follow the selected revision's platform-specific package and asset-building instructions. Confirm Mods and Lua are available. This compilation was not executed in the documentation environment. The engine's original required core resources (e.g. devilutionx.mpq) must accompany the executable. Never redistribute the user's retail archive. Use Diablo mode, not Hellfire/shareware.

## Mod loading

```mermaid
sequenceDiagram
    participant P as Player
    participant E as DevilutionX
    participant M as Mod resources
    participant B as Base archive
    P->>E: Launch with matching profile
    E->>M: Resolve resource path
    alt Replacement exists
        M-->>E: Custom bytes
    else No replacement
        E->>B: Open base resource locally
        B-->>E: Base bytes
    end
    E-->>P: Render and simulate
```

This illustrates resolution intent. Override order for multiple enabled mods depends on upstream version. Use one content mod in the test profile. Check actual resource loading logs against the matching upstream loader.

- [Loose ZIP instructions](../../local-devilutionx/INSTALL.md): extract into a fresh folder (music, monsters, levels etc. at its root). For Linux from the game install directory, use `./devilutionx --diablo -n --save-dir "$HOME/Games/Emberburrow" --config-dir "$HOME/Games/Emberburrow"`. Add `--data-dir` pointing at the separate directory containing your game data if needed. Windows equivalent uses devilutionx.exe and quoted Windows paths. macOS users locate the app executable/appropriate profile per upstream instructions.
- Packed MPQ: exit the game, back up profile, create mods/ in the active save directory, put emberburrow.mpq directly there, enable Emberburrow under Settings > Mods and restart. Common locations are %APPDATA%/diasurgical/devilution/mods, ~/.local/share/diasurgical/devilution/mods or ~/Library/Application Support/diasurgical/devilution/mods. Portable installs and explicit save directories override them.
- Both: disable Randomize Quests, start a new single-player game, use the correct data file and leave unrelated content mods disabled. The -n switch skips startup movies only.

The packed edition supplies three quest replacements (Glowcap Grotto, Garden Court, Starfall Library) and three arenas. The original map files have been intentionally excluded from GitHub. Dungeon terrain, many names/dialogue/cinematics and game mechanics still come from base resources. The packed edition uses .ebs saves. Do not assume save compatibility with a different mod version, ordinary profiles or browser IDBFS. Uninstall by disabling the mod/reverting the test profile rather than deleting saved data.

Validation checklist: confirm correct engine revision and assets, Mods menu and log entry, new game and town, move/attack, enter dungeon and return, shops, save and restart. Historical tests covered Linux town on both releases plus first dungeon combat/save/reload on the dev build; no current full playthrough nor multiplayer test. See [packaging example](mpq-packaging.md).
