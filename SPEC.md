# Snowlight

A browser experiment about scale and light. Follow an ice crystal out of a winter snowfall, examine its facets in close-up, move the light, then release it into the same scene.

## What should hold up

- The same specimen should remain recognizable through a reversible, continuous change of scale.
- Changing the viewing angle or light direction should reveal different structures. The highlights should follow the ice.
- A close-up should reward looking into a single branch, including its edges, ridges and underside.
- A flake keeps its individual variation from the first tap through magnification, growth replay and a copied link.
- Keep the controls quiet enough for the scene to fill the frame. Support mouse and touch.

## Approach

An offline C++ model simulates diffusion and deposition on a hexagonal grid. Three geometric studies supplement 50 simulations. Browser-side variation adjusts the reach and width of each arm. A smooth change in the middle of a shorter arm keeps the facets and concentric ridges of its tip together. WebGL 2 traces light through the resulting solid, using the same silhouette at a lower resolution for foreground snowfall. Distant particles use inexpensive point sprites.

This visual experiment focuses on individual planar crystals. The growth replay uses recorded freezing times. Relief, air pockets, frost and lighting are illustrative. See the [implementation and controls](README.md).

## References

- [Field notes on Cloud Lab, Watershed and offline C++ rendering](https://github.com/Robinnnnn/agentic-inspo/blob/main/2026/2026-12-12-astra-6.3.md)
- [Clifford A. Reiter’s cellular model for snow crystal growth](https://doi.org/10.1016/j.chaos.2004.06.071)
- [Phase functions in Physically Based Rendering](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions)
- [Kenneth Libbrecht’s microscopy gallery](https://www.snowcrystals.com/photos/photos.html)
- [Nelson and Swanson on snow crystal features, appendix B](https://acp.copernicus.org/articles/19/15285/2019/acp-19-15285-2019.html)
- [Warren and Brandt’s ice optical constants](https://atmos.uw.edu/ice_optical_constants/IOPtable_2008.pdf)
- [Nikon on lighting transparent snow crystals](https://www.microscope.healthcare.nikon.com/resources/application-notes/how-to-illuminate-snow-crystals-for-sparkling-brilliance)
