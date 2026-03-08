# SDF Authoring Guide

This note explains how to author the Temple Rift hybrid SDF content with the helper layer in [src/sdf/sdfAuthoring.ts](../src/sdf/sdfAuthoring.ts) and how that flow is used by the gameplay slice in [src/scenes/GameplayScene.ts](../src/scenes/GameplayScene.ts).

## Goals of the helper layer

The helper module exists so scene code can describe SDF content in small authored chunks instead of hand-building every raw primitive object inline.

Current helpers cover:

- primitive creation
  - `createSdfSphere(...)`
  - `createSdfBox(...)`
  - `createSdfTorus(...)`
  - `createSdfPlane(...)`
  - `createSdfCapsule(...)`
- lightweight motion
  - `animateSdfPrimitive(...)`
- quality-aware defaults
  - `createQualityScaledPortalBounds(...)`
  - `createQualityScaledSdfEffects(...)`

## Basic authoring pattern

Use three layers when building a portal scene:

1. create a few readable primitive descriptors
2. optionally animate the hero pieces
3. apply quality-scaled bounds/effects once near the final return value

The current temple scene follows that pattern for its terraces, gate ring, spirit columns, sentinels, orbiting halo, and spirit orbs.

## Primitive helpers

The primitive helpers return typed scene-primitive objects that are ready to pass into an `SdfSceneDefinition`.

Example flow:

- create a sphere hero core with `createSdfSphere(...)`
- add a pedestal with `createSdfBox(...)`
- add a ground plane with `createSdfPlane(...)`

Keep authored values near scene concepts such as `heroPosition`, `pedestalSize`, and `seedRadius` instead of scattering raw arrays across update code.

## Animation helper

`animateSdfPrimitive(...)` is intended for subtle motion only.

Current supported authoring patterns in this prototype are:

- bobbing hero shapes
- orbiting halo or seed shapes

Use it for hero emphasis, not for large-scale gameplay simulation. The helper is evaluated every frame, so the cheapest scenes keep the primitive count small and the motion subtle.

## Quality-scaled helpers

Two helpers keep portal content aligned with the active runtime tier.

### `createQualityScaledPortalBounds(...)`

Use this for:

- gate-aligned portal center
- portal radius
- ring thickness
- frame color/glow
- optional fullscreen spirit-world mode with a secondary mesh-view window

This keeps the portal readable across `low`, `medium`, and `high` without duplicating switch logic in every scene.

### `createQualityScaledSdfEffects(...)`

Use this as the base policy for:

- shadow enablement
- ambient occlusion enablement
- reflection-lite enablement
- trace/shadow/AO budgets derived from the backend feature matrix

The temple scene then applies a small final clamp on top of those defaults for extra framerate protection and can swap between gate mode and fullscreen spirit-world mode.

## Recommended workflow for new portal content

1. start with 3-6 primitives
2. assign clear material ids first
3. add animation only after the static shape reads well
4. keep planes and frame elements simple
5. use `createQualityScaledSdfEffects(...)` before adding any scene-specific overrides
6. test on both `medium` and `high`

## Current gameplay slice example

The gameplay slice now separates authored content data from rendering:

- object model: [src/scenes/gameplayModel.ts](../src/scenes/gameplayModel.ts)
- mesh scene assembly: [src/scenes/GameplayScene.ts](../src/scenes/GameplayScene.ts)
- SDF helper layer: [src/sdf/sdfAuthoring.ts](../src/sdf/sdfAuthoring.ts)

Current showcase specifics:

- the material world is a stepped temple with a physical Stargate-style ring at the summit
- the spirit world mirrors the temple layout with SDF terraces and gate geometry
- walking through the summit gate flips between:
  - mesh main view with spirit world inside the gate
  - spirit-world main view with a small mesh-view window

That split is the recommended pattern going forward:

- keep pure authored layout/state in a small data model
- let the scene translate that data into Babylon meshes and SDF primitives
- keep quality policy close to the final returned `SdfSceneDefinition`