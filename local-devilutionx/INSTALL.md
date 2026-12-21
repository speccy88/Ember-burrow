Emberburrow 1.1.0 for DevilutionX
================================

This is a native add-on for the full game in Diablo mode. Everyone needs
their own working DevilutionX installation with its core files, including
devilutionx.mpq, and their own DIABDAT.MPQ. Share the mod by itself.
Never replace or distribute the original archives. Shareware lacks the
required quests. Hellfire content is outside the scope of this mod.

The native mod changes the three hero classes into kitten adventurers.
All nine residents have animated animal sprites. Three sheep share one
sprite set. This release updates 24 creature families, including a bear
with a mallet, a clockwork king, a ram sorcerer and a fiery dragon. Some
characters share a design because the engine uses the same sprites for
them. For example, Lazarus and the Counselors use the ram sorcerer.
Names and dialogue still come from the base game.
The mod includes other creature sprites, objects, nine loading screens,
music, effects, palettes, a new single-player panel and six layouts.
It still uses base terrain, regular dungeon generation, quests, voices, cutscenes and other base content.
Some of that material can be frightening. Parents should preview it.
Launch with -n to skip the startup videos.
The separate browser game has an original story, art and gentle mode.
Saves and maps do not transfer between editions.

Packed mod for DevilutionX 1.6.0-dev
------------------------------------
Use a desktop build with support for packed mods, Lua and the Mods menu.
The Linux build used for the startup check was based on commit
9c2c9388771be059df9e2ffd4c8fae636cd26199.
Project and builds at https://github.com/diasurgical/DevilutionX

1. Quit the game. Back up your saves. Create a folder named mods inside
   the save directory if necessary. Common locations include

   Windows    %APPDATA%\diasurgical\devilution\mods\
   Linux      ~/.local/share/diasurgical/devilution/mods/
   macOS      ~/Library/Application Support/diasurgical/devilution/mods/

   For a portable install or --save-dir, use that save folder instead.
2. Put emberburrow.mpq directly inside mods. Keep the exact lowercase
   name. Do not extract it or add a second directory named emberburrow.
3. Start DevilutionX. Enable Emberburrow under Settings > Mods. Disable
   other content mods and restart. The startup theme and menu should
   change. The packed version uses a separate .ebs save extension.
4. Choose Diablo mode. Turn off Settings > Gameplay > Randomize Quests
   before starting a NEW single-player game. Check for the lantern count
   in town. Opening a town store restores health and mana.
5. To return to ordinary play, disable the mod and restart. Keep any .ebs
   saves with the matching mod version.

If the mod does not appear, check the filename, the active save folder,
the build and Lua support. A separate earlier loose package supports 1.5.5.

Loose package for DevilutionX 1.5.5
-----------------------------------
The earlier edition needs loose files and omits the Lua counter, shop healing
and custom save extension. Use the separate Emberburrow-1.5.5.zip.
Unzip into an empty Games directory in your home folder. The resulting
Emberburrow folder should directly contain music, monsters, levels, etc.
Use a fresh profile for the mod. Keep your usual saves separate.

Run one of these commands from the game installation directory, keeping
the quotes. Adjust the paths if you extracted the folder elsewhere.

Windows Command Prompt
devilutionx.exe --diablo -n --save-dir "%USERPROFILE%\Games\Emberburrow" --config-dir "%USERPROFILE%\Games\Emberburrow"

Linux
./devilutionx --diablo -n --save-dir "$HOME/Games/Emberburrow" --config-dir "$HOME/Games/Emberburrow"

If DIABDAT.MPQ is in your ordinary save directory instead of the game
installation directory, append --data-dir followed by the quoted path
of the folder containing your data files. The -n flag skips startup
videos only. Set Randomize Quests to off and start a fresh single-player
game. Launch normally without these options to return to your usual saves.

Finding the new maps
---------------------
The native game uses its usual names for the entrances.

Glowcap Grotto, level 2, A Dark Passage
Clear all 15 creatures. Check both routes around the island. Visit Pepin.

Garden Court, level 3, King Leoric's Tomb
Cross the galleries and defeat the crowned keeper. Six levers control
three optional shortcuts.

Starfall Library, level 6, The Chamber of Bone
Read the Mythical Book on level 6 to reveal the entrance. Take the side
passage or use two shortcut levers. Read the Ancient Tome inside.

Use the stairs near each arrival point to return to the main dungeon.

Three extra arena layouts are included for compatible multiplayer setups.
Use /arena 1 for Pillar Court, /arena 2 for Split Forge and /arena 3 for
Sunwheel from multiplayer town. All players need matching versions.
Availability depends on multiplayer mod support. Online play is untested.

Checks and credits
------------------
The MPQ was checked using the DevilutionX archive reader. Prior tests covered
native sprite decoding, music, and map connectivity in 16 configurations
with the full game's collision data. Linux playtests with full data
covered creating a character and reaching town on both builds. The
1.6.0-dev tests also covered entering the first dungeon, combat, saving
and reloading. Later quests, online play and other platforms have not
had a full playthrough.

The mod contains original additions only. You may pass this free add-on
along with these instructions. No base game files or engine are included.
The original music and synthesis source are CC0. See LICENSE.txt and
compose.py in the emberburrow directory.
