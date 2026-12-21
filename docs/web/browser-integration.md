# Browser integration

[documents/classic.html](../../web-port/documents/classic.html) is the selector. [classic.js](../../web-port/public/classic.js) handles file selection, state, keyboard shortcuts, parent/iframe bridge, resizing and world control. [documents/classic/run.html](../../web-port/documents/classic/run.html) loads presentation helpers and the inner canvas. [host.js](../../web-port/public/classic/host.js) requires parent.classicBridge. Launching run.html directly redirects to the selector.

```mermaid
sequenceDiagram
    participant U as User
    participant L as Launcher
    participant H as Host iframe
    participant W as WASM
    participant S as Browser storage
    U->>L: Select local game file
    L->>L: Validate archive and reserve shared heap
    L->>H: Pass bytes and memory once
    H->>H: Preload private presentation packs
    H->>W: Inject Emscripten glue
    H->>W: FS write archive and mount IDBFS
    H->>S: syncfs(true)
    W-->>H: Runtime initialized
    H-->>L: Started
    U->>L: Switch world
    L->>H: gameControls.world
    H->>W: Set light flag and redraw
    H->>S: syncfs(false) on save
```

## Archive and game initialization

[archive.js](../../web-port/public/archive.js) checks the selected Blob size (200 MB through 1 GiB), MPQ magic and header bounds, archive and hash/block-table counts, and rejects known incompatible filenames (shareware, expansion or mod). This is a structural check, not a proof of authenticity or licensing. The local file never needs to be uploaded. If user chooses to remember the file, OPFS stores a streamed private copy with IndexedDB metadata; IndexedDB blob storage is fallback, and quota errors can keep it tab-local. Separate saves are unaffected by deleting the selected archive.

The launcher calls file.arrayBuffer and transfers one view through the same-origin bridge; reserves shared memory before loading, then loads the iframe with 65-second timeout. host.js sets Module.canvas, locateFile, arguments, preRun, saveToIndexedDB, onRuntimeInitialized, onAbort and onExit. preRun writes /DIABDAT.MPQ to Emscripten virtual FS using canOwn:true, creates /assets/fr.mo, mounts IDBFS at /libsdl/diasurgical, calls syncfs(true), adjusts the language profile and releases the profile run dependency. Native flags --diablo -n --save-dir /libsdl/diasurgical/devilution --config-dir same --data-dir / select the actual engine. Runtime starts after MirrorWorld.install. The glue, resource packs and native module are bound to the exact revision.

## Input and audio

The host synthesizes keyboard/mouse events into the canvas. It records last mouse motion and sends missing motion before a trusted press so SDL sees correct coordinates; the companion WASM patch refreshes the actual hover target before handling the press. Touch uses a single tracked identifier, 170 ms hold threshold and right-click mode. It avoids replaying a click when the finger has already held. Text input detection prevents shortcuts while naming or typing gold. UI controls are mapped to native keyboard behavior.

WebAudio usually requires a user gesture. host.js calls soundtrack on keydown, pointerdown and touchend; MirrorSound uses the already initialized SDL AudioContext and reads native volume/preferences/area. sound.js keeps pointer-to-path information, plays decoded samples or procedurally synthesized cues and applies pan/gain. The native mixer mute branch continues its clocks. Switching or hiding the page mutes appropriately. Disposing stops timers, engine loop, workers and audio context, then releases canvas buffers. Cached-page hide differs from final exit.

## Persistence and localization

The host queues FS.syncfs(false) flushes, reacts to save callbacks, flushes about every 20 seconds and on hide/exit. Storage failure is warned. A successful in-memory save does not establish durable persistence if the tab is killed before flush. Same-origin restriction means moving hosting origin does not automatically migrate saves. Preserve separate backups. Do not clear browser storage for testing.

The fr/en catalogues and labels are partly absent. [make_catalogue.py](../../web-port/engine/make_catalogue.py) requires pinned upstream Translations/fr.po (2188 entries), polib 1.2.0 and original private fr-changes.json and affixes.json, generating fr.mo and terms.js. Both languages share native item/stat IDs; alias.js substitutes presentation text only, preserving values and quest flags. The public state has neither generated catalogues nor the private correction files, so even darkness can fail preloading. Do not generate guessed translations as if they were recovered originals.
