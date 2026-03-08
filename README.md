# GPT Game — Temple Rift Showcase

This project now ships as a browser-first Babylon.js vertical slice with:

- TypeScript + Vite
- Babylon.js renderer
- WebGPU preference with WebGL2 fallback
- debug HUD for backend, FPS, frame time, DPR, and scale
- release-check benchmark summaries mapped against the active desktop or constrained budget class
- central configuration for future quality tiers
- Week 2 engine shell pieces:
	- `AppContext`
	- `SceneManager`
	- `InputManager`
	- `CameraController`
	- `FrameClock`
	- `FramePipeline`
- Week 3 asset pipeline pieces:
	- `AssetManager`
	- phased asset manifest scaffold
	- public asset placeholder directory
	- loader-ready Babylon.js integration
- Week 4 SDF foundation pieces:
	- fullscreen post-process scaffold
	- live SDF preview portal
	- camera-driven ray setup for future hybrid composition
- Week 5 SDF pipeline pieces:
	- data-driven SDF primitive list
	- sphere / box / torus / plane / capsule support
	- smooth union blending
	- SDF debug views in the HUD
- Week 6 hybrid composition pieces:
	- depth-aware bounded SDF portal composition on the supported path
	- shared camera-space integration for mesh + SDF preview
	- explicit backend policy for the hybrid SDF feature set

## Commands

