# Babylon.js + TypeScript + WebGPU/WebGL2 Hybrid Rendering
## 12-Week Implementation Roadmap

This document is a detailed delivery plan for building a browser-first 3D engine/runtime using:

- **TypeScript** for application and engine code
- **Babylon.js** as the rendering framework foundation
- **WebGPU** as the primary backend
- **WebGL2** as the fallback backend
- **Hybrid rendering** with standard mesh rendering plus future SDF and ray-tracing-inspired effects

---

# 1. Product Goal

By the end of Week 12, the project should have a **vertical slice** that:

- boots reliably in modern browsers
- prefers WebGPU and falls back to WebGL2
- streams compressed 3D assets
- supports standard mesh rendering for core content
- supports an SDF rendering path for hero effects/objects
- includes selective ray-tracing-inspired effects
- exposes quality tiers for desktop and mobile
- has profiling, debugging, and deployment-ready structure

---

# 2. Planning Assumptions

## Team assumptions
This roadmap works best for:

- 1 rendering engineer
- 1 gameplay/web engineer
- 1 technical artist/generalist

It can also be adapted for a solo developer by reducing scope.

## Time assumptions
- 5 working days per week
- 12 weeks total
- 60 implementation days

## Technical constraints
- Browser-first delivery
- Must work without requiring WebGPU-only support
- Must remain efficient enough for desktop and mid-tier mobile targets
- Must avoid full-scene real-time path tracing as a baseline requirement

---

# 3. Delivery Principles

## Core rule
**Do not use SDF and ray-tracing-style rendering for everything.**
Use them where they create meaningful visual differentiation.

## Use mesh rendering for
- environment geometry
- characters
- props
- streamed world content
- most gameplay-visible assets

## Use SDF rendering for
- hero props
- procedural set pieces
- portals
- volume-like effects
- smooth blends and morphs
- selective special materials

## Use ray-tracing-inspired effects for
- SDF soft shadows
- ambient occlusion
- reflections/refraction on selected surfaces
- thickness/translucency approximations
- selective hybrid lighting features

---

# 4. Milestones

## Milestone A — End of Week 4
Stable browser 3D runtime exists with backend fallback and content loading.

## Milestone B — End of Week 8
Hybrid renderer exists with first SDF rendering and backend-specific feature paths.

## Milestone C — End of Week 12
Vertical slice is stable, profiled, and deployable.

---

# 5. Weekly Summary

| Week | Theme | Outcome |
|---|---|---|
| 1 | Bootstrap | App boots, Babylon renders, backend detection works |
| 2 | Engine shell | Scene system, input, camera, frame loop |
| 3 | Asset pipeline | glTF compression, async loading, streaming |
| 4 | Baseline renderer | Quality tiers, dynamic resolution, performance budgets |
| 5 | SDF foundation | First SDF objects and debugging views |
| 6 | Hybrid composition | Mesh + SDF coexistence |
| 7 | Ray-inspired effects | SDF shadows, AO, reflections/refraction-lite |
| 8 | Backend specialization | WebGPU primary path, WebGL2 degraded path |
| 9 | Performance pass I | CPU, GC, draw call, memory optimization |
| 10 | Tooling + gameplay | Gameplay integration and authoring helpers |
| 11 | Performance pass II | Mobile optimization and deployment realism |
| 12 | Stabilization | Vertical slice hardening and release candidate |

---

# 6. Detailed 12-Week Plan

---

# Week 1 — Bootstrap and Technical Proof

## Week goals
- establish the project foundation
- prove Babylon.js bootstraps correctly
- detect WebGPU and fallback to WebGL2
- create a debug overlay
- make startup behavior explicit and observable

## Deliverables
- project compiles and runs locally
- blank or simple 3D scene renders
- backend selection is visible in logs/HUD
- initial configuration system exists

## Exit criteria
- the app runs reliably in at least one WebGPU-capable browser
- the app falls back cleanly to WebGL2
- the app displays clear error messaging if no supported backend exists

### Day 1 — Project setup
**Objectives**
- initialize project and toolchain
- establish strict TypeScript baseline
- confirm local iteration speed

**Tasks**
- initialize `package.json`
- install Vite + TypeScript
- install Babylon.js packages
- configure `tsconfig.json` with strict settings
- configure formatting/linting
- create root HTML entry
- create `src/main.ts`
- verify dev server with hot reload

**Artifacts**
- `package.json`
- `tsconfig.json`
- `vite.config.ts`
- `index.html`
- `src/main.ts`

