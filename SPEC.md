# Snowlight

A browser experiment about scale and light. Follow an ice crystal out of a winter snowfall, examine its facets in close-up, move the light, then release it into the same scene.

## What should hold up

- The same specimen should remain recognizable through a reversible, continuous change of scale.
- Changing the viewing angle or light direction should reveal different structures. The highlights should follow the ice.
- A close-up should reward looking into a single branch, including its edges, ridges and underside.
- Keep the controls quiet enough for the scene to fill the frame. Support mouse and touch.

## Approach

Use a small offline C++ program to construct detailed specimens. Render their surfaces and the paths of light through them interactively in WebGL 2. Use simpler representations for background snowfall. This is a visual experiment, with authored morphology and lighting. It does not attempt to infer atmospheric conditions or solve crystal growth from first principles.

## References

- [Field notes on Cloud Lab, Watershed and offline C++ rendering](https://github.com/Robinnnnn/agentic-inspo/blob/main/2026/2026-12-12-astra-6.3.md)
- [Kenneth Libbrecht’s microscopy gallery](https://www.snowcrystals.com/photos/photos.html)
- [Nelson and Swanson on snow crystal features, appendix B](https://acp.copernicus.org/articles/19/15285/2019/acp-19-15285-2019.html)
- [Warren and Brandt’s ice optical constants](https://atmos.uw.edu/ice_optical_constants/IOPtable_2008.pdf)
- [Nikon on lighting transparent snow crystals](https://www.microscope.healthcare.nikon.com/resources/application-notes/how-to-illuminate-snow-crystals-for-sparkling-brilliance)
