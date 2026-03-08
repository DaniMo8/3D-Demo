# Engine Guide

This document explains how the current browser-first engine/runtime is organized, how to use it, which systems exist, how optimization works, and how to rebuild the project from scratch if needed.

## 1. Project purpose

This repository is a Babylon.js + TypeScript browser engine prototype focused on:

- WebGPU-first startup when appropriate
- WebGL2 fallback for broader compatibility and the most stable hybrid SDF path
- mesh + SDF hybrid rendering
- selective ray-tracing-inspired effects
- runtime profiling, benchmarking, and content-budget auditing

The project is not a generic engine package yet. It is a structured runtime slice with clear engine boundaries that can evolve into a reusable engine foundation.

## 2. Core feature set

### Rendering

- Babylon.js engine bootstrap
- WebGPU / WebGL2 backend negotiation
- quality tiers: `low`, `medium`, `high`
- adaptive resolution
- hybrid mesh + SDF portal composition, including a lower-budget WebGPU mesh-first path with fail-open fallback
- gate-aligned hybrid composition that can also flip into fullscreen spirit-world presentation with a mesh-view window
- SDF debug views
- selective SDF soft shadows, ambient occlusion, reflection-lite, refraction-lite

### Runtime systems

- app bootstrap and failure handling
- frame clock and ordered frame pipeline
- scene lifecycle and scene switching abstraction
- FPS-style camera controller
- asset registration, phased preloading, fallback textures
- loading overlay
- debug HUD
- gameplay slice scene plus validation scene split for safer iteration

### Profiling and optimization

- runtime profiler with draw calls, render time, texture memory, heap visibility
- repeatable benchmark mode with scripted camera motion
- benchmark acceptance summaries mapped against the active desktop or constrained frame-time budget
- content-budget warnings
- material-ownership audit coverage for scene-created materials
- logical runtime-resource ownership coverage for scene-created effect systems such as glow layers, probes, and the SDF post-process
- per-texture offender and duplicate-source audit, including scene-owned probe, glow, depth, and post-process attribution when assets are not manifest-backed
- visible HUD profiling workflow with grouped baseline selection, grouped history summaries, filters, import/export, named run history, targeted history pruning, bulk keep-selected cleanup, and rule-based trimming of older histories
- single-run and multi-run JSON export through browser globals for scripting and offline inspection
- explicit known-issues and phase-2 backlog docs for release-candidate handoff

## 3. Startup flow

The runtime startup path is:

1. `src/main.ts`
   - imports global styles
   - calls `bootstrap()`
2. `src/app/bootstrap.ts`
   - resolves `#app`
   - creates `GameConfig`
   - constructs `App`
   - renders fatal startup UI if initialization fails
3. `src/app/App.ts`
   - creates the renderer/engine
   - creates input, assets, HUD, and overlay systems
   - activates the main scene through `SceneManager`
   - preloads boot content
   - starts the frame loop

## 4. How to run the engine

## Install

- `npm install`

## Development

- `npm run dev`

## Validation

- `npm run lint`
- `npm run test`
- `npm run build`
- `npm run qa`

## Preview production build

- `npm run preview`

## Runtime controls

- `W/A/S/D` move
- `Space` jump
- `Shift` move faster
- click the canvas to capture mouse look
- `Esc` releases pointer lock
- `Q` toggle centered world overlay
- `E` cycle SDF debug mode
- `F3` toggle the dev panel
- walk through the summit gate to flip between the material and spirit worlds

## Query parameters

- `?backend=webgpu`
- `?backend=webgl2`
- `?quality=low`
- `?quality=medium`
- `?quality=high`
- `?benchmark=short`
- `?benchmark=full`
- `?presentation=1`

## Side-by-side backend comparison workflow

For repeatable backend checks from fresh browser sessions:

