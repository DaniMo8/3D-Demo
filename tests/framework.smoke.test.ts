import { describe, expect, it } from "vitest";
import { DEFAULT_ASSET_MANIFEST } from "../src/assets/AssetManifest";
import { validateAssetManifest } from "../src/assets/validateAssetManifest";
import { bootstrap } from "../src/app/bootstrap";
import { QUALITY_PRESETS } from "../src/config/quality";

/** Lightweight smoke tests that protect the scaffold's core invariants. */
describe("framework smoke", () => {
  it("exposes a bootstrap entrypoint", () => {
    expect(typeof bootstrap).toBe("function");
  });

  it("has a valid default asset manifest", () => {
    const errors = validateAssetManifest(DEFAULT_ASSET_MANIFEST);
    expect(errors).toEqual([]);
  });

  it("keeps quality presets ordered from low to high", () => {
    expect(QUALITY_PRESETS.low.resolutionScale).toBeLessThan(QUALITY_PRESETS.medium.resolutionScale);
    expect(QUALITY_PRESETS.medium.resolutionScale).toBeLessThanOrEqual(QUALITY_PRESETS.high.resolutionScale);
    expect(QUALITY_PRESETS.low.sdfEnabled).toBe(false);
  });

  it("includes visible prototype texture assets", () => {
    expect(DEFAULT_ASSET_MANIFEST).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "boot-grid", url: "procedural:boot-grid", owner: "ground material" }),
        expect.objectContaining({ id: "deferred-orb", url: "procedural:deferred-orb", owner: "accent sphere material" }),
        expect.objectContaining({ id: "temple-stone", url: "procedural:temple-stone", owner: "temple stone material" }),
        expect.objectContaining({ id: "sun-glyph", url: "procedural:sun-glyph", owner: "temple glyph material" }),
        expect.objectContaining({ id: "spirit-runes", url: "procedural:spirit-runes", owner: "spirit rune material" })
      ])
    );
  });
});
