# Asset Pipeline Decisions

This document closes the Week 3 asset-pipeline design work for the current framework stage.

## Runtime format decisions

### Models
- Primary runtime format: `.gltf` / `.glb`
- Preferred geometry compression for shipped content: `Meshopt`
- Optional fallback for third-party assets: `Draco`

### Textures
- Preferred runtime texture format for shipped content: `KTX2` with Basis Universal payloads
- Current scaffold fallback for prototype assets: PNG or data URLs

### Environments
- Runtime-facing environment assets should live under `/assets/environments/...`
- HDR input sources should be preprocessed into web-friendly runtime assets before shipping

## Why these choices

### Meshopt preferred
- excellent compression + decode tradeoff for web delivery
- strong glTF ecosystem support
- practical for streamed scenes and props

### Draco optional
- useful when receiving existing Draco-compressed assets
- acceptable as compatibility support, but not preferred as the primary new pipeline choice

### KTX2/Basis preferred
- reduces texture bandwidth and memory pressure
- better aligned with quality tiers and mobile targets
- allows future runtime policy by device tier

## Current framework status
- phased loading exists
- non-fatal asset failures exist
- loading/progress overlay exists
- manifest validation exists
- retry policy exists in the runtime asset system

## Import/export checklist

### Model checklist
- export glTF 2.0 or GLB
- avoid embedded heavyweight textures for shipped assets
- freeze transforms when possible
- author naming consistently for scene nodes and materials
- target Meshopt-compressed output for runtime delivery
- verify Babylon load path after compression

### Texture checklist
- define per-tier max resolution before export
- prefer KTX2/Basis for shipped textures
- ensure albedo/base-color inputs are authored as sRGB
- ensure normal/roughness/metalness inputs are authored as linear data
- keep fallback PNGs only for prototype/debug content

### Scene assembly checklist
- tag boot-critical assets separately from deferred content
- keep runtime URLs rooted under `/assets/...`
- measure startup-visible asset count and size
- keep first-contentful render independent from full scene completion

## Remaining external-content task
A true compressed-content proof still requires a real Meshopt- or Draco-compressed sample asset and a KTX2 texture artifact from the external content toolchain. The framework side is now prepared for that validation pass.

