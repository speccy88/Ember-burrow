# MPQ and loose distribution

An MPQ is a game resource archive (Mo'PaQ). Classic MPQ has a header (signature bytes 4D 50 51 1A), archive and table offsets/sizes, hash table, block table and file data sectors. Normalized resource paths are hashed to locate table slots (including name hashes); the block table describes positions, compressed and uncompressed sizes and flags. The format uses specific hash/encryption methods for tables. An optional (listfile) stores actual names for enumeration. See the [StormLib project](https://github.com/ladislav-zezula/StormLib) and [mopaq](https://github.com/jeany55/mopaq). The reconstructed writer uses a library, not a new MPQ format implementation or extraction of base game data.

```mermaid
flowchart TD
    A[Private mod resource tree] --> B[package.py stages allowed files]
    B --> C[Loose ZIP]
    B --> D[Packed manifest and Lua]
    D --> E[mopaq Creator]
    E --> F[MPQ table and compressed entries]
    F --> G[Archive reopen and compare bytes]
```

MPQ compression is zlib in the current writer. The original 1.1.0 add-on used a different, now unavailable packer. The produced archive need not be byte-identical to the historical artifact, even if every entry matches. Preserve internal paths, names, resource formats, license text and manifest. Use case-insensitive uniqueness checks. Reject symlinks/traversal, never include a whole base archive, and verify content rights before packing. Extension checks alone cannot prove provenance.

[package.py](../../local-devilutionx/package.py) validates file suffixes (DUN, CEL, PAL, CLX, CL2, WAV, MP3, PCX), casefolded relative names, rejects existing output and stages in a temporary directory. It adds installation notes, CC0 license and original compose.py. Packed mode adds manifest.ini and Lua; loose ZIP wraps contents in Emberburrow/. [pack-mpq.mjs](../../local-devilutionx/pack-mpq.mjs) invokes the pinned mopaq 1.6.3 dependency, generates a listfile, opens output in memory, checks count and compares every staged entry bytewise before creating the MPQ. A prior independent StormLib read of the reconstructed full mod verified 1,353 named entries, including 1,348 resource files, against the extracted Emberburrow-only mod; that archive remains private. No native launch of the new archive is claimed.

## Minimal worked override

Follow [examples](../../examples/README.md) to generate private synthetic sound and sprite resources, validate them, then generate town music and stage only music/dtowne.mp3. Run:

```sh
cd local-devilutionx
npm ci --ignore-scripts
python package.py loose ../examples/out/minimal-mod ../examples/out/Emberburrow-example.zip
python package.py packed ../examples/out/minimal-mod ../examples/out/emberburrow-example.mpq
```

The loose ZIP replaces only the town music in a compatible 1.5.5 installation using the copied profile. The packed archive additionally includes the original Emberburrow Lua and manifest, even when the quest map replacements are absent. For an isolated minimal resource-only mod, use the loose example or adapt the manifest/Lua in a separate staging project with the same MPQ library. The engine and core data come from the user's own installation; the example is not a standalone game. Use the installation commands in [engine integration](engine-integration.md) and confirm town music, ordinary gameplay and save/reload. This final in-game step needs the separately installed engine and lawful data and remains untested.

To debug, first list and compare entries using a compatible library, identify a malformed resource by narrowing the set, confirm override path and active profile, then inspect the engine log. A valid archive is not proof that sprite widths or animation IDs are compatible.
