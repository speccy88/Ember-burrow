# Le fil de cuivre

Seven new instrumental cues for the original Emberburrow world. Written in
Python as events, phrases, room responses and instrument-specific articulations.
No external MIDI, game audio or game data is used by either renderer.

## Render locally

From this directory, use Python 3, curl, 7-Zip and ffmpeg with libmp3lame.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python fetch.py
.venv/bin/python score.py
.venv/bin/python fx.py
cp mix/*.mp3 mix/foley.json ../../public/audio/valbois/
```

To audition one cue, pass one or more of `ouverture village mine aqueducs geodes creuset gardiens`
to score.py. Each piece has its own seed. The strings share a six-note call
and response. The renderer wraps the reverb over the loop boundary, then sets
the integrated loudness near −18.8 LUFS. The mixer decodes just the listening
area, transitions to the next piece and remembers the previous playback position.
The bank has sample-based offsets at 44.1 kHz to work across device sample rates.
The game has no external sound requests at runtime.

## Sources

The manifest includes the original URL and Git object ID for each source file.
The nylon guitar archive is pinned in fetch.py. All instrument libraries below
are CC0. Only the rendered audio is required by the game.

- [FreePats classical Spanish guitar](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html) (20190618).
- [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios. Bowed, plucked and short strings, flute, harp, bass drum and anvil.
- [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound) steel guitar.

The `foley` files use [Oculus Audio Pack 01](https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/)
by Oculus VR, LLC under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
[Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound/blob/main/corpora/oculus-audio-pack/ATTRIBUTION.md)
renamed the WAV originals using UCS and converted them into OGG previews.
Emberburrow trims, filters, balances and sequences the previews in a mono
MP3 sound bank. The ambiences are looped with crossfades and the game varies
pitch and stereo position. Include this credit with derivatives of the bank.
See the in-game bilingual player at `/audio/credits.html`.

The legacy synthesis module and its three fallback tracks are separately
documented in `public/audio/LICENSE.txt`.
