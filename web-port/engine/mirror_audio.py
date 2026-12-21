"""DevilutionX audio hooks. import soundLoad + soundPlay via host.
Use in place of music-patch.replace_mix. Pass light WAT expression (i32).
"""
from pathlib import Path

imports = '''  (import "mirror" "soundLoad" (func $soundLoad (param i32 i32)))
  (import "mirror" "soundPlay" (func $soundPlay (param i32 i32 i32)))
'''

def patch(src,light):
    # Record the SoundSample* and source path from LoadAudioFile even in
    # dark mode. The same sample remains valid after crossing over.
    # Only monitor actual playback after sound checks and throttling.
    # In the mixer, use the native per-stream muted branch so that timers,
    # playback position, completion callbacks and quests keep working.
    edits=[]
    for n,needle,body in [
        (2989, 'local.get $p1\n        i32.store offset=140',
            'local.get $p3 local.get $p1 call $soundLoad'),
        (2071, 'if $I63\n            local.get $l9',
            light+' if local.get $p0 i32.const 4 i32.add local.get $p1 local.get $p2 call $soundPlay end'),
        (3058, 'if $I35\n              local.get $p1',
            light+' if local.get $p1 local.get $l3 local.get $l8 call $soundPlay end'),
        (4362,'i32.load8_u offset=100', light+' i32.or')]:
        start=src.index('  (func $f%d '%n)
        end=src.index('\n  (func ',start+5)
        assert src.count(needle,start,end)==1,n
        i=src.index(needle,start,end)
        if n==2989: i=src.rindex('local.get $l4',start,i)
        elif n==4362:i+=len(needle)
        else:i+=needle.index('\n')
        edits.append((i,'\n        '+body+'\n'))
    for i,code in sorted(edits,reverse=True):
        src=src[:i]+code+src[i:]
    return src

