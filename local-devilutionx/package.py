"""Package a private directory of replacement resources. Requires Python 3.10+."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('format', choices=['loose', 'packed'])
parser.add_argument('resources', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
packed = args.format == 'packed'
output = args.output.absolute()
if output.exists() or output.suffix.lower() != ('.mpq' if packed else '.zip'):
    parser.error('Choose a new file with the matching extension')
allowed = {'.dun','.cel','.pal','.clx','.cl2','.wav','.mp3','.pcx'}
with tempfile.TemporaryDirectory() as tmp:
    stage = Path(tmp)
    names = set()
    for file in args.resources.rglob('*'):
        if file.is_symlink():
            parser.error(f'Symlink rejected: {file}')
        if file.is_dir():
            continue
        rel = file.relative_to(args.resources)
        key = rel.as_posix().casefold()
        if not file.is_file() or file.suffix.lower() not in allowed or key in names or key.startswith('-') or '\\' in key:
            parser.error(f'Unexpected input or duplicate: {rel}')
        names.add(key)
        (stage/rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file,stage/rel)
    if not names:
        parser.error('Supply your own replacement files')
    for src,dst in [('INSTALL.md','README.txt'),('MUSIC-LICENSE.md','emberburrow/LICENSE.txt'),('compose.py','emberburrow/compose.py')]:
        (stage/dst).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/src,stage/dst)
    if packed:
        shutil.copyfile(root/'manifest.ini',stage/'manifest.ini')
        lua = Path('lua/mods/emberburrow/init.lua')
        (stage/lua).parent.mkdir(parents=True)
        shutil.copyfile(root/lua,stage/lua)
    files = sorted(p.relative_to(stage).as_posix() for p in stage.rglob('*') if p.is_file())
    if packed:
        subprocess.run(['node',root/'pack-mpq.mjs'], cwd=stage, input=json.dumps(files), text=True, check=True)
        shutil.move(stage/'emberburrow.mpq',output)
    else:
        with ZipFile(output,'x',ZIP_DEFLATED) as archive:
            for file in files:
                archive.write(stage/file,'Emberburrow/'+file)
