# Design decisions

| Decision | Why | Cost |
|---|---|---|
| Reuse native game simulation | Preserve decades of game behavior and compatibility | Local base archive and engine license obligations |
| Desktop drop-in resource overrides | Avoid recompiling for each platform | Match filenames, dimensions, frame count, palettes and timing; compatibility differs by release |
| Desktop MPQ with Lua | Add story objectives and town healing with native events | Requires a mods-enabled development build and fresh isolated profile |
| Patch exact browser WASM | Historical build existed and pinning bytes made hook positions usable | Fragile ABI, no stable symbols, requires exact tool versions; future upstream updates need re-identification |
| One browser instance for both worlds | Seamless live state, no save translator | Each presentation must coexist in memory and switch cached surfaces safely |
| Hash plus frame length | Native memory addresses are reused between levels; hash alone collided | CPU cost and incomplete coverage; unknown frames fall back |
| HD transparent overlay | Control original visual identity without changing engine coordinates | Need depth ordering, cropping, interpolation and menu state tracking |
| IDBFS instead of remote save service | Browser local persistence and privacy | Origin quotas and unflushed writes |
| Asset-free public examples | Keep base retail data separate; teach mechanics safely | Cannot launch full game from clone alone |

These are observed mechanisms and engineering implications. The original team did not retain a complete written decision log. For a new engine, prefer supported mod APIs and source changes when available. Build a narrow synthetic test first. Only binary-patch software where modification is permitted; keep version-guarded transformations, ABI descriptions, original notices and repeatable verification. Never turn an unknown binary version into a best-effort patch target.
