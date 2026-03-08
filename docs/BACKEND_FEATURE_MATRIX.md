# Backend Feature Matrix

Date: March 8, 2026

## Purpose

Week 8 formalizes backend behavior so WebGPU and WebGL2 are treated as intentional product tiers rather than incidental startup results.

## Current matrix

| Backend | Profile | Render scale | Adaptive floor | SDF portal | Trace budget | Shadow budget | AO samples | Reflection-lite | Refraction-lite | Compute-assisted systems |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| WebGPU | mesh-first + hybrid | 1.06x | 0.68 | yes | 56 | 12 | 2 | yes | yes | yes |
| WebGL2 | hybrid fallback | 0.92x | 0.58 | yes | 84 | 24 | 5 | yes | yes | no |

## Policy notes

- WebGPU remains the primary browser backend for the baseline mesh runtime.
- WebGPU now also receives a higher mesh-first render-scale target.
- WebGPU now exposes a supported lower-budget SDF portal path with fail-open fallback back to mesh-only rendering if shader or depth support is unavailable.
- WebGL2 is the current hybrid fallback profile, so SDF budgets are explicit and intentionally capped.
- WebGL2 now also uses an explicit reduced render-scale profile instead of assuming parity with WebGPU.
- Effect support is now centralized in [src/render/capabilities.ts](../src/render/capabilities.ts).
- As of the current Week 11 profiling pass, runtime comparison tooling now assumes these backend profiles are stable identifiers for saved benchmark/report history.

## Why this matters

This avoids scattered backend checks and makes three things explicit:

1. what each backend is allowed to do
2. how fallback quality is intentionally reduced
3. where future WebGPU specialization work should attach

## Current follow-up focus

1. continue validating the WebGPU hybrid path across browsers while keeping the named profile stable for comparisons
2. keep backend comparison histories readable now that named run bundles can be stored side by side
3. preserve clear startup UX around profile/fallback messaging as profiling workflows expand