1. open one session with `?backend=webgl2&quality=high&scene=gameplay`
2. open another fresh session with `?backend=webgpu&quality=high&scene=gameplay`
3. use the HUD `Name run` control if you want to keep multiple passes from the same browser session side by side
4. use the HUD profiling panel to review the latest run, select a baseline, and filter backend/quality comparisons
5. use the grouped baseline selector when the local bundle contains several named histories
6. use the matrix coverage summary in the profiling panel to confirm the current run set has covered `gameplay` and `test` across `webgpu`/`webgl2` at `medium`/`high`

## Presentation workflow

- add `?presentation=1` to hide the debug HUD for non-technical reviews
- keep a second tab without presentation mode open if live profiling or run export is still needed
6. use `Clear history` when you want to remove just the currently selected named run instead of wiping the full bundle
7. use `Keep selected` when you want to bulk-prune every other history and keep only the currently selected run family
8. use `Trim older` when you want to keep only the latest $N$ histories per scene/mode family across the local bundle
9. use the one-click `Keep 1`, `Keep 3`, or `Keep 5` buttons when you want preset retention without opening the prompt flow
10. download the single-run and bundle JSON outputs before changing the session setup if you want an offline checkpoint

This keeps the visible Week 11 profiling workflow aligned with the stored runtime-report bundle while still allowing isolated cleanup when a named history is no longer useful.

## 5. Engine architecture

### 5.1 App layer

#### `src/main.ts`
Entry point.

#### `src/app/bootstrap.ts`
Startup wrapper and fatal-error rendering.

#### `src/app/App.ts`
Main engine shell.

Responsibilities:

- engine creation and fallback handling
- render-scale setup
- scene activation
- phased asset preload orchestration
- HUD and loading overlay updates
- runtime profiler / benchmark / content audit integration
- disposal ordering

#### `src/app/AppContext.ts`
Shared service bundle passed into scenes.

### 5.2 Config layer

#### `src/config/quality.ts`
Defines runtime quality presets.

#### `src/config/gameConfig.ts`
Resolves config from URL/query params.

Responsibilities:

- backend preference policy
- quality selection
- benchmark mode configuration

### 5.3 Core runtime loop

#### `src/core/FrameClock.ts`
Computes clamped `deltaSeconds`, elapsed time, and frame timestamp.

#### `src/core/FramePipeline.ts`
Ordered stage runner for per-frame work.

#### `src/core/types.ts`
Shared backend and engine type aliases.

### 5.4 Rendering layer

#### `src/render/backend.ts`
Backend selection and startup diagnostics.

#### `src/render/capabilities.ts`
Backend feature matrix.

This is the policy layer for:

- SDF availability
- effect budgets
- adaptive floor
- render scale multiplier
- degraded fallback behavior

#### `src/render/createEngine.ts`
Creates Babylon `Engine` or `WebGPUEngine` and applies fallback behavior.

#### `src/render/RendererState.ts`
Internal renderer state contract.

#### `src/render/RendererFacade.ts`
Thin wrapper around the Babylon engine.

#### `src/render/DynamicResolutionController.ts`
Adaptive resolution logic.

### 5.5 Scene layer

#### `src/scenes/BaseScene.ts`
Base class for managed scenes.

Defines:

- lifecycle hooks
- quality application hook
- SDF debug/effect hook surface

#### `src/scenes/SceneManager.ts`
Owns scene registration, activation, updating, and disposal.

#### `src/scenes/gameplayModel.ts`
Pure authored gameplay object model for the Temple Rift showcase slice.

Responsibilities:

- define terrace, stair, column, brazier, banner, crystal, and portal layout data
- keep gameplay content state separate from Babylon mesh construction
- provide a compact summary surface for tests/docs

#### `src/scenes/TestScene.ts`
Current validation/showcase scene.

Responsibilities:

- mesh-world creation
- animated showcase content
- quality-visual differences
- SDF portal integration
- live effect toggles
- reflection probe setup

#### `src/scenes/GameplayScene.ts`
Current gameplay slice scene.

Responsibilities:

- build the stepped temple and summit gate from the authored gameplay object model
- animate authored shrine accents, braziers, crystals, and gate elements
- translate authored portal data into SDF helper calls and gate-aligned composite bounds
- handle walking through the gate to flip between material-world and spirit-world presentation
- expose live SDF toggles for review in the HUD

