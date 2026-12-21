-- Original Emberburrow story challenge for the three replaced quest maps.
local events = require("devilutionx.events")
local game = require("devilutionx.game")
local player = require("devilutionx.player")
local render = require("devilutionx.render")
local log = require("devilutionx.log")
log.info("Emberburrow MPQ loaded")

-- Use native quest progress, so the counter survives a save and reload.
local quests = game.QuestID
local targets = {
    {quests.PWATER, "Level 2 - Dark Passage"},
    {quests.SKELKING, "Level 3 - Tomb"},
    {quests.SCHAMB, "Level 6 - Chamber"}
}
local previous = -1
local function completed()
    local n, nextGoal = 0, nil
    for _, target in ipairs(targets) do
        if target[1] and game.isQuestDone(target[1]) then
            n = n + 1
        elseif not nextGoal then
            nextGoal = target[2]
        end
    end
    return n, nextGoal
end

events.GameStart.add(function() previous = -1 end)
events.GameDrawComplete.add(function()
    local p = player.self()
    if not p then return end
    local n, nextGoal = completed()
    if p:isOnLevel(0) then
        local message = "Lanterns " .. n .. "/3   " .. (nextGoal or "All lanterns recovered")
        render.string(message, 10, 8)
    end
    if previous >= 0 and n > previous then
        log.info("Emberburrow lantern recovered")
    end
    previous = n
end)
-- Returning to a village store restores both resources.
events.StoreOpened.add(function()
    local p = player.self()
    if p and p:isOnLevel(0) then
        p:restoreFullLife()
        if p.maxMana > 0 then p:restoreFullMana() end
    end
end)
