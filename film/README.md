# Snowlight film

The 24-second loop opens in the middle of a light sweep. Three taps bring a stellar plate, a stellar dendrite and a fernlike dendrite out of the forest. The last tap on the crystal magnifies one branch. The camera settles on the same crystal and light path as the opening.

The portrait frame is 1080 × 1350. A white ring follows each target and the amber sun follows the lamp drag. The cues help the gestures read during muted playback. The [music and effects](sound/README.md) follow the same [shot timings](timing.json).

## Render

Use a WebGL 2 capable machine with Google Chrome, Node.js, npm, Python 3.10 or later, NumPy, SciPy, curl, FFmpeg with libx264 and ffprobe. The original capture ran on macOS with Node 26, FFmpeg 8 and hardware acceleration. Allow about 5 GB for the temporary frames. Network access is needed for the initial install and sound effects.

From the repository root, run

```sh
npm ci
npm run build
npm --prefix film ci
npm --prefix film run render
npm --prefix film run clean-cut
```

| Output | Contents |
| --- | --- |
| `output/Snowlight-X.mp4` | Walkthrough with labels and gesture cues |
| `output/Snowlight-X.jpg` | Cover from the third catch |
| `output/Snowlight-X-clean.mp4` | Same edit and audio with all graphics hidden |

Each MP4 contains 720 frames at a constant 30 fps in H.264 High, 4:2:0, limited-range BT.709, with stereo AAC at 48 kHz. [The encoder](encode.mjs) checks the PCM sample count, decodes both final tracks, checks presentation times and color metadata, and verifies that the movie index precedes the media.

## Edit

- [Take](take.mjs) sets the three random seeds, the falling trajectories, the camera clock and the four lamp movements. [Capture](capture.mjs) makes the snowfall repeatable in one local Playwright tab. It reads the moving foreground positions from WebGL, taps those positions through the app, checks the resulting specimen names and records the actual pointer path. The size labels are the simulation's nominal values.
- [Exposure](exposure.mjs) combines real views in linear light during the fast part of a zoom. Normal close-ups use the app's 24-sample accumulation. The production build has no recording hooks or fixed seeds.
- [Walkthrough](Walkthrough.tsx) places type, the sun and touch indicators over the captured canvas. The final lamp movement runs 36 frames past the cut so the bokeh can dissolve behind the matching crystal. [Compose](compose.mjs) checks the contacts and overlapping paths before rendering.
- After editing only graphics, run `npm --prefix film run compose` then `npm --prefix film run encode`. After a timing change, rerun the capture and score as well. The cached frames and per-frame measurements live under `.tmp/social/`.

To inspect a sample of shots and transitions quickly, run the following after the build. The draft uses one sample per frame and writes 648 × 810 proofs to `.tmp/social/draft-edit-proof/`.

```sh
npm --prefix film run capture -- --draft
npm --prefix film run compose -- --draft --sample
```
