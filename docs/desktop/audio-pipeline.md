# Audio pipeline

The original native [compose.py](../../local-devilutionx/compose.py) was recovered from the packed mod. It generates three standalone tracks without samples or external music. The legacy music license is [CC0](../../local-devilutionx/MUSIC-LICENSE.md). The source of the historical desktop replacement sound-effect generator was not retained. The [audio.py](../../local-devilutionx/audio.py) converter was reconstructed, so its format choices are useful defaults, not confirmed historical settings of every WAV.

## Native synthesizer

TRACKS specifies bars, beats, duration of an eighth-note unit and a fixed random seed. pitch maps scientific note names to MIDI-like semitone numbers; frequency is derived from equal temperament. voice builds synthesized instruments through harmonics, exponential damping, filtered seeded noise, gates and amplitude envelopes. Different instrument branches model plucked strings, bowed pads, flutes and percussion. Track schedules note events, chords, arpeggios, slight timing variation, stereo pan and room sends. dungeon, town and boss define distinct arrangements. Track.mixdown performs circular room convolution (overlap-add convolution); it wraps the decay over the loop boundary, high-passes at 36 Hz, targets RMS 0.135 before soft peak rounding with tanh, and rolls the waveform near a quiet crossing. FFmpeg receives float32 LE stereo at 48 kHz and encodes MP3 at 160 kb/s with libmp3lame. Loop continuity can still depend on the player and codec delay.

From a writable temporary copy of the native directory, `python compose.py town` produces town.mp3 beside the script (overwrites prior output). The current clean validation rendered 72 seconds, stereo 48 kHz MP3; ffprobe inspected the result. The generated synth tracks are independent of the sample-based browser score (see [asset creation](../assets/ai-generation.md)).

## Conversion and naming

```sh
python local-devilutionx/audio.py sfx private/effects private/mod/sfx
python local-devilutionx/audio.py music private/music private/mod/music
ffprobe -v error -show_streams private/mod/music/town.mp3
```

audio.py recursively preserves relative names with changed extension and refuses existing destinations, duplicates and symlink inputs. Effects become 22,050 Hz mono 16-bit PCM WAV. Music becomes 44,100 Hz stereo MP3 at 160 kb/s. The original compose.py output is 48 kHz stereo, which may be used directly where the engine accepts it. Conversion does not automatically loudness-normalize, loop, remove silence or validate against a monster slot. Apply these as explicit steps. Inspect engine source/version for acceptable decoding, resource path and event. Example native paths include music/dtowne.mp3 and music/dlvla.mp3; monster effects use individual filenames under monsters. Base game files not replaced still sound normally.

For sound design: generate or record only owned/licensed material, trim silence without removing transient attacks, high-pass rumble, resample with antialiasing, apply short fades/loop crossfades, then measure RMS/peak/loudness. Avoid clipping and test simultaneous effects. The examples generate a private synthetic WAV and convert it.
