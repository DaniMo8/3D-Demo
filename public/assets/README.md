# Assets Placeholder

This directory remains reserved for authored runtime assets.

The current Temple Rift showcase still relies primarily on procedural temple/spirit textures generated at runtime, but this folder remains the correct home for imported authored content.

Current sample contents:
- [models/prototype-marker.gltf](models/prototype-marker.gltf) — minimal embedded glTF used to validate container loading
- [textures/boot-grid.svg](textures/boot-grid.svg) — startup texture for the ground material
- [textures/deferred-orb.svg](textures/deferred-orb.svg) — deferred texture for the accent sphere

Expected future contents:
- compressed `.glb` scenes and props
- KTX2 / Basis textures
- environment assets
- streaming-ready content bundles

Keep runtime-facing asset URLs rooted under `/assets/...`.
