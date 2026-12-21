# Emberburrow graphics

This directory preserves independently designed Emberburrow artwork recovered from the Sites checkout at revision 925e8b48d3381eb1d2d694676955ccdedd09ffcd and the native Emberburrow 1.1.0 add-on. It contains the artwork approved for publication in this repository by the project owner. It does not grant a separate blanket license to third parties. No Blizzard assets are intentionally included.

## Inventory

| Category | Files |
| --- | ---: |
| Web artwork and scene sheets | 22 |
| Web HD artwork and sprite atlases | 44 |
| Native hero animation files | 819 |
| Native creature animation files | 190 |
| Native object sprites | 24 |
| Native village residents and animals | 10 |
| Native loading illustrations (CEL and widescreen CLX) | 18 |
| Native menu and interface graphics | 14 |
| Native 1.5.5 alternative creature files | 135 |
| Native 1.5.5 alternative villager files | 2 |
| **Total graphics files** | **1,278** |

The desktop-1.5.5-variants directory contains only the 137 images whose bytes differ from the latest MPQ. These were recovered from the documented loose ZIP and reviewed using the same decoded-frame method. To reproduce the older graphics set, overlay these variants onto the native graphic paths, omit these eight graphics added in the packed edition, then use the matching private palette and other inputs.

- towners/animals/cow.cel
- towners/drunk/twndrunk.cel
- towners/smith/smithn.cel
- towners/strytell/strytell.cel
- towners/townboy/pegkid1.cel
- towners/townwmn1/witch.cel
- towners/townwmn1/wmnn.cel
- towners/twnf/twnfn.cel

The resulting 1.5.5 graphics set has 1,067 files.

The desktop filenames remain relative to the mod root so these files can be reused with DevilutionX. Duplicate binary contents are expected across multiple equipment and animation paths. The 1,075 native files represent 323 distinct Git blobs. Native file extensions total 1,009 CL2, 45 CEL, 10 CLX and 11 PCX. The 66 WebP files are distinct. These are file counts, not the number of individual animation frames or original drawings.

The web HD atlas coordinates are stored in web-port/hd/sheets.json. The artwork prompts and source names are preserved in web-port/ART.md. Original pre-atlas PNGs were not present in the recovered working directories. The WebP files are the deployed versions. The manifest records SHA-256, Git blob ID and size for each image and the atlas metadata.

## Provenance review

- The Sites artwork record identifies the light-world artwork as original ImageGen illustrations, with source names and creation prompts. The HD packer (../../web-port/engine/pack-art.cjs) documents how the atlases were assembled. The additional standalone artwork was reviewed visually and checked against its corresponding HD derivatives and project purpose.
- The native mod was extracted from the documented Emberburrow-only MPQ, not the full Diablo archive. The native installation guide describes the package as original additions. A representative decoded frame from each unique CL2 payload, the CEL and CLX files, and the PCX images were visually reviewed. The reviewed content depicts Emberburrow's animal characters, original creatures, props, loading scenes and menus. Matching replacement filenames are necessary for compatibility.
- The visual and documentary review is not an independent legal certification or a frame-by-frame comparison against the entire retail Diablo archive.
- Standalone palette files (27 native PAL files), packed legacy web sprite/terrain banks and their indexes have been withheld. Full creation provenance for every entry or palette could not be established from the retained records. No original Diablo, Hellfire or shareware archives, commercial game data, extracted retail graphics, game maps, fonts, recordings or personal files were included.
- Copyright notices for the engine remain in the existing web-port documentation. Native assets may rely on palette indices, animation sizes and resource paths from the separately obtained game.

## Reusing the images

For web integration, copy web-port/art to the runtime public/art and web-port/hd to public/classic/mirror/hd. Preserve filenames. The other private resource banks and engine support data are required for a complete working web runtime.

For native integration, copy the contents of desktop into a clean private resource directory. The existing local-devilutionx/package.py can package these graphics along with separately obtained and cleared mod inputs. This inventory alone is not a complete playable mod. Refer to the installation guide for version-specific resources and limitations.