**Checks**
- `npm run dev` or equivalent launches successfully
- no TypeScript setup issues remain

### Day 2 — Babylon bootstrap
**Objectives**
- render first scene
- establish canvas ownership
- validate resize behavior

**Tasks**
- create canvas mount path
- create Babylon engine instance
- create scene, camera, light, and one test mesh
- add simple animation loop
- handle browser resize
- confirm frame loop stability

**Artifacts**
- `src/render/createEngine.ts`
- `src/render/createScene.ts`
- test scene bootstrap code

**Checks**
- rotating mesh visible
- no canvas resize distortion
- render loop stable

### Day 3 — Backend detection
**Objectives**
- prefer WebGPU
- fallback safely to WebGL2
- expose actual backend in runtime state

**Tasks**
- add support probes for WebGPU and WebGL2
- implement backend preference logic
- log startup decisions
- expose backend state to engine runtime
- define startup failure path if unsupported

**Artifacts**
- `src/render/backend.ts`
- `src/render/capabilities.ts`

**Checks**
- WebGPU path activates when available
- WebGL2 fallback activates when forced or required

### Day 4 — Debug HUD and diagnostics
**Objectives**
- make runtime state visible immediately

**Tasks**
- implement debug HUD overlay
- show FPS and frame time
- show backend type
- show resolution, DPR, and quality tier
- show startup warnings/errors

**Artifacts**
- `src/debug/debugHud.ts`
- `src/debug/stats.ts`

**Checks**
- HUD updates every frame
- backend/status data is readable and correct

### Day 5 — Config and startup policy
**Objectives**
- avoid hard-coded behavior
- prepare for future feature flags

**Tasks**
- add central config module
- define quality presets
- add runtime flags:
  - allow WebGPU
  - allow WebGL2 fallback
  - debug HUD enabled
  - preferred resolution scale
- optionally support URL query overrides

**Artifacts**
- `src/config/gameConfig.ts`
- `src/config/quality.ts`

**Checks**
- app behavior changes through config instead of code edits

### Week 1 review
**What must be true**
- the project is a valid browser runtime, not a one-off spike
- backend detection and debug visibility are working
- app can now evolve without rewriting bootstrap code

---

# Week 2 — Engine Shell and Core Runtime

## Week goals
- refactor bootstrap into a maintainable engine shell
- define scene lifecycle
- add input and camera
- establish frame pipeline
- prepare for systems growth

## Deliverables
- `App` lifecycle class
- renderer facade
- scene manager
- input manager
- camera controller
- structured frame loop

## Exit criteria
- subsystems are separated cleanly
- scene switching works
- input and camera are usable for development

### Day 6 — App container and lifecycle
**Objectives**
- remove ad hoc bootstrap coupling
- define init order and shutdown flow

**Tasks**
- create `App` class
- define `AppContext`
- separate startup stages:
  - config
  - renderer
  - systems
  - scene
  - loop
- add teardown/reset hooks

**Artifacts**
- `src/app/App.ts`
- `src/app/AppContext.ts`
- `src/app/bootstrap.ts`

**Checks**
- app startup order is deterministic
- core objects are reachable via context

### Day 7 — Renderer facade
**Objectives**
- isolate backend-specific behavior
- make future custom render passes easier to integrate

**Tasks**
- add `RendererFacade`
- centralize engine, scene render, resize, and capabilities access
- add renderer state tracking
- ensure gameplay code does not need backend branching

**Artifacts**
- `src/render/RendererFacade.ts`
- `src/render/RendererState.ts`

**Checks**
- renderer can be interacted with from a small unified API

### Day 8 — Scene manager
**Objectives**
- support multiple scenes cleanly
- establish scene lifecycle rules

**Tasks**
- create `BaseScene`
- create `SceneManager`
- implement scene registration and swapping
- create one `TestScene`
- define scene methods:
  - `init()`
  - `update(dt)`
  - `render()` or delegated render
  - `dispose()`

**Artifacts**
- `src/scenes/BaseScene.ts`
- `src/scenes/SceneManager.ts`
- `src/scenes/TestScene.ts`

**Checks**
- test scene loads and unloads cleanly

### Day 9 — Input and camera
**Objectives**
- add real interactivity and dev navigation

**Tasks**
- implement keyboard state handling
- implement mouse and pointer delta tracking
- add orbit or free-fly dev camera
- define engine-facing input API
- avoid deep gameplay coupling to Babylon event helpers

