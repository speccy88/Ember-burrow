"""Second presentation pass for the exact 21cf11243 Emberburrow base (WABT 1.0.41).

Read a pristine *first-pass* file from git, never chain patches on a release.
Display, localized UI and pointer handling. No simulation, player or save writes.
"""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile

BASE = "a9577dcc2d8fcadc7e92faad93cb9a8fda9e2c19f6f9172df2d7f0c43b932b66"


def change(source, name, needle, replace):
    left = source.index("  (func $" + name + " ")
    right = source.index("\n  (func ", left + 1)
    if source.count(needle, left, right) != 1:
        raise ValueError("Unexpected layout in " + name + " at " + repr(needle))
    i = source.index(needle, left, right)
    return source[:i] + replace + source[i + len(needle):]


def patch(s):
    # Keep original import indices symbolic and guard Asyncify rewinds (g14).
    old = '(import "mirror" "sprite" (func $mirror.sprite (type $t3)))'
    assert s.count(old) == 1
    s = s.replace(old, '(import "mirror" "sprite" (func $mirror.sprite (param i32 i32 i32 i32) (result i32)))')
    old = '(import "mirror" "label" (func $mirror.label (type $t2)))'
    assert s.count(old) == 1
    s = s.replace(old, '(import "mirror" "label" (func $mirror.label (param i32 i32 i32 i32) (result i32)))')
    s = change(s, "f367", "call $mirror.label", "local.get $p0 local.get $p2 local.get $p3 call $mirror.label")
    # Observe draw position, outline and lighting, including held inventory items.
    for fn, pos, kind in [("f329", 1, "i32.const 0"), ("f582", 1, "local.get $p3"),
                          ("f3172", 1, "i32.const -2"), ("f1255", 2, "i32.const -1"),
                          ("f1259", 2, "i32.const -1")]:
        hook = "call $mirror.sprite"
        s = change(s, fn, hook, f"local.get $p{pos} {kind} {hook}")
    # The host ships a complete French catalogue and native English. Keep
    # only these two entries in OptionEntryLanguageCode's list, leaving the
    # final fallback (a custom .ini locale) and Asyncify guards in place.
    # f518 is the vector emplace_back(code, displayName) in this function.
    start = s.index("  (func $f2202 ")
    end = s.index("\n  (func ", start + 1)
    block = s[start:end]
    chunks = block.split("call $f518")
    assert len(chunks) == 28
    assert chunks[3].strip().endswith("i32.const 49551")   # English
    assert chunks[5].strip().endswith("i32.const 23379")   # Français
    s = s[:start] + "".join(
        chunk + ("call $f518" if idx in (3, 5, 26) else "drop drop drop")
        for idx, chunk in enumerate(chunks[:-1])
    ) + chunks[-1] + s[end:]
    # Native Settings → Language. Mirror the two-letter code after CopyUtf8
    # and before the engine's own NotifyValueChanged refreshes its menus.
    s = change(s, "f5578", "call $f370", "call $f370 local.get $p0 i32.load16_u offset=36 call $emberLanguage")
    i = s.index('  (func $setMirrorLight ')
    s = s[:i] + """  (import "mirror" "language" (func $emberLanguage (param i32)))
  (import "mirror" "story" (func $story (param i32 i32)))
  (import "mirror" "progress" (func $progress (param i32 i32)))
  (import "mirror" "stat" (func $stat (param i32 i32)))
  (import "mirror" "menu" (func $menu (param i32 i32 i32)))
  (import "mirror" "hero" (func $hero (param i32 i32 i32 i32 i32) (result i32)))
  (import "mirror" "object" (func $object (param i32 i32 i32 i32 i32) (result i32)))
  (import "mirror" "actor" (func $actor (param i32 i32 i32 i32 i32 i32 i32 i32) (result i32)))
  (import "mirror" "setting" (func $setting (param i32 i32 i32 i32 i32 i32)))
  (import "mirror" "stage" (func $stage (param i32)))
  (import "mirror" "shading" (func $shading (param i32) (result i32)))
  (global $storyId (mut i32) (i32.const -1))
""" + s[i:]
    # SDL can deliver motion and button events in the same poll. The screen
    # coordinate is then current but the highlighted tile/actor belongs to
    # the preceding frame. Remember which position CheckCursMove sampled.
    # Refresh via the very same function before HandleMouseButtonDown.
    # Stay out of the keymapper, controller, hold and button-up paths.
    i = s.index('  (func $setMirrorLight ')
    s = s[:i] + "  (global $lastHover (mut i64) (i64.const -1))\n" + s[i:]
    anchor = "i64.store offset=40\n          block $B6\n            i32.const 1012120"
    s = change(s, "f2210", anchor, """i64.store offset=40
          i32.const 981112 i64.load align=4 global.set $lastHover
          block $B6
            i32.const 1012120""")
    # MainWndProc, SDL_MOUSEBUTTONDOWN. The pinned function already uses
    # Asyncify continuation IDs 0–96. Like ProcessInput, skip paused games,
    # menus and timeouts. Only re-evaluate a live left/right press.
    anchor = """if $I292
                i32.const 981112
                local.get $p0
                i64.load offset=20 align=4
                i64.store
                i32.const 602204"""
    s = change(s, "f5931", anchor, """if $I292 (result i32)
                i32.const 981112
                local.get $p0
                i64.load offset=20 align=4
                i64.store
                i32.const 981112 i64.load align=4 global.get $lastHover i64.ne
                local.get $p0 i32.load8_u offset=16 i32.const 1 i32.eq
                local.get $p0 i32.load8_u offset=16 i32.const 3 i32.eq i32.or i32.and
                i32.const 602072 i32.load i32.const 0 i32.ne i32.and
                i32.const 981128 i32.load i32.const 2 i32.ne i32.and
                i32.const 981132 i32.load8_u
                i32.const 981232 i32.load i32.or
                i32.const 981144 i32.load i32.or
                i32.const 602204 i32.load8_u i32.or
                i32.const 981332 i32.load8_u i32.or
                i32.eqz i32.and
              else
                local.get $l4 i32.const 97 i32.eq
              end
              if
                call $f2210
                i32.const 97 global.get $g14 i32.const 1 i32.eq br_if $B1 drop
              end
              global.get $g14 i32.eqz
              if
                i32.const 602204""")
    # Observe ShowProgress / IncProgress / completion outside any palette
    # operation. The new scene replaces the plate only on first presentation.
    for name, marker, args in [
        ("f3391", "i32.const 981332\n        i32.const 1\n        i32.store8", "local.get $p0 i32.const 0"),
        ("f386", "select\n          local.tee $p0\n          i32.store\n          i32.const 389648", "i32.const -1 local.get $p0"),
        ("f5528", "i32.const 981332\n              i32.const 0\n              i32.store8", "i32.const -2 i32.const 534"),
    ]:
        s = change(s, name, marker, marker + "\n          " + args + " call $progress")
    # InitQTextMsg. Record the actual Speech index even when opened in the
    # dark world. Do not replace TextLines: they drive timing and must remain
    # available at the same scroll position when the player crosses back.
    anchor = "if $I17\n                  i32.const 972472"
    s = change(s, "f388", anchor, """if $I17
                  local.get $p0
                  i32.const 1012032
                  i32.load
                  i32.sub
                  i32.const 4
                  i32.shr_u
                  global.set $storyId
                  i32.const 972472""")
    # Leave CalculateTextPosition and the entire dismissal path live. In
    # light mode replace only the frame, translucent fill and 8-line loop.
    anchor = "local.tee $l2\n              local.get $l0\n              i32.const -64\n              i32.sub\n              local.get $l0\n              i32.const 56\n              i32.add\n              call $f329"
    s = change(s, "f1118", anchor, """local.set $l2
              global.get $g1
              if
                local.get $l2 global.get $storyId call $story
              else
                local.get $l2
                """ + anchor.split("\n", 1)[1].lstrip())
    anchor = "i32.const 585\n              i32.const 297\n              call $f759"
    s = change(s, "f1118", anchor, anchor + "\n              end")
    anchor = "loop $L1061\n"
    s = change(s, "f1118", anchor, """block $skipStory
              global.get $g1 global.get $g14 i32.eqz i32.and br_if $skipStory
            """ + anchor)
    anchor = "br_if $L1061\n              end\n            end"
    s = change(s, "f1118", anchor, anchor + "\n            end")
    # DrawChr has a 40-byte record for each of 28 layout entries. Send
    # the finished display string before native draw, including combat rolls,
    # roll modifiers, attribute totals and limits. Read only, no recalculation.
    marker = "if $I882\n"
    s = change(s, "f1118", marker, marker + """
              global.get $g1 global.get $g14 i32.eqz i32.and
              if
                local.get $l1 i32.const 40 i32.div_u
                local.get $l7 call $stat
              end
""")
    # Gmenu. Run controller movement and menu-update callbacks before
    # painting. B1576 is the regular, stack-balanced end of the menu draw.
    anchor = "if $I1603\n              block $B1604"
    s = change(s, "f1118", anchor, """if $I1603
              global.get $g1
              if
                local.get $l2
                i32.const 981232 i32.load
                i32.const 981240 i32.load
                call $menu
                br $B1576
              end
              block $B1604""")
    # DrawPlayer: use the same sub-tile movement fraction as the native
    # foot position. Only replace the sprite view used by this local draw.
    anchor = "    global.get $g14\n    i32.const 2\n    i32.eq\n    if $I0"
    s = change(s, "f3230", anchor, "    (local $stridePhase i32)\n" + anchor)
    anchor = "call $f1275\n            i32.const 1"
    s = change(s, "f3230", anchor, "call $f1275\n            local.tee $stridePhase\n            i32.const 1")
    anchor = """local.get $p0
            local.get $l5
            i32.const 24
            i32.add
            local.get $l5
            i32.const 16
            i32.add
            local.tee $l8
            call $f329"""
    s = change(s, "f3230", anchor, """global.get $g1
            if (result i32)
              local.get $p0 local.get $p1 local.get $stridePhase
              local.get $l5 i32.const 24 i32.add local.get $l6 call $hero
            else
              i32.const 0
            end
            i32.eqz
            if
              """ + anchor + "\n            end")
    # DrawObject has already resolved displacements for objects spanning
    # several cells. Retain that position, light and native selection even
    # after canInteractWith becomes false. Only consume recognized artwork.
    anchor = "local.set $p2\n    i32.const 980248"
    s = change(s, "f3232", anchor, """local.set $p2
    global.get $g1 global.get $g14 i32.eqz i32.and
    if
      local.get $p0 local.get $p1
      local.get $p2 i32.wrap_i64
      local.get $p2 i64.const 32 i64.shr_u i32.wrap_i64
      local.get $p4 call $object
      if
        local.get $l5 i32.const 128 i32.add global.set $g2
        return
      end
    end
    i32.const 980248""")
    # Capture coordinates after local clipping and interpolation; B32 is
    # the same exit as the final ClxDraw in each actor branch.
    anchor = "    global.get $g14\n    i32.const 2\n    i32.eq\n    if $I0"
    s = change(s, "f3235", anchor, "    (local $step i32)\n" + anchor)
    anchor = "call $f1275"
    s = change(s, "f3235", anchor, anchor + " local.tee $step")
    for npc, marker, actor, sprite, step in [
        (True, "            local.get $l11\n            i32.const 371376", "$p3", "$p2", "i32.const 0"),
        (False, "          i32.const 371376\n          i32.load\n          local.tee $l9", "$l4", "$l20", "local.get $step")
    ]:
        anchor = "local.set $l31\n" + marker
        s = change(s, "f3235", anchor, f"""local.set $l31
          global.get $g1
          if
            local.get $p0 local.get {actor} local.get {sprite}
            local.get $l31 i32.wrap_i64
            local.get $l31 i64.const 32 i64.shr_u i32.wrap_i64
            local.get $l7 {step} i32.const {int(npc)}
            call $actor br_if $B32
          end
""" + marker)
    # First signal separates carried items from pocket contents. The second
    # is the presentation barrier just before DrawMain, after all game UI.
    for phase, marker in [(1, "if $I1988"), (2, "if $I1999")]:
        s = change(s, "f1118", marker + "\n", marker + f"""
            global.get $g1 global.get $g14 i32.eqz i32.and
            if i32.const {phase} call $stage end
""")
    # Start with a clean frame even if UiLoadBlackBackground supplied no
    # sprite at all. Render only after every visible entry and selector has
    # been positioned by the native list. This includes keyboard navigation.
    s = change(s, "f1031", "if $I72\n", """if $I72
      global.get $g1
      if i32.const 3 call $stage end
""")
    s = change(s, "f1031", "call $f1032", """global.get $g1 global.get $g14 i32.eqz i32.and
      if i32.const 4 call $stage end
      call $f1032""")
    # Render(UiList) passes a span of name/value pairs to
    # DrawStringWithColors. Ordinary rows go through the label hook.
    s = change(s, "f1714", "if $I65\n", """if $I65
      global.get $g1 global.get $g14 i32.eqz i32.and
      if
        local.get $l2 local.get $l6 local.get $l5 local.get $l7
        local.get $l9 local.get $l10 call $setting
      end
""")
    # Credits and support scroll outside UiPollAndRender.
    s = change(s, "f3288", "call $f1032", """global.get $g1 global.get $g14 i32.eqz i32.and
      if i32.const 5 call $stage end
      call $f1032""")
    # Use the atlas's own colour ramps on substituted objects and actors.
    # Preserve non-light effects and untouched sprites.
    anchor = "call $mirror.sprite\n      local.set $p2"
    s = change(s, "f582", anchor, """call $mirror.sprite
      local.tee $replacement
      local.get $p2
      i32.ne
      if
        local.get $p3 call $shading local.set $p3
        local.get $replacement local.set $p2
      end""")
    anchor = "    global.get $g1\n    global.get $g14"
    s = change(s, "f582", anchor, "    (local $replacement i32)\n" + anchor)
    return s


def build(source, dest):
    if hashlib.sha256(source.read_bytes()).hexdigest() != BASE:
        raise ValueError("Expected first-pass Emberburrow WASM from 68b5d12")
    with tempfile.TemporaryDirectory() as temp:
        wat = Path(temp) / "engine.wat"
        wasm = Path(temp) / "engine.wasm"
        subprocess.run(["wasm2wat", "--enable-threads", "--generate-names", source, "-o", wat], check=True)
        assemble = ["wat2wasm", "--enable-threads", wat, "-o", wasm]
        subprocess.run(assemble, check=True)
        if wasm.read_bytes() != source.read_bytes():
            raise ValueError("WABT round-trip changed input bytes")
        wat.write_text(patch(wat.read_text()))
        subprocess.run(assemble, check=True)
        dest.write_bytes(wasm.read_bytes())


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
