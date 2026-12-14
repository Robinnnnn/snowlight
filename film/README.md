# Snowlight film

The 30-second loop opens during a light sweep and pulls back into falling snow. A tap catches a stellar dendrite. After the light moves across the ice, the crystal rewinds and grows again. The next two catches reveal a stellar plate and a fernlike dendrite. One last tap magnifies a branch before the camera returns to the opening crystal and light path.

The portrait frame is 1080 × 1350. A white ring follows each target and the amber sun follows the lamp drag. The cues help the gestures read during muted playback. The [music and effects](sound/README.md) follow the same [shot timings](timing.json).

## Render

Use a WebGL 2 capable machine with Google Chrome, Node.js, npm, Python 3.10 or later, NumPy, SciPy, curl, FFmpeg with libx264 and ffprobe. The original capture ran on macOS with Node 26, FFmpeg 8 and hardware acceleration. Allow about 7 GB for the temporary frames. Network access is needed for the initial install and sound effects.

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

Each MP4 contains 900 frames at a constant 30 fps in H.264 High, 4:2:0, limited-range BT.709, with stereo AAC at 48 kHz. [The encoder](encode.mjs) checks the PCM sample count, decodes both final tracks, checks presentation times and color metadata, and verifies that the movie index precedes the media.

## Edit

- [Take](take.mjs) sets the three random seeds, the falling trajectories, the camera clock and the four lamp movements. [Capture](capture.mjs) makes the snowfall repeatable in one local Playwright tab. It reads the moving foreground positions from WebGL, taps those positions through the app, checks the resulting specimen names and records the actual pointer path. The size labels show nominal diameters at full growth.
- On the first catch, capture scrubs the app’s Growth slider from 100% to 8%, pauses briefly, then presses Play. The edit fits the rest of the app’s 9.5-second replay clock into four seconds. The ice follows the recorded freezing times for that same seed. The percentage shows replay progress. The geometric stellar plate has no growth pass.
- [Exposure](exposure.mjs) combines real views in linear light during the fast part of a zoom. Normal close-ups use the app's 24-sample accumulation. The production build has no recording hooks or fixed seeds.
- [Walkthrough](Walkthrough.tsx) places type, a progress strip, the sun and touch indicators over the captured canvas. The final lamp movement runs 18 frames past the cut so the bokeh can dissolve behind the matching crystal. [Compose](compose.mjs) checks the contacts, the direction of the growth slider, and the overlapping paths before rendering.
- After editing only graphics, run `npm --prefix film run compose` then `npm --prefix film run encode`. After a timing change, rerun the capture and score as well. The cached frames and per-frame measurements live under `.tmp/social/`.

To inspect a sample of shots and transitions quickly, run the following after the build. The draft uses one sample per frame and writes 648 × 810 proofs to `.tmp/social/draft-edit-proof/`.

```sh
npm --prefix film run capture -- --draft
npm --prefix film run compose -- --draft --sample
```