### 5.6 Input and camera

#### `src/input/InputManager.ts`
Tracks keyboard and pointer state.

Current behavior:

- click-to-capture pointer lock
- accumulated mouse look while locked
- keyboard state plus one-shot key presses

#### `src/camera/CameraController.ts`
FPS-style camera movement with gravity, jump, walkable-surface grounding, and Quake-like acceleration/friction tuning.

### 5.7 Asset pipeline

#### `src/assets/AssetTypes.ts`
Asset contracts, statuses, and texture ownership metadata.

#### `src/assets/AssetManifest.ts`
Default manifest.

Each entry can define:

- `id`
- `kind`
- `url`
- `phase`
- `owner`
- `description`

#### `src/assets/AssetManager.ts`
Central asset loader.

Responsibilities:

- manifest registration
- preload by phase
- scene-aware container caching
- procedural/fallback texture creation
- texture ownership tracking for runtime audits

#### `src/assets/validateAssetManifest.ts`
Manifest validation helper used by tests.

### 5.8 Debug / profiling / audit systems

#### `src/debug/stats.ts`
Lightweight FPS and frame-time rolling stats.

#### `src/debug/sceneMetrics.ts`
Counts meshes, materials, textures, vertices, and post-processes.

#### `src/debug/runtimeProfiler.ts`
Babylon instrumentation wrapper.

## 6. SDF authoring workflow

The current SDF authoring helper flow is documented in [SDF_AUTHORING.md](SDF_AUTHORING.md).

Use that document when:

- adding new portal hero content
- tuning SDF material assignments
- applying quality-scaled portal/effect defaults
- extending the gameplay slice Stargate/window composition from authored data

Reports:

- draw calls
- frame/render timing
- active mesh evaluation timing
- estimated texture memory
- heap usage when available

#### `src/debug/benchmarkRunner.ts`
Repeatable benchmark path runner.

Outputs:

- console table
- `window.__GPT_GAME_BENCHMARK__`

#### `src/debug/contentAudit.ts`
Checks scene/runtime counts against budget classes.

#### `src/debug/textureAudit.ts`
Reports:

- largest texture offenders
- duplicate source usage
- manifest ownership / phase attribution

#### `src/debug/runtimeReport.ts`
Combines profiler, metrics, benchmark, content-audit, and texture-audit state into downloadable single-run snapshots and persistent multi-run comparison bundles.

Exports:

- `window.__GPT_GAME_REPORT__`
- `window.__GPT_GAME_REPORTS__`
- `window.__GPT_GAME_REPORT_BUNDLE__`
- `window.__GPT_GAME_DOWNLOAD_REPORT__()`
- `window.__GPT_GAME_DOWNLOAD_REPORT_BUNDLE__()`
- `window.__GPT_GAME_CLEAR_REPORT_BUNDLE__()`
- `window.__GPT_GAME_IMPORT_REPORT_BUNDLE__(json)`
- `window.__GPT_GAME_REMOVE_REPORT_HISTORY__(runId)`
- `window.__GPT_GAME_RETAIN_REPORT_HISTORIES__(runIds)`
- `window.__GPT_GAME_TRIM_REPORT_HISTORIES__(countPerFamily)`

Week 11 UI policy:

- keep browser globals for automation, console inspection, and imported/exported JSON workflows
- keep common day-to-day actions visible in the HUD: grouped baseline selection, filtering, naming runs, importing bundles, downloading snapshots, clearing one history, bulk-pruning other histories via keep-selected cleanup, trimming older histories by family with either preset or prompt-driven counts, or clearing the full bundle
- avoid moving every low-level debug surface into the HUD if it is primarily useful for scripting or external tooling

#### `src/debug/debugHud.ts`
Main runtime HUD.

Current key rows:

- backend selection
- metrics
- perf
- content
- tex
- benchmark
- SDF state
- quality / scale / DPR

### 5.9 UI layer

#### `src/ui/LoadingOverlay.ts`
Blocking boot/critical loading overlay.

