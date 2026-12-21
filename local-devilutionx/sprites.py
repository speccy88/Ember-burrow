"""Convert indexed PNG sheets to classic bottom-up CEL or CL2 sprite lists."""
import argparse
from itertools import groupby
from pathlib import Path
from struct import pack
from PIL import Image


def row_bytes(row, transparent, cl2):
    result = bytearray()
    for empty, pixels in groupby(row, lambda p: p == transparent):
        data = bytes(pixels)
        limit = 65 if cl2 and not empty else 127
        for i in range(0, len(data), limit):
            block = data[i:i+limit]
            # CL2 uses positive skips and negative literal lengths. CEL reverses them.
            result.append(len(block) if empty == cl2 else 256-len(block))
            if not empty:
                result.extend(block)
    return result


def frame(image, transparent, cl2, header):
    out = bytearray()
    offsets = [0]*5
    w, h = image.size
    pixels = image.tobytes()
    for y in range(h):
        if header and y % 32 == 0 and y < 160:
            if len(out)+10 > 65535:
                raise ValueError('Frame band offset exceeds 16 bits')
            offsets[y//32] = len(out)+10
        start = (h-1-y)*w
        out.extend(row_bytes(pixels[start:start+w], transparent, cl2))
    return (pack('<5H', *offsets) if header else b'') + out


def table(blobs, directions=False):
    count = len(blobs)
    pos = 4*count if directions else 4*(count+2)
    words = [] if directions else [count]
    for blob in blobs:
        words.append(pos)
        pos += len(blob)
    if not directions:
        words.append(pos)
    return pack(f'<{len(words)}I', *words) + b''.join(blobs)


def encode(image, count, directions, transparent, cl2, header=True):
    if image.mode != 'P' or image.format != 'PNG':
        raise ValueError('Use an indexed PNG with the target palette')
    if directions not in (1, 8) or count < 1 or image.width % count or image.height % directions:
        raise ValueError('Sheet must divide evenly into frames and direction rows')
    if cl2 and not header:
        raise ValueError('Headerless mode requires CEL')
    w, h = image.width//count, image.height//directions
    groups = []
    for y in range(0, image.height, h):
        groups.append(table([frame(image.crop((x,y,x+w,y+h)), transparent, cl2, header)
                             for x in range(0, image.width, w)]))
    return groups[0] if directions == 1 else table(groups, True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sheet', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--frames', type=int, required=True, help='Frames per direction')
    parser.add_argument('--directions', type=int, default=1, choices=[1,8])
    parser.add_argument('--transparent', type=int, help='Palette index to skip, otherwise use PNG transparency')
    parser.add_argument('--headerless', action='store_true', help='Plain CEL interface frames')
    args = parser.parse_args()
    ext = args.output.suffix.lower()
    if ext not in ('.cel','.cl2'):
        parser.error('Choose a .cel or .cl2 output')
    with Image.open(args.sheet) as image:
        index = args.transparent if args.transparent is not None else image.info.get('transparency')
        if index is not None and (not isinstance(index,int) or not 0 <= index <= 255):
            parser.error('Specify a single transparent index from 0 to 255')
        data = encode(image, args.frames, args.directions, index, ext == '.cl2', not args.headerless)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with args.output.open('xb') as out:
        out.write(data)
