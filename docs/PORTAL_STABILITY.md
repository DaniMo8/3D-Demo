# Portal stability review

## Recurring issues

### 1. Portal disappears or breaks after page reload
- Symptom: the hybrid portal or overlay sometimes vanishes after a browser refresh even though a normal QA pass succeeds.
- Root cause: the SDF post-process had a hard 2-second initialization timeout. On slower reloads or shader recompiles, the preview could be forced into permanent fail-open mode before the shader finished compiling.
- Fix: `src/sdf/SdfPreviewRenderer.ts`
  - removed the hard failure-on-timeout behavior
  - kept failure only for real shader compilation errors
  - changed long initialization into a warning-only path

### 2. Gate projection keeps regressing when portal tuning changes
- Symptom: the gate mask can look wrong, drift, or behave like a screen-space effect instead of a static world-space gate.
- Root cause: the compositor was repeatedly being tuned with a single circular screen-space radius, which is fragile for a projected portal surface.
- Fixes used:
  - `src/scenes/GameplayScene.ts`
    - compute portal bounds from projected gate center plus independent horizontal/vertical radii
  - `src/sdf/SdfScene.ts`
    - added `radiusX` and `radiusY` to `SdfPortalBounds`
  - `src/sdf/SdfPreviewRenderer.ts`
    - upload the projected ellipse radii to the shader
  - `src/sdf/sdfPreviewShader.ts`
    - use an ellipse-based portal mask instead of a single-radius circle

### 3. Overlay regressions when switching between worlds
- Symptom: the centered overlay has repeatedly shown the wrong world or looked unstable after follow-up tweaks.
- Root cause: overlay behavior was being mixed with experimental zoom and sampling logic, which made it easy to break the intended world swap.
- Stable rule:
  - material world: overlay shows spirit world
  - spirit world: overlay shows mesh world
- Fixes used:
  - `src/sdf/sdfPreviewShader.ts`
    - spirit-world fullscreen mode samples the mesh scene texture directly for the overlay window
    - material-world mode keeps the overlay ray consistent with the main portal logic

### 4. Gate face style regresses during visual tuning
- Symptom: the gate becomes spherical-looking, overly noisy, or visually inconsistent after small art changes.
- Root cause: the gate face texture was being over-tuned with gradients and accent lines that changed the read of the flat disc.
- Stable rule:
  - keep the gate face as a flat disc
  - keep texture treatment minimal and concentric
  - avoid perspective-faking details that imply a sphere
- Fixes used:
  - `src/scenes/GameplayScene.ts`
    - keep the mesh gate as a flat `CreateDisc(...)`
    - keep the spirit-world gate as a thin SDF cylinder along the `z` axis
    - simplify the generated gate texture when regressions appear

## Files reviewed
- `src/scenes/GameplayScene.ts`
- `src/sdf/SdfScene.ts`
- `src/sdf/sdfAuthoring.ts`
- `src/sdf/SdfPreviewRenderer.ts`
- `src/sdf/sdfPreviewShader.ts`

## Stability rules going forward
1. Do not reintroduce hard initialization timeouts for the SDF preview.
2. Do not switch portal masking back to a single-radius screen-space circle.
3. Do not add overlay zoom/special sampling unless the world-swap rule is preserved and verified.
4. Treat gate texture changes as cosmetic only; do not change gate geometry behavior during style edits.
5. After any portal or overlay change, always run full QA and verify:
   - material-world gate visible
   - spirit-world gate visible
   - `Q` overlay works in both worlds
   - page reload does not disable the portal compositor