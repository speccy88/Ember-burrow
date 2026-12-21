# CEL, CL2 and CLX binary formats

These little-endian structures are the subset actually used by the reconstructed encoder and the mirror runtime. See [sprites.py](../../local-devilutionx/sprites.py), [test_tools.py](../../local-devilutionx/test_tools.py), and upstream [graphics tools](https://github.com/diasurgical/clx-conversion-tools). Diablo formats vary by resource type; there is no universal width field in all CEL/CL2 files.

## Frame list

A single frame list starts with uint32 frame count N, followed by N+1 uint32 offsets relative to the list start. The final sentinel equals the end of the list. Directional sheets concatenate eight such lists and begin with eight uint32 offsets relative to the entire sheet (first offset typically 32). Don't confuse a directional offset of 32 with a single list of 32 frames; interpret by the resource type and header.

```mermaid
flowchart TD
    A[Eight direction offsets] --> B[Direction list]
    B --> C[Frame count and offsets]
    C --> D[Frame header]
    D --> E[Bottom-up RLE pixels]
```

Optional classic 10-byte headers are five uint16 little-endian offsets for row bands beginning 0, 32, 64, 96 and 128 rows from the bottom. Offset 10 points to the first pixel instruction; unused bands are zero. The writer rejects a band offset above 65535. Headerless CELs omit the band header. Width must be supplied separately or recovered from the correct resource specification; do not infer it from a magic number. The encoder emits runs within rows so no run crosses a row boundary.

| Command byte | CEL | CL2 / CLX pixel stream |
|---|---|---|
| 1..127 | Literal count plus palette indices | Transparent skip count |
| 128..190 | Transparent skip 256 minus byte (CEL 128 possible in general; current writer caps 127) | Repeated fill of 191 minus byte pixels, followed by one index |
| 191..255 | Transparent skip 256 minus byte | Literal run of 256 minus byte indices |
| 0 | Not emitted | Not emitted |

CL2 encoding here uses literal and transparent runs only, no repeated-color fill compression. CEL literals max 127, CL2 literal max 65, transparent chunks max 127. CLX has a six-byte per-frame header containing header size (normally 6), width, height as uint16, followed by the compressed stream. The engine converts many legacy inputs to CLX internally. The web hook sees a two-word CLX view with start pointer and bytes excluding its header.

## Original example

A two-row, four-pixel indexed picture from top to bottom is `01 00 00 02`, then `00 03 03 00`. Index 0 is transparent. Encoding begins at the bottom. Headerless CEL (one frame):

```text
01 00 00 00   frame count
0c 00 00 00   first offset, 12
16 00 00 00   end offset, 22
ff 02 03 03 ff   skip 1, literal 2 (3,3), skip 1
01 01 fe 01 02   literal 1 (1), skip 2, literal 1 (2)
```

Equivalent CL2 with a band header:

```text
01 00 00 00   count
0c 00 00 00   frame at 12
20 00 00 00   end offset, 32
0a 00 00 00 00 00 00 00 00 00  band offsets
01 fe 03 03 01   skip 1, literal 2, skip 1
ff 01 02 ff 02   literal 1, skip 2, literal 1
```

A safe reader validates the list and every frame boundary before decoding. The following is deliberately a synthetic single-list example:

```python
import struct
def frame_ranges(data):
    n, = struct.unpack_from("<I", data)
    if not 0 < n <= (len(data) - 8) // 4:
        raise ValueError("invalid count")
    offsets = struct.unpack_from(f"<{n+1}I", data, 4)
    if offsets[0] != 4*(n+2) or offsets[-1] != len(data):
        raise ValueError("invalid boundary")
    if any(a >= b for a, b in zip(offsets, offsets[1:])):
        raise ValueError("unordered offsets")
    return list(zip(offsets, offsets[1:]))
```

The smoke test separately decodes output row runs and validates the offsets, including eight directions and 32-row band boundaries. It is not a general verifier of all proprietary formats or an in-game test. The original native writers were lost; these sample encodings are not claimed byte-equivalent to historical files. For other engines identify the offset base, orientation, run convention, index/palette semantics, direction and frame dimensions with lawful test fixtures.
