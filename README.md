# Snowlight

In [Snowlight](https://snowlight.salmas.kim/), tap a snowflake in a moving forest scene and follow it down to the ridges on a single branch. Turn the crystal, move the light or replay how it grew.

![The forest, the camera approaching one flake, the whole crystal and its central facets](docs/journey.jpg)

## Try it

Run `npm ci` and `npm run dev`, then open [the local app](http://127.0.0.1:5481/). Use a browser with hardware-accelerated WebGL 2. The prepared crystals are included.

The opening follows a random crystal after a few seconds. [Start in the forest](http://127.0.0.1:5481/?z=0) to choose your own at any time. In the wide view, tap a large flake. Tap a branch to centre it under the lens and tap again to pull back.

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

Open the [base form](http://127.0.0.1:5481/?id=form-5&z=.7&paused), [uneven arms](http://127.0.0.1:5481/?id=form-5&z=.7&seed=8&paused) and [a second variation](http://127.0.0.1:5481/?id=form-5&z=.7&seed=30&paused). The viewing angle and lamp stay fixed. Compare the reach and spacing of the branches on the right. The tips keep their facets even when one arm is shorter.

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