**Artifacts**
- `src/input/InputManager.ts`
- `src/camera/CameraController.ts`

**Checks**
- camera movement works predictably
- input state is queryable by systems

### Day 10 — Frame pipeline and timing
**Objectives**
- define the real engine loop
- prepare for update/render separation

**Tasks**
- add `FrameClock`
- define frame stages:
  - input
  - update
  - camera
  - render
  - debug HUD
- add delta time handling
- optionally add fixed-step placeholder

**Artifacts**
- `src/core/FrameClock.ts`
- `src/core/FramePipeline.ts`

**Checks**
- frame loop is structured and extensible

### Week 2 review
**What must be true**
- the app is now an engine shell, not a bootstrap demo
- future SDF and hybrid work can be layered on top cleanly

---

# Week 3 — Asset Pipeline and Streaming Foundation

## Week goals
- adopt proper content formats
- establish compressed web-friendly asset flow
- support asynchronous loading and staged activation

## Deliverables
- glTF asset path operational
- geometry compression integrated
- texture compression plan integrated
- asset manager supports async loading

## Exit criteria
- first nontrivial scene loads via real asset pipeline
- downloads and startup costs are measurable

### Day 11 — Asset pipeline design
**Objectives**
- choose formats and processing tools before content expands

**Tasks**
- adopt `glTF` / `.glb` as standard runtime model format
- evaluate Draco vs Meshopt workflow
- define texture path using KTX2/Basis
- define environment map and HDR conventions
- document import/export rules for content creators

**Artifacts**
- asset pipeline design note
- import/export checklist

**Checks**
- chosen formats are compatible with Babylon workflow and deployment constraints

### Day 12 — Asset manager implementation
**Objectives**
- centralize loading, tracking, and scene registration

**Tasks**
- build asset manager service
- support async loading promises
- track asset states:
  - queued
  - loading
  - ready
  - failed
- add simple error reporting and retry policy

**Artifacts**
- `src/assets/AssetManager.ts`
- `src/assets/AssetTypes.ts`

**Checks**
- assets can be requested from scenes through one system

### Day 13 — Compressed mesh loading
**Objectives**
- prove compressed geometry flow

**Tasks**
- integrate compressed glTF loading
- validate a representative model import
- track parse times and transfer sizes
- confirm compression works with scene load path

**Artifacts**
- sample assets
- compression test report

**Checks**
- compressed model loads and renders correctly

### Day 14 — Texture pipeline and material conventions
**Objectives**
- establish safe web texture policy before content scales

**Tasks**
- define maximum texture sizes by quality tier
- set up texture compression workflow
- define material naming and usage conventions
- ensure correct sRGB/linear handling
- add texture load diagnostics

**Artifacts**
- texture policy doc
- test assets with compressed textures

**Checks**
- no obvious color-space or material mismatch issues

### Day 15 — Streaming scene assembly
**Objectives**
- avoid loading everything at once

**Tasks**
- split scene load into phases:
  - critical boot assets
  - visible-at-start assets
  - deferred assets
- add loading progress reporting
- allow scene activation after minimum viable assets are ready

**Artifacts**
- staged loading flow
- loading UI placeholder

**Checks**
- first contentful render happens before full scene load completion

### Week 3 review
**What must be true**
- the project now has a web-capable content pipeline
- future performance issues are not being baked in by bad asset policy

---

# Week 4 — Baseline Renderer and Scalability

## Week goals
- create a stable non-SDF rendering baseline
- implement performance tiers
- add dynamic resolution scaling
- define budgets

## Deliverables
- baseline mesh renderer
- quality presets wired into runtime
- dynamic resolution support
- budget sheet

## Exit criteria
- scene runs within initial performance targets on at least one desktop and one constrained class of device

### Day 16 — Baseline render setup
**Objectives**
- stabilize default mesh rendering path before advanced effects

**Tasks**
- configure camera defaults
- configure default light rig
- validate standard Babylon scene rendering path
- remove unnecessary heavy defaults

**Artifacts**
- baseline render settings
- baseline scene metrics

**Checks**
- stable frame pacing with standard content

### Day 17 — Quality tier implementation
**Objectives**
- formalize scalability rather than tuning by hand each week

**Tasks**
- wire low/medium/high presets to runtime systems
- control:
  - shadow quality
  - texture size ceiling
  - MSAA or AA mode
  - post-processing toggles
  - resolution scale