- `npm install`
- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run lint`
- `npm run test`
- `npm run qa`

## Current scaffold scope

- bootstrap and toolchain
- Babylon scene creation
- backend detection
- runtime diagnostics
- central config
- scene lifecycle scaffolding
- input-driven dev camera
- structured frame loop
- phased asset registration and preload hooks
- runtime asset status in the debug HUD
- runtime material ownership coverage in the debug HUD
- runtime logical-resource ownership coverage in the debug HUD
- SDF preview rendering foundation for future hybrid passes
- loading/progress overlay for boot + critical asset phases
- first real Week 5 SDF primitive pipeline and debug modes
- first Week 6 hybrid depth-aware SDF composition pass

## Current runtime architecture

- app shell: [src/app/App.ts](src/app/App.ts)
- startup/bootstrap: [src/app/bootstrap.ts](src/app/bootstrap.ts)
- scene abstraction: [src/scenes/BaseScene.ts](src/scenes/BaseScene.ts)
- gameplay slice scene: [src/scenes/GameplayScene.ts](src/scenes/GameplayScene.ts)
- framework validation scene: [src/scenes/TestScene.ts](src/scenes/TestScene.ts)
- renderer facade and backend bootstrap:
	- [src/render/createEngine.ts](src/render/createEngine.ts)
	- [src/render/RendererFacade.ts](src/render/RendererFacade.ts)
	- [src/render/backend.ts](src/render/backend.ts)
- asset pipeline:
	- [src/assets/AssetManager.ts](src/assets/AssetManager.ts)
	- [src/assets/AssetManifest.ts](src/assets/AssetManifest.ts)
- SDF systems:
	- [src/sdf/SdfPreviewRenderer.ts](src/sdf/SdfPreviewRenderer.ts)
	- [src/sdf/SdfScene.ts](src/sdf/SdfScene.ts)
	- [src/sdf/SdfTypes.ts](src/sdf/SdfTypes.ts)
	- [src/sdf/sdfAuthoring.ts](src/sdf/sdfAuthoring.ts)
	- [src/sdf/sdfPreviewShader.ts](src/sdf/sdfPreviewShader.ts)

## Current gameplay showcase

- The runtime now boots into a gameplay-focused slice scene by default.
- The old validation room remains available for renderer regression checks.
- The current gameplay slice is staged as a stricter square-pyramid desert temple with a larger summit platform, four-side climbable access, warm mesh-world materials, and a mirrored spirit-world reveal.
- Walking through the summit gate flips the presentation between the material-world mesh view and the spirit-world SDF view.
- In the material world, the spirit world is visible through the physical gate. In the spirit world, the SDF scene becomes the main view and a small mesh-world window stays visible for orientation.
- The gameplay slice uses a small authored object model so terrace/column/brazier/banner/crystal/portal content is separated from the render assembly code.
- The camera/controller path now uses click-to-capture mouse look plus more responsive Quake-style acceleration, friction, jump, and air-control tuning.
- SDF authoring helpers now wrap primitive creation, motion, composite bounds, and quality-scaled effect defaults.
- The HUD now supports live scene switching between `gameplay` and `test`.
- The HUD now also surfaces stored profiling bundles, baseline selection, comparison summaries, and one-click run/bundle export controls.
- The HUD now also supports importing previously saved profiling bundle JSON so comparison history can be restored in a fresh session.
- Use `Q` to toggle the centered world overlay while exploring the shrine.
- Use `E` to cycle SDF debug modes while exploring the shrine.

## Week 3 asset scaffold

- Add placeholder assets under [public/assets](public/assets).
- Register project assets in [src/assets/AssetManifest.ts](src/assets/AssetManifest.ts).
- Use `boot` for startup-critical files, `critical` for first-play content, and `deferred` for background-load content.
- `container` assets are intended for glTF/glb scene containers.
- `texture` and `binary` assets are also scaffolded for later systems.
- The scaffold now includes a visible sample set:
	- [public/assets/models/prototype-marker.gltf](public/assets/models/prototype-marker.gltf)
	- [public/assets/textures/boot-grid.svg](public/assets/textures/boot-grid.svg)
	- [public/assets/textures/deferred-orb.svg](public/assets/textures/deferred-orb.svg)
- At runtime, the ground uses the boot texture immediately, the prototype marker loads on the critical path, and the sphere texture arrives on the deferred path.
- The current runtime manifest uses visible procedural prototype textures for the ground and sphere so the asset pipeline is obvious even before real authored art is imported.
- If a texture asset still fails at runtime, the asset system now generates a procedural fallback texture instead of crashing scene startup.
- Container preload failures are now non-fatal and surfaced in the runtime HUD, so a broken `.gltf` does not stop the scene loop.

## Week 4 SDF foundation

- A Babylon post-process now renders a live SDF preview portal from the active camera.
- The preview is enabled for `medium` and `high` quality tiers.
- That foundation has since evolved into the current gate-aligned hybrid compositor used by the Temple Rift showcase.

## Week 5 SDF foundation

- The SDF pass now consumes a scene-driven primitive list instead of only hard-coded shader content.
- Supported v1 primitives are sphere, box, torus, and plane.
- Supported debug views are shaded, normals, distance, steps, and material.
- SDF materials and bounded portal controls now come from a structured scene definition instead of shader-only constants.
- The current SDF post-process now runs on both WebGL2 and WebGPU, with WebGPU using a lower-budget mesh-first profile and fail-open fallback if initialization is not available.

## Week 6 hybrid composition

- The regular runtime scene now hosts the SDF compositor directly instead of relying on a separate demo-only path.
- On the supported path, the gate view compares SDF hit depth against the mesh scene depth to avoid the most obvious front/back ordering mistakes.
- When no backend query param is supplied, `medium` and `high` quality currently prefer WebGL2 so the hybrid SDF feature set is visible in the normal runtime.
- `?backend=webgpu` still forces WebGPU explicitly.

## Weeks 7-8 rendering and backend policy

- Week 7 focus is selective ray-tracing-inspired effects layered on top of the hybrid SDF path.
- The runtime HUD now reports active SDF material/effect coverage so Week 7 tuning is visible during play.
- The debug HUD now includes live SDF effect toggles and a material legend for faster A/B comparison.
- Backend policy is now centralized through an explicit feature matrix instead of scattered backend checks.
- The current matrix and fallback strategy are documented in [BACKEND_FEATURE_MATRIX.md](docs/BACKEND_FEATURE_MATRIX.md).
- The HUD now shows the active backend profile so fallback intent is visible at runtime.

## Week 9 profiling and export

- The runtime HUD now includes a dedicated performance row with draw-call, render-time, texture-memory, and heap visibility.
- The runtime HUD now includes a content-audit row that warns when scene/runtime metrics exceed the active budget class.
- The runtime HUD now includes a texture-audit row that highlights the largest live texture and duplicate source usage.
- The runtime HUD now includes a benchmark row that reports progress for scripted profiling runs.
- The runtime now publishes `window.__GPT_GAME_REPORT__`, `window.__GPT_GAME_REPORT_BUNDLE__`, `window.__GPT_GAME_DOWNLOAD_REPORT__()`, and `window.__GPT_GAME_DOWNLOAD_REPORT_BUNDLE__()` for exportable profiling snapshots and multi-run comparison bundles.
- HUD and loading-overlay updates are now throttled to reduce DOM churn during the frame loop.
- The SDF preview path now reuses fixed-size encoding buffers instead of reallocating them every animation tick.
- The validation scene now freezes static meshes and reduces reflection-probe refresh pressure by quality tier.

## Release-candidate status

- Milestone-by-milestone delivery history now lives in [docs/COMPLETED.md](docs/COMPLETED.md).
- Known limitations now live in [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
- Phase 2 follow-up work now lives in [docs/PHASE2_BACKLOG.md](docs/PHASE2_BACKLOG.md).
- The closed release-candidate checklist lives in [docs/TODO.md](docs/TODO.md).

## Engine reference

- The full engine usage and rebuild guide is documented in [ENGINE_GUIDE.md](docs/ENGINE_GUIDE.md).
- SDF helper authoring notes are documented in [SDF_AUTHORING.md](docs/SDF_AUTHORING.md).
- Release-candidate limitations and follow-up planning are documented in [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) and [docs/PHASE2_BACKLOG.md](docs/PHASE2_BACKLOG.md).

## QA automation

- ESLint is configured for the TypeScript scaffold.
- Vitest now covers both smoke-level checks and pure behavior tests for frame timing, pipeline ordering, asset-manifest validation, adaptive resolution, and SDF encoding helpers.
- `npm run qa` runs lint, tests, and the production build in one pass.
- The latest full QA pass completed with 58 passing tests and a successful production build.

## Maintenance notes

- A second-pass cleanup pruned the unused standalone startup-scene helper so the active runtime path is easier to reason about.
- Public APIs and core runtime modules now use more consistent doc comments for exported types, classes, and methods.

## Weeks 1–4 completion status

- The early scaffold milestones are summarized in [docs/COMPLETED.md](docs/COMPLETED.md).

## Dev controls

- `W/A/S/D` move
- `Space` jump
- `Shift` move faster
- click the canvas to capture mouse look
- `Esc` releases pointer lock
- `Q` toggle centered world overlay
- `E` cycle SDF debug modes
- `F3` toggle the dev panel
- walk through the summit gate to flip between the material and spirit worlds
- use the HUD scene buttons to switch live between the gameplay and test scenes

## Query params

- `?backend=webgl2` forces the WebGL2 preference path
- `?backend=webgpu` forces the WebGPU preference path
- `?quality=low`
- `?quality=medium`
- `?quality=high`
- `?benchmark=short`
- `?benchmark=full`
- `?scene=gameplay`
- `?scene=test`
- `?presentation=1`

## Side-by-side backend comparison workflow

- open one fresh browser session with `?backend=webgl2&quality=high&scene=gameplay`
- open a second fresh browser session with `?backend=webgpu&quality=high&scene=gameplay`
- keep each session isolated so stored runtime bundles are not mixed across the comparison pass
- use the HUD profiling panel in each session to inspect the latest run, bundle summary, and comparison rows
- download the run or bundle JSON from each session before switching to another comparison setup
- use the HUD `Import bundle` action to reload a saved bundle JSON into a fresh session when you want to continue comparing against earlier captures

## Repeatable benchmark matrix workflow

- cover `gameplay` and `test` for both `webgpu` and `webgl2`
- run at least `medium` and `high` quality for release-check coverage
- keep benchmark sessions isolated per browser tab so stored histories remain attributable
- use the profiling panel's matrix summary to confirm coverage reaches `8/8`
- use `?presentation=1` when showing the slice without the debug HUD

