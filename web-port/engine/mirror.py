"""Draw-only adapter for the pinned, name-stripped 21cf11243 browser build.
Run with WABT 1.0.32 in PATH: python3 engine/mirror.py input.wasm output.wasm
Never patch a different engine build by function number.
"""
from pathlib import Path
import mirror_audio
import sys, hashlib, subprocess, tempfile, re
source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == '2d9c6eaa72f42298b3f355dca20a9c3a9ac8daff7db5137ce128dcd610c1c000'
with tempfile.TemporaryDirectory() as temp:
    wat = Path(temp)/'engine.wat'
    subprocess.run(['wasm2wat','--enable-all','--generate-names',source,'-o',wat],check=True)
    s=wat.read_text()
    idx=s.index('  (func $ze ')
    s=s[:idx]+mirror_audio.imports+'''  (import "mirror" "sprite" (func $echoSprite (param i32 i32) (result i32)))
  (import "mirror" "label" (func $echoLabel (param i32) (result i32)))
  (import "mirror" "ground" (func $echoGround (param i32 i32 i32 i32)))
  (import "mirror" "terrain" (func $echoTile (param i32 i32 i32 i32 i32)))
  (import "mirror" "palette" (func $echoPalette (param i32 i32 i32 i32) (result i32)))
  (export "refreshMirrorPalette" (func $f2693))
  (export "redrawMirror" (func $f376))
  (global $echoFirst (mut i32) (i32.const 1))
  (global $echoOn (mut i32) (i32.const 0))
  (func (export "setMirrorLight") (param $value i32)
    local.get $value
    global.set $echoOn)
'''+s[idx:]
    # Change only the pointer passed to this draw invocation. Avoid Asyncify rewinds.
    for num,arg in [(321,2),(574,2),(3164,2),(1247,3),(1251,3),(359,1)]:
        i=s.index('  (func $f%d '%num)
        idx=s.index('\n',s.index('\n',i)+1)+1
        assert '(local $l' in s[i:idx]
        hook='echoLabel' if num==359 else 'echoSprite'
        surface='local.get $p0' if num!=359 else ''
        cache=''
        if num==321:
            cache=' '.join(f'local.get $p2 i32.load offset=4 i32.const {size-6} i32.eq i32.or' for size in (50357,5580,5185))
        s=s[:idx]+f'''    global.get $echoOn
    {cache}
    global.get $g12
    i32.eqz
    i32.and
    if
      local.get $p{arg}
      {surface}
      call ${hook}
      local.set $p{arg}
    end
'''+s[idx:]
    i=s.index('  (func $f2693 ')
    idx=s.index('\n',i)+1
    while s[idx:].startswith('    (local '):
        idx=s.index('\n',idx)+1
    s=s[:idx]+'''    global.get $echoOn
    global.get $g12
    i32.eqz
    i32.and
    if
      local.get $p0
      local.get $p1
      local.get $p2
      local.get $p3
      call $echoPalette
      local.set $p1
    end
'''+s[idx:]
    # Do not fetch level CEL pixels in light mode. DrawFloor uses the
    # RenderTileFrame fast path. DrawCell also handles out-of-bounds tiles.
    # Reset at DrawAndBlit once per frame. Never touch collision data.
    for num in [1012,3226,1110]:
        i=s.index('  (func $f%d '%num)
        idx=s.index('\n',i)+1
        while s.startswith('    (local ',idx):
            idx=s.index('\n',idx)+1
        op='global.get $echoOn if return end' if num!=1110 else 'i32.const 1 global.set $echoFirst'
        s=s[:idx]+'    '+op+'\n'+s[idx:]
    # Suppress separate arch and tree-canopy overlays in the sprite pass.
    for table in [908752,908639]:
        a=s.index('i32.const '+str(table)+'\n',s.index('  (func $f3227 '))
        b=s.index('i32.load8_u\n',a)+len('i32.load8_u\n')
        assert b-a<160
        s=s[:b]+'        i32.const 0 global.get $echoOn i32.eqz select\n'+s[b:]
    anchor='        call $f3226\n'
    idx=s.index(anchor,s.index('  (func $f3227 '))+len(anchor)
    assert 'local.get $l11' in s[idx-120:idx]
    s=s[:idx]+'''        global.get $echoOn
        global.get $g12
        i32.eqz
        i32.and
        if
          global.get $echoFirst
          if
            i32.const 0
            global.set $echoFirst
            local.get $p0
            local.get $p2
            local.get $p3
            i32.const 726360
            i32.load8_u
            call $echoGround
          end
          local.get $p0
          local.get $p2
          local.get $p3
          local.get $l7
          i32.const 726360
          i32.load8_u
          call $echoTile
        end
'''+s[idx:]
    s=mirror_audio.patch(s,'global.get $echoOn')
    if '--test' in sys.argv:
        idx=s.index('  (export ')
        s=s[:idx]+''.join(f'  (export "draw{n}" (func $f{n}))\n' for n in [321,574,359,3227])+s[idx:]
    wat.write_text(s)
    subprocess.run(['wat2wasm','--enable-all',wat,'-o',sys.argv[2]],check=True)
