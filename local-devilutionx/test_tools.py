"""Exercise the native tools with synthetic inputs in a temporary directory."""
from pathlib import Path
from struct import unpack_from
import subprocess
import sys
import tempfile
import wave
import zipfile
from PIL import Image

root = Path(__file__).resolve().parent

def run(script,*args):
    subprocess.run([sys.executable,root/script,*args],check=True)

def check_frame(data, expected, cl2, header):
    pos = 10 if header else 0
    for y in range(expected.height):
        if header and y % 32 == 0 and y < 160:
            assert unpack_from('<H',data,2*(y//32))[0] == pos
        row = bytearray()
        while len(row) < expected.width:
            code = data[pos]
            pos += 1
            assert code
            if cl2 and code >= 191 or not cl2 and code < 128:
                length = 256-code if cl2 else code
                row.extend(data[pos:pos+length])
                pos += length
            else:
                assert not cl2 or code <= 127
                row.extend(bytes(code if cl2 else 256-code))
        top = expected.height-1-y
        assert row == expected.crop((0,top,expected.width,top+1)).tobytes()
    assert pos == len(data)

with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    assets = work/'resources'
    for ext, directions, header in [('cel',1,False),('cel',1,True),('cl2',8,True)]:
        w,h = 260,67
        sheet = Image.new('P',(w*2,h*directions))
        sheet.putpalette([n for n in range(256) for _ in range(3)])
        sheet.putdata([0 if x%w < 130 else 1+(x+y)%255 for y in range(sheet.height) for x in range(sheet.width)])
        sheet.save(work/'sheet.png',transparency=0)
        output = assets/f'example{int(header)}.{ext}'
        run('sprites.py',work/'sheet.png',output,'--frames','2','--directions',str(directions),
            *([] if header else ['--headerless']))
        data = output.read_bytes()
        for d in range(directions):
            base = unpack_from('<I',data,4*d)[0] if directions == 8 else 0
            count,a,b,c = unpack_from('<4I',data,base)
            assert (count,a) == (2,16)
            for i,(start,end) in enumerate([(a,b),(b,c)]):
                expected = sheet.crop((w*i,h*d,w*(i+1),h*(d+1)))
                check_frame(data[base+start:base+end],expected,ext=='cl2',header)
    source = work/'sound'
    source.mkdir()
    with wave.open(str(source/'test.wav'),'wb') as stream:
        stream.setparams((2,2,44100,0,'NONE',''))
        stream.writeframes(bytes(44100))
    for kind in ['music','sfx']:
        run('audio.py',kind,source,assets/kind)
    with wave.open(str(assets/'sfx/test.wav')) as stream:
        assert stream.getparams()[:3] == (1,2,22050)
    assert (assets/'music/test.mp3').stat().st_size > 0
    run('package.py','packed',assets,work/'emberburrow.mpq')
    run('package.py','loose',assets,work/'loose.zip')
    with zipfile.ZipFile(work/'loose.zip') as archive:
        assert archive.testzip() is None
        assert 'Emberburrow/sfx/test.wav' in archive.namelist()
        assert not any(p.endswith(('.lua','.ini')) for p in archive.namelist())
    print('Sprite, audio, MPQ and ZIP checks passed')
