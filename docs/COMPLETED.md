# Completed

This file replaces the old week-by-week status reports with one rolling summary of what is already delivered.

## Research and prototype direction

- completed deep research on signed distance fields, ray tracing tradeoffs, and browser delivery constraints
- built the original browser demo and used it to choose the production direction
- selected Babylon.js + TypeScript with WebGPU preference and WebGL2 fallback as the implementation stack
- defined the 12-week implementation roadmap that now guides the runtime

## Weeks 1-4 foundation

- created the Vite + TypeScript + Babylon.js runtime shell
- added backend detection, startup diagnostics, and the renderer facade
- added the scene manager, base scene abstraction, test scene, frame clock, and frame pipeline
- added the input manager and FPS-style camera controller
- built the phased asset pipeline, loading overlay, debug HUD, and initial QA automation
- introduced the first SDF preview portal and structured shader plumbing

## Weeks 5-6 SDF and hybrid composition

- moved from hard-coded SDF shader content to structured scene-driven SDF data
- added sphere, box, torus, and plane primitives plus debug views
- encoded SDF materials and bounded portal controls through runtime scene data
- merged the SDF portal into the main runtime scene instead of a separate demo-only path
- added depth-aware mesh/SDF ordering on the supported hybrid path
- froze the startup policy so medium and high quality default to the WebGL2 hybrid profile unless explicitly overridden

## Weeks 7-8 effects and backend specialization

- added selective SDF soft shadows, ambient occlusion, reflection-lite, and refraction-lite behavior
- added material-level effect eligibility and clearer debug/readability controls in the HUD
- centralized backend capability policy through an explicit feature matrix
- specialized startup and fallback behavior by backend profile instead of scattered checks
- hardened fallback diagnostics and kept startup behavior predictable across quality tiers
- surfaced backend profile and fallback intent directly in the HUD

## Week 9 profiling and optimization

- added the runtime profiler with draw-call, frame-time, render-time, texture-memory, and heap visibility
- added repeatable benchmark mode with scripted camera motion and summarized benchmark reports
- added content-budget warnings tied to quality-tier budget classes
- added per-texture audits for largest offenders and duplicate source usage
- tied texture audit warnings back to asset ids, phases, and ownership labels from the manifest
- reduced runtime churn by throttling HUD and loading overlay updates
- reused fixed-size SDF encoding buffers instead of reallocating every frame
- froze static scene content where possible and reduced reflection-probe pressure by quality tier

## Week 10 gameplay slice and scene authoring

- added managed startup scene selection so the runtime can boot directly into `gameplay` or `test`
- introduced a dedicated gameplay slice scene and then reshaped it into a stable museum gallery instead of a pop-in wave room
- authored richer gallery architecture with mosaic floor treatment, darker stone surfaces, framed wall panels, lamp fixtures, and spotlighted sculptures
- tuned the museum lighting/material stack to remove the over-bright washed-out look and preserve contrast in the gallery
- optimized the hybrid SDF portal path by lowering trace, shadow, and AO budgets where needed for better framerate
- added SDF authoring helpers for primitive creation, lightweight animation, and quality-scaled portal/effect defaults
- separated Week 10 museum content into a small authored gameplay object model so scene content/state is cleaner and easier to extend
- added live HUD scene switching between the `gameplay` and `test` scenes without requiring query-param reloads
- documented the SDF helper workflow in [SDF_AUTHORING.md](SDF_AUTHORING.md) and linked it from the core engine docs
- extended behavior coverage for Week 10 scene selection and gameplay object-model invariants

## Week 11 profiling UI complete

- surfaced the stored runtime report bundle in the visible HUD instead of leaving bundle inspection entirely to browser globals
- added baseline selection, visible comparison summaries, and one-click run/bundle download plus bundle-clear controls
- made stored runtime report keys and baseline labels scene-aware so gameplay and test families can coexist without overwriting each other in the profiling bundle
- exposed stored-report helpers so profiling UI code can read the persisted bundle directly
- extended behavior coverage for the new profiling bundle summary and baseline-option formatting helpers
- added comparison filtering for backend-only, quality-only, regression-only, and improvement-only HUD views
- improved comparison summaries with real percent deltas and coarse improved/regressed status labels for faster scanning
- added compact comparison badges and capped, severity-sorted HUD rows so larger profiling bundles remain readable without flooding the panel
- made profiling thresholds explicit in the comparison logic and upgraded the HUD rows to use structured status/severity styling instead of plain text-only summaries
- added optional bundle import support in the visible profiling UI so saved JSON snapshots can be reloaded and merged back into local comparison history
- added richer diff summaries to exported report bundles, including aggregate counts and top regression/improvement highlights for faster offline triage
- extracted HUD-model and profiling-panel orchestration helpers out of `App` so the Week 11 cleanup of runtime orchestration has started in code, not only in planning
- extracted scene activation, preload, and loading-overlay orchestration into a dedicated runtime lifecycle helper so `App` now owns less scene-management state directly
- extracted frame-loop/update orchestration into a dedicated runtime helper so benchmark sampling, HUD refresh, and report publication no longer live directly inside `App`
- extracted renderer/input/assets/scene bootstrap wiring into a dedicated startup helper so `App.init()` now focuses on orchestration instead of service construction
- documented the end-user workflow for side-by-side backend comparisons from fresh browser sessions
- preserved multiple profiling histories side by side for the same backend/quality/preset family by separating stable variant keys from per-run storage keys
- added lightweight named run history in the HUD so repeatable profiling passes can be labeled and kept locally without replacing the active slot
- started the next Week 11 scaling pass by surfacing larger history counts in bundle summaries instead of assuming only a few stored runs
- added targeted history pruning from the HUD so one named run can be removed without clearing the entire profiling bundle
- grouped larger baseline lists by named run history and added a bulk keep-selected cleanup control so big local profiling bundles stay manageable
- added rule-based history trimming so the HUD can keep only the latest $N$ run histories per scene/mode family when larger bundles accumulate
- added one-click retention presets so the common keep-latest-1/3/5 cleanup paths do not require prompt input
- added grouped history summaries to the HUD so larger bundles expose family counts and the top retained histories without leaving the visible profiling surface

