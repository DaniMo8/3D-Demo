# Phase 2 Backlog

Date: March 8, 2026

This file captures the next logical work after the Week 12 release candidate.

## Rendering

- validate the supported WebGPU hybrid mesh/SDF profile across more browsers and scenes
- improve hybrid portal occlusion quality and backend parity
- deepen material response for reflection/refraction-lite without breaking performance budgets
- explore compute-assisted culling or scene specialization once the baseline remains stable

## Content pipeline

- extend ownership/audit coverage to more authored materials and future resource classes
- improve duplicate-texture remediation and content-budget guidance
- move from prototype procedural textures toward more representative authored asset coverage

## Tooling and profiling

- automate capture around the repeatable scene/backend/quality benchmark matrix now summarized in the HUD
- keep refining stored-history comparison workflows only where they materially improve triage speed
- add stronger handoff/export conventions if benchmark capture begins spanning multiple machines or browsers

## Gameplay and presentation

- extend the temple showcase with clearer traversal, combat, or puzzle interaction goals only after rendering and profiling stability remains intact
- generalize the current summit gate flip into a reusable portal/transport system that can support more than one authored destination
- keep refining first-person movement feel with stronger air-strafe, collision, and landing-feedback tuning
- turn presentation mode into a fuller non-technical review shell when the slice needs a cleaner audience-facing wrapper