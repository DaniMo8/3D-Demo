# Known Issues

Date: March 8, 2026

This file captures the intentional known limitations for the Week 12 release candidate.

## Rendering

- The WebGPU hybrid portal path now ships as a supported lower-budget profile and still runs with lower SDF budgets than the higher-budget WebGL2 hybrid fallback.
- Fail-open behavior is in place for SDF initialization, but visual parity between WebGPU and WebGL2 is not yet guaranteed.
- Reflection/refraction-lite remains selective and scene-tuned rather than a generalized material system.

## Content and asset ownership

- Manifest-backed texture ownership is strong, but broader authored material ownership is still incomplete.
- Some scene-owned render resources are still inferred heuristically during audit, although runtime-created reflection, SDF depth, core scene materials, glow-layer resources, and SDF post-process resources now have explicit ownership registration paths.
- The current gameplay slice is a curated temple showcase, not yet a streamed or large-world content pipeline.

## Profiling and benchmarks

- Benchmark coverage is now summarized as a repeatable scene/backend/quality matrix in the profiling HUD, but capture still relies on manual browser sessions.
- Stored profiling bundles are browser-local and rely on import/export for cross-session or cross-machine comparisons.
- Runtime report history is intentionally compact and optimized for local iteration, not long-term lab-scale storage.

## UX and product scope

- The slice is demo-ready for internal review, but still closer to a polished engine vertical slice than a content-complete game.
- Presentation mode now hides the debug HUD, but there is still no separate end-user shell UI beyond the runtime itself.
- The new world-flip flow is scene-driven and presentation-focused; it is not yet a generalized portal/teleport system that multiple gameplay scenes can share.
- Mouse look now uses click-to-capture pointer lock, which is more game-like, but it still depends on normal browser pointer-lock permissions and browser focus rules.