- add preset switching in debug UI

**Artifacts**
- quality tier implementation
- debug control hooks

**Checks**
- changing tier changes real renderer cost

### Day 18 — Dynamic resolution scaling
**Objectives**
- create a core browser survival tool early

**Tasks**
- implement internal render scale control
- allow fixed scale and adaptive scale modes
- display scale in HUD
- avoid breaking UI crispness if possible

**Artifacts**
- dynamic resolution system

**Checks**
- resolution scale changes correctly without engine instability

### Day 19 — Performance budgets
**Objectives**
- create measurable limits now

**Tasks**
- define target budgets for:
  - draw calls
  - triangles
  - texture memory
  - frame time
  - shader pass count
- define separate desktop/mobile target budgets
- add HUD counters where possible

**Artifacts**
- performance budget document
- HUD metrics extensions

**Checks**
- scene metrics can be compared against budgets

### Day 20 — Baseline optimization review
**Objectives**
- lock a healthy baseline before SDF work starts

**Tasks**
- remove obvious bottlenecks in current baseline
- review any expensive materials/effects
- verify compressed assets are actually helping
- capture benchmark snapshots

**Artifacts**
- week 4 benchmark report

**Checks**
- baseline renderer is reliable enough to support hybrid rendering next

### Week 4 review
**What must be true**
- mesh rendering is healthy
- quality scaling exists
- future SDF work has a stable baseline to compose against

---

# Week 5 — SDF Foundation

## Week goals
- add first SDF rendering path
- define SDF content representation
- render procedural primitives
- add SDF debugging views

## Deliverables
- first SDF ray-marched pass
- primitive support
- normal estimation
- debugging outputs

## Exit criteria
- at least one scene renders SDF objects correctly on WebGPU
- degraded or placeholder behavior is defined for WebGL2 path

### Day 21 — SDF architecture design
**Objectives**
- define how SDF data enters the renderer

**Tasks**
- decide SDF content model:
  - shader-authored scene
  - buffer-driven primitive list
  - hybrid of both
- define supported primitive set for v1
- define transform and material payload structure
- define SDF-specific feature flags

**Artifacts**
- SDF architecture note
- primitive schema draft

**Checks**
- representation is simple enough to ship and extensible enough for later features

### Day 22 — First SDF pass skeleton
**Objectives**
- establish custom render path for SDF work

**Tasks**
- create custom pass or material path in Babylon
- render a bounded raymarch target
- confirm shader pipeline integration
- expose SDF pass enable/disable in debug controls

**Artifacts**
- first SDF pass integration

**Checks**
- pass executes without destabilizing regular mesh rendering

### Day 23 — Primitive support
**Objectives**
- render useful shapes immediately

**Tasks**
- implement sphere SDF
- implement box/rounded box SDF
- implement torus SDF
- implement plane SDF
- implement smooth union operation

**Artifacts**
- primitive shader functions/modules

**Checks**
- each primitive renders correctly in isolation and in simple combinations

### Day 24 — Normal estimation and material basics
**Objectives**
- make SDF surfaces look like real geometry rather than flat masks

**Tasks**
- add finite-difference normal estimation
- add basic diffuse/specular shading
- add simple material IDs or color assignment
- compare results under different epsilon values

**Artifacts**
- shaded SDF object demo

**Checks**
- normals are stable and visually correct enough for motion

### Day 25 — Debugging views
**Objectives**
- give the team visibility into SDF performance and correctness

**Tasks**
- add debug view modes:
  - hit/miss
  - normal
  - step count
  - distance
  - material ID
- add shader tuning controls where possible

**Artifacts**
- SDF debug panel and render modes

**Checks**
- developers can diagnose SDF oversampling or instability quickly

### Week 5 review
**What must be true**
- the project has a real SDF rendering capability now
- SDF work is observable and debuggable

---

# Week 6 — Hybrid Composition

## Week goals
- make mesh and SDF rendering coexist correctly
- solve composition, depth, and scene ownership rules

## Deliverables
- hybrid scene containing meshes and SDF objects
- composition rules
- shared lighting/camera behavior

## Exit criteria
- hybrid content renders without obvious sorting/depth artifacts in normal gameplay views

### Day 26 — Depth/composition design
**Objectives**
- choose how SDF outputs merge with mesh scene rendering

**Tasks**
- evaluate composition strategy
- decide whether SDF is:
  - full-screen pass
  - region-bounded pass
  - object-bounded composited pass