### 5.10 SDF layer

#### `src/sdf/SdfTypes.ts`
SDF primitive/material encoding helpers.

#### `src/sdf/SdfScene.ts`
Scene-side SDF payload interfaces and defaults.

#### `src/sdf/sdfAuthoring.ts`
Helper layer for authoring SDF primitives, simple motion, and quality-aware composite/effect defaults without editing shader-facing structures directly.

#### `src/sdf/SdfPreviewRenderer.ts`
Hybrid SDF compositor that supports both gate-bounded rendering and fullscreen spirit-world presentation with a mesh-view window.

#### `src/sdf/sdfPreviewShader.ts`
SDF preview fragment shader source.

## 6. Tests

### `tests/framework.smoke.test.ts`
Protects high-level invariants:

- bootstrap exists
- manifest stays valid
- quality tiers remain ordered
- manifest owner labels remain present

### `tests/framework.behavior.test.ts`
Covers:

- frame clock and frame pipeline behavior
- adaptive resolution behavior
- SDF encoding helpers
- backend policy helpers
- benchmark helpers
- profiler helpers
- content audit helpers
- texture audit helpers
- runtime report history, import/export, comparison, and pruning helpers

## 7. Optimization systems currently in place

### Backend specialization

- WebGPU: mesh-first primary profile
- WebGL2: hybrid fallback profile

### Adaptive resolution

- quality-tier aware
- backend-floor aware
- smoothed frame-time decisions

### Scene-side cost trimming

- static world matrices frozen where appropriate
- pointer-move picking disabled in validation scene
- reflection probe refresh reduced by quality tier

### Allocation reduction

- SDF upload buffers are reused
- HUD and loading overlay are throttled

### Runtime visibility

- profiler and audit systems expose cost directly in the HUD

## 8. How to add a new scene

1. create a new class under `src/scenes/`
2. extend `BaseScene`
3. implement `camera`, `onInit()`, and `onUpdate()`
4. optionally implement quality/SDF hooks
5. register the scene in `App.ts` through `SceneManager.register()`

## 9. How to add a new asset

1. add the asset file under `public/assets` if authored content is needed
2. register the asset in `src/assets/AssetManifest.ts`
3. set:
   - `id`
   - `kind`
   - `url`
   - `phase`
   - `owner`
   - `description`
4. load it through `AssetManager`
5. if it is a texture, the runtime audit will now attribute it back to that manifest entry

## 10. How to extend profiling

Recommended extension points:

- `runtimeProfiler.ts` for additional counters
- `benchmarkRunner.ts` for more repeatable scenarios
- `contentAudit.ts` for new budget rules
- `textureAudit.ts` for richer per-texture reporting

## 11. Rebuild guide from scratch

If this project had to be reconstructed, rebuild in this order:

1. toolchain
   - Vite
   - TypeScript
   - ESLint
   - Vitest
2. bootstrap
   - `main.ts`
   - `bootstrap.ts`
   - `App.ts`
3. rendering foundation
   - backend selection
   - capability matrix
   - engine creation
   - renderer facade
4. runtime loop
   - frame clock
   - frame pipeline
5. scene system
   - `BaseScene`
   - `SceneManager`
   - validation scene
6. input and camera
7. asset pipeline and loading overlay
8. debug HUD and stats
9. SDF data model, renderer, and shader
10. profiling, benchmark, content audit, texture audit
11. tests
12. milestone docs

## 12. Deep audit summary

Current structural assessment:

- architecture is cleanly layered for a prototype runtime
- runtime policy is centralized where it should be (`gameConfig`, `capabilities`, `backend`)
- debug and optimization systems are now first-class engine modules, not ad hoc logic
- asset ownership is explicit enough for texture auditing
- the unused legacy startup-scene helper was removed during the audit to reduce confusion

Remaining future opportunities:

- expand authored asset coverage beyond the current prototype set
- split `App.ts` further if more subsystems are added in Weeks 10–12
- surface bundle comparisons directly in the HUD or a dedicated profiling panel
