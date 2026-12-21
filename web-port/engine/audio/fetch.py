"""Fetch the fixed instrument / SFX selection for score.py and fx.py."""
import concurrent.futures as pool
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

GUITAR_NAME = 'SpanishClassicalGuitar-SFZ+FLAC-20190618.7z'
GUITAR_SHA = '903916921a21662d2237ade7f0e98e55de93cb7b86da219e4e10f4ad385b8f5e'
ROOT = Path(__file__).resolve().parent


def check(path, url, valid):
    path = Path(path)
    if path.is_file() and valid(path.read_bytes()):
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    stage = path.with_suffix('.part')
    subprocess.run(['curl', '-LfsS', '--max-time', '100', '--retry', '3', '--proto', '=https',
                    url, '-o', stage], check=True)
    if not valid(stage.read_bytes()):
        raise RuntimeError('Unexpected sample data in ' + str(stage))
    stage.replace(path)


def sample(row):
    dest, url, size, blob = row
    if not url.startswith('https://raw.githubusercontent.com/') or Path(dest).is_absolute() or '..' in Path(dest).parts:
        raise ValueError(dest)

    def valid(b):
        return len(b) == size and hashlib.sha1(b'blob ' + str(size).encode() + b'\0' + b).hexdigest() == blob

    check(dest, url, valid)


if __name__ == '__main__':
    unpack = shutil.which('7z') or shutil.which('7zz')
    if not unpack:
        raise RuntimeError('Install 7-Zip (7z or 7zz) first')
    check('guitar.7z', 'https://freepats.zenvoid.org/Guitar/' + GUITAR_NAME,
          lambda b: hashlib.sha256(b).hexdigest() == GUITAR_SHA)
    if not list(Path('guitar').glob('*/samples/*.flac')):
        subprocess.run([unpack, 'x', '-oguitar', 'guitar.7z'], check=True)
    rows = json.loads((ROOT/'sources.json').read_text())
    with pool.ThreadPoolExecutor(max_workers=6) as threads:
        list(threads.map(sample, rows))
    print(len(rows), 'traced source files plus the FreePats guitar')
