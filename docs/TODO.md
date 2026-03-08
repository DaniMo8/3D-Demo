# TODO

Week 12 is complete. The release-candidate TODO checklist is now closed.

## Production-readiness checklist

- [x] WebGPU hybrid path is validated enough to remove the current experimental qualifier
- [x] Runtime-created resource ownership is registered explicitly enough that audits do not rely mainly on heuristics
- [x] Duplicate-texture remediation is actionable enough for real content teams
- [x] Benchmark acceptance covers a repeatable scene/backend/quality matrix instead of single-session HUD review alone
- [x] Debug-visible review workflows have a cleaner presentation path for non-technical demos

This closing pass completed:

- explicit runtime texture ownership registration for scene-created reflection and SDF depth resources
- explicit material ownership registration and HUD-level ownership coverage reporting for the gameplay and validation scenes
- explicit logical runtime resource ownership for glow-layer, reflection-probe, and SDF post-process systems
- duplicate-texture HUD guidance with concrete reuse/downscale remediation hints
- repeatable benchmark-matrix coverage summaries across scene/backend/quality targets
- presentation mode for non-technical reviews via query param

Next work now lives in [PHASE2_BACKLOG.md](PHASE2_BACKLOG.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
