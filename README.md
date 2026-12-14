# Snowlight

In [Snowlight](https://snowlight.salmas.kim/), tap a snowflake in a moving forest scene and follow it down to the ridges on a single branch. Turn the crystal, move the light or replay how it grew.

![The forest, the camera approaching one flake, the whole crystal and its central facets](docs/journey.jpg)

## Try it

The opening follows a random crystal after a few seconds. [Start in the forest](https://snowlight.salmas.kim/?z=0) to choose your own. Tap a falling flake, then tap a branch to see its ridges. Tap again to pull back.

For local development, run `npm ci` and `npm run dev`, then open [the local app](http://127.0.0.1:5481/). Use a browser with hardware-accelerated WebGL 2. The prepared crystals are included.

| Action | Control |
| --- | --- |
| Return to the forest, frame the crystal or see detail | Snowfall, Crystal, Detail or 0, 1, 2 |
| Move closer | Pinch or scroll |
| Rotate | Drag, arrow keys or two-finger twist |
| Move across a detail | Two-finger drag, Pan or Alt-drag |
| Move the lamp | Light or Shift-drag |
| Change only the imperfections | Optics → New variation or V |
| Browse base forms | Chevrons or `[` and `]` |
| Freeze motion and refine the image | Space or the pause icon |
| Hide controls | H |
| Save | The camera downloads a PNG. The chain icon copies a link to the crystal and view on a hosted build. |

### Compare the same growth history

![One base crystal on the left, with two variations in branch length and width beside it](docs/variations.jpg)

Open the [base form](https://snowlight.salmas.kim/?id=form-5&z=.7&paused), [uneven arms](https://snowlight.salmas.kim/?id=form-5&seed=8&z=.7&paused) and [a second variation](https://snowlight.salmas.kim/?id=form-5&seed=30&z=.7&paused). The viewing angle and lamp stay fixed. Compare the reach and spacing of the branches on the right. The tips keep their facets even when one arm is shorter.

[See all 53 forms in gallery order](docs/crystals.jpg). The number at the lower left identifies a base form. Each foreground flake also has an individual seed.

## Film

[Render the 30-second walkthrough](film/README.md) or open the three filmed crystals in the browser. Rewind the growth of the [stellar dendrite](https://snowlight.salmas.kim/?id=form-36&seed=492106&z=.7&paused), move light across the [stellar plate](https://snowlight.salmas.kim/?id=sector&seed=831655&z=.7&paused) and tap a branch of the [fernlike dendrite](https://snowlight.salmas.kim/?id=form-5&seed=8&z=.7&paused). The same source makes a clean cut without the gesture cues and labels.

## Under the lens

- **Growth.** C++ diffuses vapor across a hexagonal lattice and records when each cell freezes. Changing the starting humidity and the deposition schedule produces 50 simulated forms. Three additional studies use explicit geometric construction. Only simulated forms offer Growth. Scrub the timeline to see the freezing order.
- **Individuality.** Each of 156 foreground particles carries a form and a 24-bit seed. One shared shader varies the length, breadth, drift and thickness of individual arms. A shorter arm carries its complete tip inward, including the growth rings. A hit locks on contact. Empty space selects a nearby foreground particle. The 12,000 smaller background particles provide depth.
- **Detail.** For 48 forms the browser downloads a single 30-degree sector, unfolds it and varies the ice and time fields together. A 4096-square texture encodes front and back relief, signed distance to the outline and air pockets. The renderer keeps only the selected solid after a change.
- **Light.** The shader traces the two faces, refraction, Fresnel reflection and up to five internal interactions. A phase function approximates scattering from frost. The stationary camera accumulates 24 samples including separate red, green and blue paths. Optics can isolate reflection, transmission, amplified scattering and surface normals.

The shapes focus on flat crystals. The per-arm differences are procedural adjustments to existing growth histories. The model does not predict atmospheric conditions, falling aerodynamics, calibrated dimensions or absolute light intensity. At extreme magnification a regular lattice can be visible on fine branches. The most compact plates can widen quickly near the end of a replay.

## Build and verify

| Command | Result |
| --- | --- |
| `npm run build` | Type-check and build the static site in `dist/` |
| `npm run standalone` | Write a self-contained `output/Snowlight.html` for offline use |
| `npm run check` | Build and run the Playwright checks using installed Chrome |
| `BROWSER=webkit npm run check` | Run with a phone-sized WebKit viewport after `npx playwright install webkit` |
| `npm run bake` | Regenerate the ice maps, freezing times, silhouettes and catalogue with C++17, pkg-config, libpng, libwebp and cwebp |

The browser check inspects the six terminal facets of the filmed plate, verifies the type and narrow layouts, and compares taps with the actual particle buffer. It also checks the copied URL using an isolated clipboard stub, exercises the optical views, changes a variation and downloads a PNG. Screenshots go to `.tmp/check/`. Set `PREVIEW_URL` to test another running copy.

See [design notes and research](SPEC.md) and [panorama and type credits](public/credits.txt). Piazzolla sets the title and italic specimen names. Ysabeau Office sets the controls and measurements. Both typefaces ship locally through Fontsource.

## License

Snowlight’s original code, documentation and generated crystal maps use the [BSD Zero Clause License (0BSD)](LICENSE). You can use, modify and redistribute them for any purpose, including commercial projects, without attribution.

The [forest panorama](https://polyhaven.com/a/snowy_forest_path_01) and [film sound effects](film/sound/README.md) are CC0. Piazzolla and Ysabeau Office use the SIL Open Font License 1.1. Keep the [font notices](public/credits.txt) with the fonts when redistributing them.

Dependencies retain their own licenses. The optional film renderer uses [Remotion](https://www.remotion.dev/docs/license).

## Inspiration and references

In [Lovis Odin’s Cloud Lab](https://cloud-lab-lovis.vercel.app/), you can move the sun behind a cloud and watch its edges light up. I wanted to try that with a single snowflake. Cloud Lab’s [rendering passes](https://github.com/lovisdotio/cloud-lab/blob/main/engine/README.md#inspect-the-data) inspired the separate views of reflection, transmission and scattering in Snowlight’s Optics panel.

I track creative coding experiments in [Agentic Inspo](https://github.com/Robinnnnn/agentic-inspo), my open-source field notebook. The [original notes](https://github.com/Robinnnnn/agentic-inspo/blob/main/2026/2026-12-12-astra-6.3.md#the-thread-that-started-the-collection) also cover two other influences.

- [Leon Lin’s Watershed](https://github.com/Leonxlnx/watershed) uses a fixed seed to keep trees in place as the camera moves. Snowlight gives each foreground flake a seed so the branches you see falling match the ones you see up close.
- [Dominik Kundel’s forest drive](https://x.com/dkundel/status/2131537806073684464) got me interested in [offline rendering with C++](https://x.com/dkundel/status/2131660200109043833). Snowlight uses C++ to grow the crystals ahead of time and WebGL 2 to light them in the browser.

### Crystal growth and optics

- [Clifford A. Reiter’s cellular model](https://webbox.lafayette.edu/~reiterc/mvp/sfn/sfn_pp.pdf) is the basis for the [hexagonal growth simulation](tools/growth.hpp). Recording when each cell freezes makes the growth replay possible.
- [Jon Nelson and Brian D. Swanson’s observations of ice growth on the backs of branches](https://acp.copernicus.org/articles/19/15285/2019/acp-19-15285-2019.html#App1.Ch1.S2.SS11) inspired the ridges and air pockets on the underside of the ice.
- [Kenneth Libbrecht’s snowflake photographs](https://www.snowcrystals.com/photos/photos.html) and [Nikon’s microscopy lighting guide](https://www.microscope.healthcare.nikon.com/resources/application-notes/how-to-illuminate-snow-crystals-for-sparkling-brilliance) were visual references for the facets and the way their highlights shift.
- [Warren and Brandt’s optical constants for ice](https://atmos.uw.edu/ice_optical_constants/IOPtable_2008.pdf) informed the refractive indices for red, green and blue in the [ice shader](src/glsl/ice.glsl). The frost approximation uses the [Henyey–Greenstein phase function](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions#TheHenyeyndashGreensteinPhaseFunction) described in *Physically Based Rendering*.
