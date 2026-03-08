# Performance Budgets

This document closes the Week 4 budget-definition task for the current framework stage.

## Desktop target budgets
- Frame time: 16.6 ms target, 20 ms soft ceiling
- Mesh count in baseline scene: under 250 visible meshes
- Active textures in gameplay view: under 128
- Vertex budget for baseline slice: under 1.5M visible vertices
- Post-process count in baseline view: 1-3 lightweight passes before advanced effects
- Estimated texture memory target: under 96 MB
- JS heap soft ceiling during normal play: under 256 MB when browser metrics are available

## Mobile / constrained target budgets
- Frame time: 33.3 ms target, 40 ms soft ceiling
- Mesh count in baseline scene: under 120 visible meshes
- Active textures in gameplay view: under 64
- Vertex budget for baseline slice: under 500k visible vertices
- Post-process count: 0-1 lightweight passes
- Estimated texture memory target: under 48 MB
- JS heap soft ceiling during normal play: under 128 MB when browser metrics are available

## Current scaffold metrics exposed in HUD
- FPS
- frame time
- render scale
- device pixel ratio
- mesh/material/texture/vertex scene metrics
- benchmark progress
- profiling bundle summary and comparison counts
- content and texture audit warning summaries

## Runtime policy
- low tier should prefer fixed lower scale and reduced effects
- medium tier may enable adaptive resolution
- high tier may start at full scale but still allow adaptive fallback

## Measurement policy
- always compare the active scene against the appropriate device-class budget
- capture measurements after startup content finishes loading
- record metrics separately for idle view and active camera movement

## Next reporting step
As more real content enters the runtime, extend the HUD with explicit draw-call and memory counters where engine access is reliable enough for the chosen backend.

## Week 9 extension

The Week 9 content-audit pass now compares:

- active meshes
- texture count
- visible vertices
- post-process count
- estimated texture memory
- JS heap usage when exposed by the browser

against the appropriate budget class and surfaces warnings directly in the runtime HUD.

## Week 11 extension

The profiling HUD now keeps multiple named runs side by side, so budget review can compare:

- backend variants
- quality variants
- repeated benchmark passes from the same scene family

without overwriting the previous run immediately.

## Week 12 extension

The benchmark HUD row now also resolves completed scripted runs against the active budget class:

- `low` quality uses the constrained benchmark acceptance budget
- `medium` and `high` use the desktop benchmark acceptance budget
- completed runs now report coarse `pass`, `warn`, or `fail` release-check status using weighted average frame time and worst sampled frame time