- define interaction with depth buffer and skybox/background

**Artifacts**
- hybrid composition design note

**Checks**
- chosen method is practical for both WebGPU and fallback path

### Day 27 — Camera and transform integration
**Objectives**
- ensure SDF pass shares scene camera and world space correctly

**Tasks**
- wire camera matrices into SDF pass
- verify world/object transforms
- validate object placement with Babylon scene coordinates
- ensure camera movement keeps SDF visuals stable

**Artifacts**
- camera-integrated SDF composition

**Checks**
- SDF objects track world space correctly

### Day 28 — Lighting integration
**Objectives**
- align mesh and SDF objects visually

**Tasks**
- share or approximate common light rig between mesh and SDF paths
- match sky/ambient contribution
- tune material response so SDF and mesh content do not feel disconnected

**Artifacts**
- hybrid lighting calibration

**Checks**
- SDF objects look like part of the same scene

### Day 29 — Hybrid scene test
**Objectives**
- test realistic coexistence, not isolated demos

**Tasks**
- place SDF hero props into a real mesh scene
- test camera movement and silhouettes
- test multiple SDF objects in one scene
- evaluate cost under quality tiers

**Artifacts**
- first hybrid scene test map

**Checks**
- no obvious clipping or depth-order failure in primary camera routes

### Day 30 — Composition hardening
**Objectives**
- address hybrid bugs before lighting features expand

**Tasks**
- fix edge cases from test scene
- document content constraints for SDF placement
- define “safe usage” guidelines for designers/artists

**Artifacts**
- hybrid scene usage guidelines

**Checks**
- team can place hybrid content predictably

### Week 6 review
**What must be true**
- hybrid rendering is now a real product feature, not a prototype branch

---

# Week 7 — Ray-Tracing-Inspired Effects

## Week goals
- add the selective effects that justify hybrid rendering
- keep them bounded, scalable, and measurable

## Deliverables
- SDF soft shadows
- ambient occlusion
- first reflection/refraction-lite experiment
- effect toggles by quality tier

## Exit criteria
- at least one standout scene demonstrates meaningful visual benefit
- effect cost remains tunable and bounded

### Day 31 — Soft shadows
**Objectives**
- add high-value lighting improvement first

**Tasks**
- implement SDF soft shadow march toward light
- expose step count and softness tuning
- tie quality tiers to shadow quality
- compare desktop and constrained-device cost

**Artifacts**
- SDF soft shadow implementation

**Checks**
- shadows improve depth perception without unacceptable frame cost

### Day 32 — Ambient occlusion
**Objectives**
- improve contact and volume perception on SDF objects

**Tasks**
- implement SDF ambient occlusion sampling
- expose AO intensity and sample count
- allow AO disable path for low tier

**Artifacts**
- AO implementation and controls

**Checks**
- AO gives clear value and remains bounded in cost

### Day 33 — Reflections or refraction-lite
**Objectives**
- begin selective ray-like effects on chosen materials only

**Tasks**
- choose one v1 experiment:
  - simple reflection approximation
  - refraction-lite for portal/glass object
  - scene color/depth hybrid approximation
- keep feature tightly scoped to specific objects/materials

**Artifacts**
- first reflection/refraction-lite demo

**Checks**
- effect is visually convincing enough to justify retention

### Day 34 — Material specialization
**Objectives**
- make advanced effects usable rather than isolated experiments

**Tasks**
- add material flags for SDF surfaces
- define effect eligibility:
  - shadow receiving/casting
  - AO enabled
  - reflective
  - translucent
- document performance implications per material type

**Artifacts**
- SDF material policy draft

**Checks**
- feature use can be controlled per object/material

### Day 35 — Showcase scene and tuning
**Objectives**
- create a showcase proving the direction is worth continuing

**Tasks**
- build one visually focused scene
- profile cost of each effect independently
- add HUD counters for effect states
- decide which features remain enabled by default

**Artifacts**
- hybrid showcase scene
- effect tuning report

**Checks**
- a clear “why hybrid matters” demo exists

### Week 7 review
**What must be true**
- SDF/ray-inspired effects now create actual product differentiation

---

# Week 8 — Backend Specialization and Fallback Strategy

## Week goals
- treat WebGPU and WebGL2 as intentional product tiers
- move advanced work into the right path
- ensure degraded fallback is graceful

## Deliverables
- explicit feature matrix by backend
- WebGPU-enhanced path
- WebGL2 fallback path

