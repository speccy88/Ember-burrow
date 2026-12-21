"""Regenerate the site's French catalogue from the pinned upstream fr.po.

Usage: python3 engine/make_catalogue.py path/to/Translations/fr.po (requires polib).
Emit the catalogue and its display-only item grammar. Save identifiers stay intact.
"""
import json
from pathlib import Path
import sys
import polib

here = Path(__file__).resolve().parent
source = polib.pofile(sys.argv[1])
by_key = {(entry.msgid, entry.msgctxt): entry for entry in source if not entry.obsolete}
assert len(by_key) == 2188, "Use the exact engine revision in NOTICE.txt"
for key, context, value in json.loads((here / "fr-changes.json").read_text()):
    entry = by_key[(key, context)]
    if entry.msgid_plural:
        assert isinstance(value, list) and len(value) == 2, key
        entry.msgstr_plural = dict(enumerate(value))
    else:
        assert isinstance(value, str), key
        entry.msgstr = value
    entry.flags = [flag for flag in entry.flags if flag != "fuzzy"]
assert all(entry.translated() for entry in by_key.values())
source.save_as_mofile(str(here.parent / "public/classic/mirror/fr.mo"))

# Names are assembled in different orders by the engine. Emit only the
# translated components, never derive an item's identity from save data.
# Use stable gettext keys so reordering the input doesn't affect the result.
term_groups = {
    "base": [
        "Armor", "Staff", "Short Sword", "Buckler", "Club", "Short Bow",
        "Short Staff", "Sword", "Dagger", "Cap", "Skull Cap", "Helm",
        "Full Helm", "Crown", "Great Helm", "Cape", "Rags", "Cloak",
        "Robe", "Quilted Armor", "Leather Armor", "Hard Leather Armor", "Studded Leather Armor", "Ring Mail",
        "Mail", "Chain Mail", "Scale Mail", "Breast Plate", "Plate", "Splint Mail",
        "Plate Mail", "Field Plate", "Gothic Plate", "Full Plate Mail", "Shield", "Small Shield",
        "Large Shield", "Kite Shield", "Tower Shield", "Gothic Shield", "Falchion", "Scimitar",
        "Claymore", "Blade", "Sabre", "Long Sword", "Broad Sword", "Bastard Sword",
        "Two-Handed Sword", "Great Sword", "Small Axe", "Axe", "Large Axe", "Broad Axe",
        "Battle Axe", "Great Axe", "Mace", "Morning Star", "War Hammer", "Hammer",
        "Spiked Club", "Flail", "Maul", "Bow", "Hunter's Bow", "Long Bow",
        "Composite Bow", "Short Battle Bow", "Long Battle Bow", "Short War Bow", "Long War Bow", "Long Staff",
        "Composite Staff", "Quarter Staff", "War Staff", "Ring", "Amulet",
    ],
    "prefix": [
        "Tin", "Brass", "Bronze", "Iron", "Steel", "Silver",
        "Platinum", "Mithril", "Meteoric", "Strange", "Useless", "Bent",
        "Weak", "Jagged", "Deadly", "Heavy", "Vicious", "Brutal",
        "Massive", "Savage", "Ruthless", "Merciless", "Clumsy", "Dull",
        "Sharp", "Fine", "Warrior's", "Soldier's", "Lord's", "Knight's",
        "Master's", "Champion's", "King's", "Vulnerable", "Rusted", "Strong",
        "Grand", "Valiant", "Glorious", "Blessed", "Saintly", "Awesome",
        "Godly", "Red", "Crimson", "Garnet", "Ruby", "Blue",
        "Azure", "Lapis", "Cobalt", "Sapphire", "White", "Pearl",
        "Ivory", "Crystal", "Diamond", "Topaz", "Amber", "Jade",
        "Obsidian", "Emerald", "Hyena's", "Frog's", "Spider's", "Raven's",
        "Snake's", "Serpent's", "Drake's", "Dragon's", "Wyrm's", "Hydra's",
        "Angel's", "Arch-Angel's", "Plentiful", "Bountiful", "Flaming", "Lightning",
    ],
    "suffix": [
        "quality", "maiming", "slaying", "gore", "carnage", "slaughter",
        "pain", "tears", "health", "protection", "absorption", "deflection",
        "osmosis", "frailty", "weakness", "strength", "might", "power",
        "giants", "titans", "paralysis", "atrophy", "dexterity", "skill",
        "accuracy", "precision", "perfection", "the fool", "dyslexia", "magic",
        "the mind", "brilliance", "sorcery", "wizardry", "illness", "disease",
        "vitality", "zest", "vim", "vigor", "life", "trouble",
        "the pit", "the sky", "the moon", "the stars", "the heavens", "the zodiac",
        "the vulture", "the jackal", "the fox", "the jaguar", "the eagle", "the wolf",
        "the tiger", "the lion", "the mammoth", "the whale", "fragility", "brittleness",
        "sturdiness", "craftsmanship", "structure", "the ages", "the dark", "the night",
        "light", "radiance", "flame", "fire", "burning", "shock",
        "lightning", "thunder", "many", "plenty", "thorns", "corruption",
        "thieves", "the bear", "the bat", "vampires", "the leech", "blood",
        "piercing", "puncturing", "bashing", "readiness", "swiftness", "speed",
        "haste", "balance", "stability", "harmony", "blocking",
    ],
}
# Item-only light-world wording. A suffix is stored without English "of".
variants = json.loads((here / "affixes.json").read_text())
terms = {}
for group, keys in term_groups.items():
    rows = [[key, by_key[(key, None)].msgstr] for key in keys]
    for locale in (0, 1):
        assert len({row[locale].casefold() for row in rows}) == len(keys), group
    for row in rows:
        if row[0] in variants:
            value = variants.pop(row[0])
            assert group != "base" and len(value) == 2 and all(value)
            if group == "suffix":
                assert not value[0].lower().startswith("of ")
            row.extend(value)
    terms[group] = rows
assert not variants, variants
assert not set(row[1].casefold() for row in terms["prefix"]) & set(
    row[1].casefold() for row in terms["suffix"]
)
lines = ["// Generated by engine/make_catalogue.py from the bilingual engine catalogue.",
         "const EmberItemTerms={"]
for group, rows in terms.items():
    lines.append(f"  {group}:[")
    for row in rows:
        lines.append("    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) + ",")
    lines.append("  ],")
lines.append("};")
(here.parent / "public/classic/mirror/terms.js").write_text("\n".join(lines) + "\n", encoding="utf-8")
