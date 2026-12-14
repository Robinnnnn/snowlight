# Snowlight soundtrack

Run `python3 -B film/sound/score.py` from the repository root with Python 3.10+,
NumPy, SciPy, FFmpeg and curl. The first render needs network access.
It writes `.tmp/social/sound/mix.wav` as 48 kHz, 24-bit stereo. The adjacent
`cues.json` records each effect’s frame and sample offset along with the
growth and light timings in frames.

The score follows [the shot timings](../timing.json). Each catch has a short
rising phrase. Six reversed glass notes narrow to the centre as the crystal
shrinks. A single note hangs over the seed, then the music widens as the
branches grow. The last light sweep, phrase and room reflections continue
across the loop point. Rerender after timing changes. To check the mix, run

```sh
ffmpeg -hide_banner -i .tmp/social/sound/mix.wav -af ebur128=peak=true -f null -
```

The music is synthesized locally. The four tap and air recordings come from
[Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit/tree/92780e7ab0cdfb557497a988089c47f46e8c7412)
under [CC0 1.0](https://github.com/wyzowl/sfx-kit/blob/92780e7ab0cdfb557497a988089c47f46e8c7412/LICENSE).
The renderer verifies SHA-256 hashes for the guide, license, catalogue and
selected WAVs. These files and the selection manifest stay in
`.tmp/social/sound/kit/`.