## Exit criteria
- same content can load under both backends
- missing features degrade rather than break

### Day 36 — Feature matrix
**Objectives**
- stop treating backend differences as implicit

**Tasks**
- define backend feature matrix for:
  - SDF rendering
  - step counts
  - AO
  - shadows
  - reflection/refraction-lite
  - compute-assisted systems
- wire matrix into runtime capability model

**Artifacts**
- backend feature matrix document

**Checks**
- capability gating is centralized and explicit

### Day 37 — WebGPU specialization
**Objectives**
- begin taking advantage of the primary backend

**Tasks**
- move SDF/object data to better GPU-friendly buffers where relevant
- evaluate whether any preparation or effect data should move to GPU-side processing
- optimize pipeline flow for WebGPU path

**Artifacts**
- first WebGPU-specialized optimization pass

**Checks**
- WebGPU path shows measurable efficiency or quality advantage

### Day 38 — WebGL2 degraded path
**Objectives**
- define practical fallback, not feature parity fantasy

**Tasks**
- reduce march counts for WebGL2
- reduce effect resolution
- disable most expensive material modes
- simplify shader branches where possible
- document expected visual differences

**Artifacts**
- WebGL2 fallback settings profile

**Checks**
- WebGL2 version still looks coherent and playable

### Day 39 — Backend QA scene sweep
**Objectives**
- validate both paths against the same content

**Tasks**
- test multiple scenes on both backends
- record visual differences
- record performance differences
- fix backend-specific failures and regressions

**Artifacts**
- backend comparison report

**Checks**
- known differences are acceptable and documented

### Day 40 — Fallback hardening
**Objectives**
- make backend selection production-safe

**Tasks**
- improve startup fallback UX
- add diagnostic warning when falling back
- confirm feature flags cannot enable unsupported features accidentally
- freeze backend-specific defaults for next phase

**Artifacts**
- finalized backend startup policy

**Checks**
- backend transitions are clean and predictable

### Week 8 review
**What must be true**
- the renderer now has a true browser strategy, not a single-backend assumption

---

# Week 9 — Performance Pass I: CPU, GC, Draw Calls, Memory

## Week goals
- reduce avoidable runtime overhead
- improve stability during longer sessions

## Deliverables
- first performance audit
- reduced garbage generation
- improved asset/lifetime management
- draw call and memory reductions where possible

## Exit criteria
- major frame spikes are understood and at least partially addressed
- memory behavior is stable over prolonged usage

### Day 41 — Profiling pass
**Objectives**
- identify where time is really going

**Tasks**
- capture frame traces
- identify main-thread hotspots
- identify expensive Babylon-side operations
- identify hot allocations and GC churn

**Artifacts**
- profiling report with ranked issues

**Checks**
- optimization work is now evidence-driven

### Day 42 — Allocation and GC reduction
**Objectives**
- reduce browser runtime instability from per-frame garbage

**Tasks**
- remove unnecessary object creation in frame loop
- reuse vectors/temporary structures where safe
- cache expensive repeated lookup paths
- profile improvement after changes

**Artifacts**
- reduced-allocation runtime pass

**Checks**
- frame spikes from GC are lower or less frequent

### Day 43 — Draw call and scene cost review
**Objectives**
- reduce rendering overhead from content and scene setup

**Tasks**
- inspect draw call counts
- add instancing where appropriate
- combine static content where appropriate
- simplify materials where over-fragmented

**Artifacts**
- draw call optimization report

**Checks**
- scene render cost trends down measurably

### Day 44 — Texture and memory audit
**Objectives**
- stop silent memory bloat from growing with content

**Tasks**
- audit texture sizes and formats
- verify mip use and loading policy
- remove wasteful duplicates
- add memory-focused content warnings where possible

**Artifacts**
- memory usage report

**Checks**
- texture and asset memory are within budget targets for current scenes

### Day 45 — Streaming and activation improvements
**Objectives**
- reduce cost of content not needed right now

**Tasks**
- defer nonessential assets further
- add object activation/deactivation policy
- avoid loading hidden or distant content too early
- improve load progress instrumentation

**Artifacts**
- streaming optimization notes

**Checks**
- startup path and in-scene transitions improve measurably

### Week 9 review
**What must be true**
- engine performance now reflects active optimization, not just feature growth

---

# Week 10 — Gameplay Integration and Tooling

## Week goals
- make rendering systems usable by actual game content
- provide authoring helpers and safe workflows

