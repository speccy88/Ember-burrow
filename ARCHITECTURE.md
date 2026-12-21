# Architecture

Emberburrow modifies DevilutionX, the C++ source port of Diablo and Hellfire by diasurgical and contributors. The engine implements the native simulation, dungeon generation, character and monster logic, pathfinding, quests, inventory, collision, input, rendering and saving. SDL abstracts graphics, input and audio. The upstream engine reads resources through its asset abstraction, including MPQ archives. See the [pinned upstream tree](https://github.com/diasurgical/DevilutionX/tree/21cf11243ca9cbe111923f277c4ffdbc711b5135), especially Source, CMake and docs. This reference concerns personal/non-commercial modification under the [upstream license](web-port/public/DevilutionX-LICENSE.md).

## Implementations

| Implementation | Engine | Presentation and rules |
|---|---|---|
| Desktop 1.5.5 | Separately installed DevilutionX 1.5.5 | Loose replacement resources |
| Desktop 1.1.0 mod | Mods/Lua-enabled 1.6.0-dev, tested at [9c2c9388771be059df9e2ffd4c8fae636cd26199](https://github.com/diasurgical/DevilutionX/tree/9c2c9388771be059df9e2ffd4c8fae636cd26199) | Packed replacements, quest maps, Lua objectives and town-store healing |
| Browser mirror | 1.6.0-dev-Release-21cf11243, [exact revision](https://github.com/diasurgical/DevilutionX/tree/21cf11243ca9cbe111923f277c4ffdbc711b5135) | Modified compiled WASM, local presentation hooks, HD overlays, shared simulation |
| Earlier separate Valbois adventure | Selected C++ routines compiled with Zig 0.14.1 | Custom JS game and campaign, separate storage. Historical Sites source only, outside this repository's full-engine runtime |

The desktop and web versions require the player's lawfully acquired full Diablo data. The desktop mod is not the same thing as the web mirror. The native version has some rule changes and replacement maps. The web runtime deliberately preserves the world topology and live state. No cross-client multiplayer compatibility or desktop-to-browser save migration has been demonstrated.

```mermaid
flowchart TD
    A[Player-owned game archive] --> B[DevilutionX simulation]
    C[Desktop mod resources] --> D[Native resource loader]
    D --> B
    E[Lua mod] --> B
    B --> F[Native SDL display and audio]
```

```mermaid
flowchart TD
    A[Player-owned archive] --> B[Emscripten virtual filesystem]
    B --> C[DevilutionX WASM simulation]
    C --> D[SDL canvas and audio]
    C --> E[Presentation imports]
    F[Emberburrow artwork and score] --> E
    E --> G[HD canvas and Web Audio]
    C --> H[IDBFS shared profile]
```

## Worlds and simulation

The two browser launcher choices start the same game engine with one live WASM instance. In darkness, the original rendering paths remain available using the player's base archive. In light, sprite view pointers are substituted, terrain drawing intercepted, labels translated or renamed and audio replaced. The transparent HD canvas draws a separate true-color layer at engine-issued coordinates. In-session Shift+M calls the launcher cross function, child gameControls.world, then MirrorWorld.set. It sets a WASM global, refreshes palette and cached panels, redraws and changes audio. No level regeneration, duplicate inventory or save translation occurs. Native game rules, clocks, input geometry and quest flags remain authoritative. Pointer-selection fixes in the second patch affect both worlds. The goal is to preserve state, but a regression test cannot establish every gameplay invariant.

| Feature | Shared browser world state | Platform-specific |
|---|---|---|
| Hero health, XP, items, RNG, quest flags | Native simulation | Desktop mod has its own Lua/map rules |
| Art, labels, audio | Local presentation selection | HD WebP overlays vs native indexed graphics |
| Saves | One IDBFS profile with the same native files | Desktop profile, packed .ebs extension; browser storage is origin scoped |
| Input | Native SDL game events | Browser synthesizes input from DOM/touch |
| Files | MPQ and engine resources | MEMFS/IDBFS vs operating-system files |

Read [native integration](docs/desktop/engine-integration.md), [WASM internals](docs/web/wasm-architecture.md), [engine patches](docs/web/engine-patches.md), and [platform comparison](docs/platform-comparison.md). The [reproducibility guide](REPRODUCING.md) identifies which pieces are missing.
