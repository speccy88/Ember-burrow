"""Convert a private audio tree to mono WAV effects or stereo MP3 music."""
import argparse
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('kind', choices=['sfx', 'music'])
parser.add_argument('source', type=Path)
parser.add_argument('destination', type=Path)
args = parser.parse_args()
music = args.kind == 'music'
options = (['-ar','44100','-ac','2','-c:a','libmp3lame','-b:a','160k'] if music else
           ['-ar','22050','-ac','1','-c:a','pcm_s16le'])
source = args.source.resolve()
dest = args.destination.resolve()
if not source.is_dir() or dest.is_relative_to(source):
    parser.error('Use a source directory and a separate output tree')
jobs = {}
for file in sorted(source.rglob('*')):
    if file.is_symlink():
        parser.error(f'Symlink rejected: {file}')
    if file.suffix.lower() not in {'.flac','.wav','.aiff','.ogg','.mp3','.m4a'} or not file.is_file():
        continue
    out = dest/file.relative_to(source).with_suffix('.mp3' if music else '.wav')
    if out.exists() or str(out).casefold() in jobs:
        parser.error(f'Duplicate or existing output: {out}')
    jobs[str(out).casefold()] = file, out
if not jobs:
    parser.error('No supported audio inputs')
for file, out in jobs.values():
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg','-nostdin','-v','error','-n','-i',file,'-map','0:a:0',
                    '-map_metadata','-1',*options,out],check=True)