## Deliverables
- gameplay-visible hybrid scene
- authoring/debug tools
- SDF placement/tuning helpers

## Exit criteria
- designers or gameplay developers can use the rendering features without editing core renderer code

### Day 46 — Gameplay integration pass
**Objectives**
- prove renderer supports actual game objects and flow

**Tasks**
- connect gameplay object lifecycle to scene system
- ensure hybrid-rendered objects can be spawned/despawned
- validate state updates under gameplay timing

**Artifacts**
- gameplay integration test scene

**Checks**
- gameplay logic and rendering are not tightly entangled

### Day 47 — SDF authoring helpers
**Objectives**
- make SDF content practical to place and tune

**Tasks**
- add helper wrappers for SDF object definitions
- expose primitive parameters in a developer-friendly form
- add debug gizmos or metadata where practical

**Artifacts**
- SDF helper module(s)
- authoring convention docs

**Checks**
- SDF content authoring no longer requires deep shader knowledge for simple cases

### Day 48 — Debug controls and feature toggles
**Objectives**
- improve iteration and profiling speed

**Tasks**
- add toggles for:
  - backend preference
  - quality tier
  - SDF enable/disable
  - AO
  - soft shadows
  - reflection/refraction-lite
  - internal resolution scale
- support hot reload or live tweaking where possible

**Artifacts**
- advanced debug panel

**Checks**
- developers can compare render cost/features quickly in one build

### Day 49 — Content rules and technical art documentation
**Objectives**
- prevent future misuse of hybrid features

**Tasks**
- document when to use mesh vs SDF
- document feature costs
- document content budgets for artists/designers
- define “red flag” patterns to avoid

**Artifacts**
- technical art usage guide

**Checks**
- team has written rules for sustainable content creation

### Day 50 — Vertical slice scene assembly pass
**Objectives**
- assemble the first slice of real content with current systems

**Tasks**
- build a representative gameplay scene
- place hybrid hero objects and standard content together
- validate interaction, camera, pacing, and lighting
- collect issues for stabilization weeks

**Artifacts**
- first vertical slice candidate scene

**Checks**
- the project has transitioned from engine work to product-like content

### Week 10 review
**What must be true**
- the engine is now usable for real gameplay production and internal collaboration

---

# Week 11 — Performance Pass II: Mobile and Deployment Realism

## Week goals
- validate the browser strategy on constrained targets
- prepare deployment constraints early

## Deliverables
- mobile quality tier
- deployment checklist
- device performance matrix

## Exit criteria
- at least one realistic lower-end browser/device class can run the project acceptably with reduced settings

### Day 51 — Mobile profiling
**Objectives**
- stop optimizing only for dev desktops

**Tasks**
- test on representative lower-performance browser/device targets
- capture frame time, startup time, memory, and thermal/perceived stability notes
- identify mobile-specific bottlenecks

**Artifacts**
- mobile profiling report

**Checks**
- mobile bottlenecks are known and ranked

### Day 52 — Mobile preset implementation
**Objectives**
- create practical low-cost mode

**Tasks**
- reduce internal resolution further on mobile tier
- reduce SDF step counts
- reduce shadow and AO quality
- disable expensive reflection/refraction-lite features where needed
- lower texture ceilings if required

**Artifacts**
- mobile preset implementation

**Checks**
- mobile preset meaningfully lowers cost

### Day 53 — Download and startup optimization
**Objectives**
- reduce real web friction before deployment

**Tasks**
- verify gzip/Brotli strategy
- confirm compressed assets are used
- improve startup order and first meaningful render path
- audit lazy loading of noncritical assets

**Artifacts**
- startup optimization notes

**Checks**
- startup/download behavior improves measurably

### Day 54 — Deployment constraints and browser policy review
**Objectives**
- prepare for actual hosting constraints

**Tasks**
- verify HTTPS/secure-context requirements
- document WebGPU availability expectations
- validate headers/caching strategy
- define hosting assumptions for release builds

**Artifacts**
- deployment checklist
- hosting requirements document

**Checks**
- no hidden hosting blocker remains undiscovered

### Day 55 — Long-session and tab behavior testing
**Objectives**
- validate browser-specific runtime realities

**Tasks**
- test prolonged play session behavior
- test tab switching/resume
- test memory after repeated scene transitions
- test reload and cache behavior

**Artifacts**
- long-session QA notes

**Checks**
- no critical long-session leak or resume issue remains untreated