## Additional authored-content expansion

- expanded the museum gameplay object model with extra foreground exhibits, side-wall panels, extra lamps, and denser portal seeds for more realistic audit and profiling loads
- upgraded panel authoring to support per-panel sizing and rotation so the gallery can extend onto the side walls without scene-specific hard-coding

## Post-Week-11 follow-up

- enabled an experimental lower-budget WebGPU SDF portal profile with fail-open HUD reporting instead of hard-disabling the hybrid path there
- expanded texture-audit ownership attribution so scene-owned reflection probes, glow resources, depth maps, and SDF post-process targets show up with clearer ownership labels

## Week 12 release-candidate closeout

- upgraded the benchmark HUD row from simple progress/completion text to budget-aware release-check summaries tied to the active desktop or constrained frame-time target
- polished the visible runtime shell for release-candidate review by relabeling the HUD to Week 12 release-candidate status
- finalized handoff materials with explicit known-issues and phase-2 backlog docs instead of leaving those as implicit context
- closed the 12-week roadmap with a stable, documented vertical slice and explicit phase-2 seed work

## Early production-readiness follow-up

- added an explicit runtime texture ownership registration path so scene-created resources can be audited without depending only on name-based heuristics
- registered the validation-scene reflection probe and SDF preview depth texture through that ownership path as the first production-readiness hardening pass
- added an explicit runtime material ownership registration path and surfaced HUD-level material ownership coverage so broader scene/material resources can now be tracked beyond textures alone
- registered core gameplay and validation-scene materials through that ownership path as the next production-readiness hardening pass
- added an explicit logical runtime-resource ownership registry and surfaced HUD-level resource coverage for glow-layer, reflection-probe, and SDF post-process systems

## Release-checklist closeout

- removed the remaining experimental qualifier from the supported WebGPU hybrid profile and aligned the scene/HUD summaries with that policy
- added duplicate-texture remediation hints so the HUD now points content teams toward reuse or downscale actions instead of only naming offenders
- expanded profiling summaries with repeatable benchmark-matrix coverage across scene, backend, and quality targets
- added presentation mode so non-technical reviews can run without the visible debug HUD
- closed the release-candidate TODO checklist and moved further follow-up back into the backlog/known-issues docs

## Temple Rift showcase refresh

- replaced the old gameplay presentation with the Temple Rift showcase: a stepped desert shrine with a summit Stargate-style gate
- rebuilt the gameplay authored model around terraces, stairs, columns, braziers, banners, crystals, and a dedicated gate layout
- extended the SDF authoring/runtime path with capsule primitives and richer material encoding for the mirrored spirit-world content
- converted the gate from a detachable overlay concept into an always-on summit transport that flips between material-world mesh view and spirit-world SDF view
- aligned the SDF compositor to the physical gate in mesh view and added a fullscreen spirit-world mode with a secondary mesh-view window
- improved the summit climb with smoother terrace spacing, additional authored steps, and a walkable helper ramp
- upgraded mouse look from hold-right-mouse behavior to click-to-capture pointer lock
- retuned first-person movement toward a more responsive Quake-like feel with acceleration, friction, and improved air-control behavior
- updated tests and validation to match the new six-terrace, five-step temple layout
- added a centered `Q`-toggled world overlay, `F3`-hidden dev panel startup behavior, and a top-left controls legend
- reshaped the showcase into a cleaner square-pyramid temple with four-side climb support, a larger summit platform, a spherical skydome, and stricter summit column spacing

## Documentation and maintenance

- consolidated engine guidance into [ENGINE_GUIDE.md](ENGINE_GUIDE.md)
- kept long-lived planning docs for the roadmap, asset pipeline, backend matrix, and performance budgets
- reduced docs sprawl by replacing many transient reports with this single completed summary plus [TODO.md](TODO.md)
- removed unused generated markdown and an unused legacy startup-scene helper from the runtime

## Runtime exports now available

- `window.__GPT_GAME_REPORT__` for the latest single snapshot
- `window.__GPT_GAME_REPORTS__` for the stored run-entry list
- `window.__GPT_GAME_DOWNLOAD_REPORT__()` to download the latest single snapshot
- `window.__GPT_GAME_REPORT_BUNDLE__` for the latest multi-run bundle
- `window.__GPT_GAME_DOWNLOAD_REPORT_BUNDLE__()` to download the current bundle
- `window.__GPT_GAME_CLEAR_REPORT_BUNDLE__()` to clear stored bundle history for fresh regression passes
- `window.__GPT_GAME_IMPORT_REPORT_BUNDLE__(json)` to merge saved bundle JSON back into local history
- `window.__GPT_GAME_REMOVE_REPORT_HISTORY__(runId)` to remove one named run history without wiping the full bundle
- `window.__GPT_GAME_RETAIN_REPORT_HISTORIES__(runIds)` to bulk-prune all histories except the specified run families
- `window.__GPT_GAME_TRIM_REPORT_HISTORIES__(countPerFamily)` to keep only the latest histories per scene/mode family

## Validation status

- lint, tests, and production build are passing after Week 10 completion
- the latest full QA pass completed with 58 passing tests and a successful production build
- behavior coverage now includes backend policy, adaptive resolution, SDF encoding, benchmark summaries, content audit, texture audit, runtime reporting, startup scene selection, and gameplay object-model checks
