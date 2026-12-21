# Lua modding

The [original manifest](../../local-devilutionx/manifest.ini) selects name, description, version 1.1.0, author and saveExtension=ebs. The [original init.lua](../../local-devilutionx/lua/mods/emberburrow/init.lua) is loaded at lua/mods/emberburrow/init.lua in the packed add-on. It is not part of 1.5.5. Consult the [matching upstream source](https://github.com/diasurgical/DevilutionX/tree/9c2c9388771be059df9e2ffd4c8fae636cd26199) for its registered Lua bindings; the following calls are observed in this mod and do not claim API completeness or stability.

| Module or event | Observed usage |
|---|---|
| devilutionx.events.GameStart | Reset local previous counter |
| GameDrawComplete | Query current player, calculate completed native quests, draw text in town |
| StoreOpened | Restore full life and, if maxMana > 0, mana in town |
| devilutionx.game | QuestID.PWATER, SKELKING, SCHAMB; isQuestDone |
| devilutionx.player | self(), isOnLevel(0), restoreFullLife(), maxMana, restoreFullMana() |
| devilutionx.render | string(message, 10, 8) |
| devilutionx.log | info at load and when a lantern is recovered |

The quest counter is derived from existing quest flags each frame. It does not need a duplicate persistent counter. The previous variable only detects transitions for logging. This makes save/reload straightforward but changes game balance in stores and relies on the matching quests being enabled. It is inappropriate for a client-only web visual switch or mismatched multiplayer clients.

Minimal conceptual event handler (only for a build implementing the observed API):

```lua
local events = require("devilutionx.events")
local log = require("devilutionx.log")
events.GameStart.add(function()
    log.info("Example mod started")
end)
```

For development, install a disposable mod and verify the log before adding any rule. Use real event names from the selected revision instead of assuming another game's Lua API. Avoid writing on every frame, guard missing player references, and test save/reload. Changing map geometry, rules or available quests may break deterministic multiplayer. No multiplayer or modern Lua API exhaustiveness test has been performed.