### Week 11 review
**What must be true**
- the project is no longer desktop-only in assumptions
- deployment realities are accounted for

---

# Week 12 — Stabilization, Vertical Slice Hardening, Release Candidate

## Week goals
- freeze features
- stabilize behavior
- polish the slice
- capture known limitations and next steps

## Deliverables
- release candidate build
- known-issues list
- architecture and feature documentation
- phase 2 backlog

## Exit criteria
- vertical slice is stable enough for internal review/demo
- key limitations are documented, not accidental

### Day 56 — Bug triage and freeze
**Objectives**
- move from feature growth to stabilization discipline

**Tasks**
- freeze major new features
- triage all known issues
- rank bugs by severity:
  - blocker
  - critical
  - important
  - polish
- assign fixes to the remaining week

**Artifacts**
- bug triage board
- stabilization plan

**Checks**
- no new major feature work enters scope without strong justification

### Day 57 — Rendering bug fixes
**Objectives**
- resolve correctness and visual consistency issues

**Tasks**
- fix composition bugs
- fix backend regressions
- fix shader instability and visible artifacts
- validate quality-tier behavior

**Artifacts**
- rendering stabilization changes

**Checks**
- core scenes render consistently across target browsers/backends

### Day 58 — Gameplay and UX polish
**Objectives**
- make the slice presentable and understandable

**Tasks**
- polish camera behavior
- improve loading flow
- improve error/fallback messaging
- improve vertical slice presentation quality

**Artifacts**
- UX polish pass

**Checks**
- slice feels intentional rather than like a tools demo

### Day 59 — Documentation and handoff materials
**Objectives**
- make the project maintainable beyond the current sprint

**Tasks**
- finalize architecture notes
- finalize backend feature matrix
- finalize performance budgets
- finalize content authoring guide
- write “what’s next” backlog

**Artifacts**
- `README` updates
- architecture docs
- future roadmap notes

**Checks**
- new team members or future-you can continue development with minimal rediscovery

### Day 60 — Release candidate build and retrospective
**Objectives**
- formally close the 12-week cycle

**Tasks**
- produce candidate build
- test startup and main slice flow one final time
- record achieved milestones vs planned goals
- define phase 2 objectives

**Artifacts**
- release candidate build
- retrospective summary
- phase 2 roadmap seed

**Checks**
- project is demo-ready and next steps are explicit

### Week 12 review
**What must be true**
- the project is now a stable vertical slice with a maintainable technical direction

---

# 7. Backlog Categories for Phase 2

After the initial 12 weeks, likely next areas are:

## Rendering
- compute-assisted culling
- better SDF authoring workflows
- improved reflections/refraction
- volumetric effects
- more advanced hybrid lighting

## Engine/runtime
- worker offloading
- better scene streaming
- save/load or persistence systems
- content validation tools

## Content
- more hero SDF props
- stylized or physically inspired materials
- richer showcase scenes

---

# 8. Risks and Mitigations

## Risk: WebGPU-only assumptions leak into the engine
**Mitigation**
- centralize feature matrix
- keep fallback path tested weekly

## Risk: SDF usage grows too broad
**Mitigation**
- document mesh-vs-SDF rules
- enforce budgets

## Risk: mobile performance collapses late
**Mitigation**
- start device profiling by Week 4 and again in Week 11

## Risk: shader complexity grows faster than tooling
**Mitigation**
- add debug modes early
- keep material/effect policies explicit

## Risk: asset pipeline remains informal too long
**Mitigation**
- lock glTF + compression conventions by Week 3

---

# 9. Definition of Success

This roadmap is successful if, by the end of Week 12, the project has:

- a browser-capable runtime with `WebGPU` primary and `WebGL2` fallback
- a stable Babylon.js engine shell in TypeScript
- a compressed, streamable 3D content path
- a hybrid rendering pipeline with selective SDF usage
- one or more ray-tracing-inspired effects that clearly improve the visuals
- documented scalability, budgets, and deployment constraints
- a stable vertical slice ready for internal review or public technical preview

---

# 10. Recommended Immediate Next Step

After this roadmap, the most useful implementation document would be one of:

1. a **folder/module architecture spec**, or
2. a **Week 1 scaffold with exact starter files and interfaces**, or
3. a **vertical slice feature list mapped to the 12-week roadmap**

---

Prepared for: **Babylon.js + TypeScript + WebGPU/WebGL2 hybrid browser engine path**

