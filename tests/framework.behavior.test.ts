import { describe, expect, it } from "vitest";
import { DynamicResolutionController } from "../src/render/DynamicResolutionController";
import { FrameClock } from "../src/core/FrameClock";
import { FramePipeline } from "../src/core/FramePipeline";
import { AssetManager } from "../src/assets/AssetManager";
import { createBackendFeatureMatrix } from "../src/render/capabilities";
import { createBackendStartupDiagnostics } from "../src/render/backend";
import { getAutoPreferredBackendForQualityTier, parseBenchmarkPreset, parsePresentationMode, parseSceneSelection } from "../src/config/gameConfig";
import { validateAssetManifest } from "../src/assets/validateAssetManifest";
import {
  createBenchmarkAcceptanceSummary,
  formatBenchmarkAcceptanceSummary,
  formatBenchmarkProgress,
  getBenchmarkAcceptanceBudgetForQuality,
  summarizeBenchmarkSamples
} from "../src/debug/benchmarkRunner";
import { createContentAuditSnapshot, formatContentAuditSummary, getContentBudgetForQuality } from "../src/debug/contentAudit";
import {
  createRuntimeReportComparisonDisplay,
  createRuntimeReportBenchmarkMatrixSummary,
  createRuntimeReportHistorySummary,
  createRuntimeReportComparisonDisplayItem,
  createRuntimeReportBundle,
  filterRuntimeReportComparisons,
  formatRuntimeReportBundleSummary,
  formatRuntimeReportComparisonSummary,
  getRuntimeReportKey,
  getRuntimeReportBaselineOptions,
  getRuntimeReportHistoryGroups,
  getStoredRuntimeReportBundle,
  importRuntimeReportFile,
  removeRuntimeReportHistory,
  retainRuntimeReportHistories,
  trimRuntimeReportHistories,
  RUNTIME_REPORT_THRESHOLDS,
  publishRuntimeReport,
  upsertRuntimeReportEntry
} from "../src/debug/runtimeReport";
import {
  animateSdfPrimitive,
  createQualityScaledPortalBounds,
  createQualityScaledSdfEffects,
  createSdfCapsule,
  createSdfCylinder,
  createSdfSphere
} from "../src/sdf/sdfAuthoring";
import { createGameplayTempleModel, formatGameplayTempleModelSummary } from "../src/scenes/gameplayModel";
import {
  auditMaterialEntries,
  collectMaterialAuditEntries,
  formatMaterialAuditSummary
} from "../src/debug/materialAudit";
import {
  auditResourceEntries,
  collectResourceAuditEntries,
  formatResourceAuditSummary
} from "../src/debug/resourceAudit";
import {
  auditTextureEntries,
  collectTextureAuditEntries,
  estimateTextureMemoryFromTexture,
  formatTextureAuditSummary
} from "../src/debug/textureAudit";
import {
  encodeSdfMaterials,
  encodeSdfMaterialsToBuffers,
  encodeSdfScene,
  encodeSdfSceneToBuffers
} from "../src/sdf/SdfTypes";
import { estimateTextureMemoryBytes, formatRuntimeProfilerSnapshot } from "../src/debug/runtimeProfiler";
import type { AssetDefinition } from "../src/assets/AssetTypes";

function createTestRuntimeReport(overrides: Partial<Parameters<typeof upsertRuntimeReportEntry>[1]> = {}) {
  return {
    generatedAt: "2026-03-07T00:00:00.000Z",
    runId: "run-a",
    runLabel: "baseline run",
    backend: "webgl2",
    requestedBackend: "webgl2",
    backendProfile: "hybrid fallback",
    quality: "high",
    renderScale: 1,
    scene: "test-scene",
    profiler: {
      drawCalls: 10,
      frameTimeMs: 16,
      renderTimeMs: 4,
      activeMeshesTimeMs: 1,
      cameraRenderTimeMs: 2,
      textureCount: 2,
      textureMemoryBytes: 1024,
      jsHeapUsedBytes: 0,
      jsHeapLimitBytes: 0
    },
    metrics: {
      meshes: 4,
      activeMeshes: 4,
      materials: 3,
      textures: 2,
      totalVertices: 200,
      postProcesses: 1
    },
    contentAudit: {
      budget: getContentBudgetForQuality({ tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true }),
      warnings: []
    },
    textureAudit: {
      topOffenders: [],
      duplicates: [],
      warnings: []
    },
    ...overrides
  };
}

/** Behavior-focused tests for pure runtime utilities and invariants. */
describe("framework behavior", () => {
  it("clamps large frame deltas in FrameClock", () => {
    const clock = new FrameClock();

    const first = clock.tick(1000);
    const second = clock.tick(1200);

    expect(first.deltaSeconds).toBeLessThanOrEqual(0.1);
    expect(second.deltaSeconds).toBe(0.1);
    expect(second.elapsedSeconds).toBeGreaterThan(first.elapsedSeconds);
  });

  it("executes FramePipeline stages in registration order", () => {
    const pipeline = new FramePipeline();
    const calls: string[] = [];

    pipeline.addStage({
      name: "first",
      execute: () => calls.push("first")
    });
    pipeline.addStage({
      name: "second",
      execute: () => calls.push("second")
    });

    pipeline.execute({ deltaSeconds: 0.016, elapsedSeconds: 1, nowMs: 1000 });

    expect(calls).toEqual(["first", "second"]);
  });

  it("reports manifest validation errors for duplicate ids and invalid URLs", () => {
    const manifest: AssetDefinition[] = [
      { id: "dup", kind: "texture", url: "procedural:boot-grid", phase: "boot" },
      { id: "dup", kind: "binary", url: "relative/file.bin", phase: "deferred" },
      { id: "bad-container", kind: "container", url: "/assets/models/bad.txt", phase: "critical" }
    ];

    const errors = validateAssetManifest(manifest);

    expect(errors).toEqual(
      expect.arrayContaining([
        "Duplicate asset id: dup",
        'Asset "dup" should use /assets/..., data:, or procedural: URLs in the current scaffold.',
        'Container asset "bad-container" should point to a .gltf or .glb file.'
      ])
    );
  });

  it("lowers render scale when sustained frame time is too high", () => {
    const renderer = {
      renderScale: 1,
      setRenderScale(scale: number) {
        this.renderScale = scale;
      }
    };

    const controller = new DynamicResolutionController(renderer as never, 1, 0.7, 1);
    controller.setEnabled(true);

    for (let index = 0; index < 20; index += 1) {
      controller.update(25);
    }

    expect(renderer.renderScale).toBeLessThan(1);
    expect(renderer.renderScale).toBeGreaterThanOrEqual(0.7);
  });

  it("restores the configured base scale when adaptive resolution is disabled", () => {
    const renderer = {
      renderScale: 0.82,
      setRenderScale(scale: number) {
        this.renderScale = scale;
      }
    };

    const controller = new DynamicResolutionController(renderer as never, 0.9, 0.65, 0.9);
    controller.setEnabled(true);
    controller.configureForBaseScale(0.9);
    controller.setEnabled(false);

    expect(renderer.renderScale).toBe(0.9);
  });

  it("encodes SDF scenes with padding and plane data", () => {
    const encoded = encodeSdfScene(
      [
        {
          kind: "plane",
          blend: "union",
          material: 2,
          normal: [0, 1, 0],
          offset: -1.25
        }
      ],
      4
    );

    expect(encoded.count).toBe(1);
    expect(encoded.meta).toHaveLength(16);
    expect(encoded.dataA.slice(0, 4)).toEqual([0, 1, 0, -1.25]);
    expect(encoded.dataB.slice(0, 4)).toEqual([0, 0, 0, 0]);
  });

  it("encodes sparse SDF materials with white defaults for missing ids", () => {
    const encoded = encodeSdfMaterials([
      {
        id: 2,
        color: [0.2, 0.4, 0.6],
        receivesShadows: false,
        receivesAmbientOcclusion: false,
        reflective: true,
        reflectionStrength: 0.75,
        refractive: true,
        refractionStrength: 0.4,
        indexOfRefraction: 1.12
      }
    ], 4);

    expect(encoded.colors).toHaveLength(16);
    expect(encoded.params).toHaveLength(16);
    expect(encoded.paramsB).toHaveLength(16);
    expect(encoded.colors.slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(encoded.colors.slice(8, 12)).toEqual([0.2, 0.4, 0.6, 1]);
    expect(encoded.params.slice(0, 4)).toEqual([1, 1, 0, 0]);
    expect(encoded.params.slice(8, 12)).toEqual([0, 0, 1, 0.75]);
    expect(encoded.paramsB.slice(0, 4)).toEqual([0, 0, 1, 0]);
    expect(encoded.paramsB.slice(8, 12)).toEqual([1, 0.4, 1.12, 0]);
  });

  it("encodes capsule primitives for the expanded spirit-world shape set", () => {
    const encoded = encodeSdfScene([
      {
        kind: "capsule",
        blend: "smoothUnion",
        material: 4,
        smoothness: 0.2,
        position: [1, 2, 3],
        radius: 0.5,
        height: 1.25
      }
    ], 2);

    expect(encoded.count).toBe(1);
    expect(encoded.meta.slice(0, 4)).toEqual([4, 1, 4, 0.2]);
    expect(encoded.dataA.slice(0, 4)).toEqual([1, 2, 3, 0.5]);
    expect(encoded.dataB.slice(0, 4)).toEqual([1.25, 0, 0, 0]);
  });

  it("encodes axis-aware cylinder primitives for flat gate surfaces", () => {
    const encoded = encodeSdfScene([
      {
        kind: "cylinder",
        blend: "union",
        material: 2,
        position: [0, 4, 11],
        radius: 1.4,
        height: 0.05,
        axis: "z"
      }
    ], 2);

    expect(encoded.count).toBe(1);
    expect(encoded.meta.slice(0, 4)).toEqual([5, 0, 2, 0]);
    expect(encoded.dataA.slice(0, 4)).toEqual([0, 4, 11, 1.4]);
    expect(encoded.dataB.slice(0, 4)).toEqual([0.05, 2, 0, 0]);
  });

  it("encodes SDF scene data into reusable caller-owned buffers", () => {
    const meta = new Array(8).fill(-1);
    const dataA = new Array(8).fill(-1);
    const dataB = new Array(8).fill(-1);

    const count = encodeSdfSceneToBuffers([
      {
        kind: "sphere",
        blend: "smoothUnion",
        material: 3,
        smoothness: 0.2,
        position: [1, 2, 3],
        radius: 0.75
      }
    ], meta, dataA, dataB, 2);

    expect(count).toBe(1);
    expect(meta).toEqual([0, 1, 3, 0.2, 0, 0, 0, 0]);
    expect(dataA).toEqual([1, 2, 3, 0.75, 0, 0, 0, 0]);
    expect(dataB).toEqual([1, 1, 1, 0.25, 0, 0, 0, 0]);
  });

  it("encodes SDF materials into reusable caller-owned buffers", () => {
    const colors = new Array(8).fill(0);
    const params = new Array(8).fill(0);
    const paramsB = new Array(8).fill(0);

    encodeSdfMaterialsToBuffers([
      {
        id: 1,
        color: [0.25, 0.5, 0.75],
        reflective: true,
        reflectionStrength: 0.6
      }
    ], colors, params, paramsB, 2);

    expect(colors).toEqual([1, 1, 1, 1, 0.25, 0.5, 0.75, 1]);
    expect(params).toEqual([1, 1, 0, 0, 1, 1, 1, 0.6]);
    expect(paramsB).toEqual([0, 0, 1, 0, 0, 0, 1, 0]);
  });

  it("defines explicit backend feature matrices for Week 8 policy", () => {
    const webgpu = createBackendFeatureMatrix("webgpu");
    const webgl2 = createBackendFeatureMatrix("webgl2");

    expect(webgpu.sdfPreview).toBe(true);
    expect(webgpu.computeAssistedSystems).toBe(true);
    expect(webgpu.reflectionLite).toBe(true);
    expect(webgpu.sdfTraceStepBudget).toBeGreaterThan(0);
    expect(webgpu.renderScaleMultiplier).toBeGreaterThan(1);
    expect(webgl2.sdfPreview).toBe(true);
    expect(webgl2.degradedFallback).toBe(true);
    expect(webgl2.renderScaleMultiplier).toBeLessThan(1);
    expect(webgl2.sdfTraceStepBudget).toBeLessThan(96);
  });

  it("reports fallback startup diagnostics when preferred and actual backends differ", () => {
    const diagnostics = createBackendStartupDiagnostics(
      {
        preferredBackend: "webgpu",
        allowWebGPU: true,
        allowWebGL2Fallback: true,
        debugHudEnabled: true,
        clearColorHex: "#10192a",
        quality: {
          tier: "high",
          resolutionScale: 1,
          shadowQuality: "medium",
          sdfEnabled: true
        }
      },
      "webgl2",
      "WebGPU initialization failed; using WebGL2 fallback."
    );

    expect(diagnostics.fallbackUsed).toBe(true);
    expect(diagnostics.warning).toContain("Preferred webgpu unavailable");
  });

  it("freezes automatic backend defaults by quality tier for Week 8", () => {
    expect(getAutoPreferredBackendForQualityTier("low")).toBe("webgpu");
    expect(getAutoPreferredBackendForQualityTier("medium")).toBe("webgl2");
    expect(getAutoPreferredBackendForQualityTier("high")).toBe("webgl2");
  });

  it("parses benchmark presets from query-style values", () => {
    expect(parseBenchmarkPreset("short")).toBe("short");
    expect(parseBenchmarkPreset("full")).toBe("full");
    expect(parseBenchmarkPreset("true")).toBe("short");
    expect(parseBenchmarkPreset("off")).toBeNull();
  });

  it("defaults startup scene selection to gameplay unless test is requested", () => {
    expect(parseSceneSelection("gameplay")).toBe("gameplay");
    expect(parseSceneSelection("test")).toBe("test");
    expect(parseSceneSelection("unknown")).toBe("gameplay");
    expect(parseSceneSelection(null)).toBe("gameplay");
  });

  it("parses presentation mode from query-style values", () => {
    expect(parsePresentationMode("1")).toBe(true);
    expect(parsePresentationMode("true")).toBe(true);
    expect(parsePresentationMode("presentation")).toBe(true);
    expect(parsePresentationMode("off")).toBe(false);
    expect(parsePresentationMode(null)).toBe(false);
  });

  it("defines a stable gameplay temple object model for the showcase scene", () => {
    const model = createGameplayTempleModel();

    expect(model.terraces).toHaveLength(6);
    expect(model.steps).toHaveLength(5);
    expect(model.columns).toHaveLength(8);
    expect(model.braziers).toHaveLength(4);
    expect(model.banners).toHaveLength(4);
    expect(model.crystals).toHaveLength(4);
    expect(model.portal.spiritOrbs).toHaveLength(3);
  });

  it("formats a compact gameplay temple object-model summary", () => {
    expect(formatGameplayTempleModelSummary(createGameplayTempleModel())).toBe("6 terraces • 8 columns • 4 braziers • 4 banners • 4 crystals");
  });

  it("estimates texture memory and formats runtime profiler output for Week 9", () => {
    const bytes = estimateTextureMemoryBytes([
      { width: 256, height: 256, baseWidth: 256, baseHeight: 256, depth: 0, isCube: false },
      { width: 128, height: 128, baseWidth: 128, baseHeight: 128, depth: 1, isCube: true }
    ]);

    expect(bytes).toBeGreaterThan(0);
    expect(formatRuntimeProfilerSnapshot({
      drawCalls: 18,
      frameTimeMs: 16.6,
      renderTimeMs: 4.2,
      activeMeshesTimeMs: 0.7,
      cameraRenderTimeMs: 3.5,
      textureCount: 4,
      textureMemoryBytes: bytes,
      jsHeapUsedBytes: 24 * 1024 * 1024,
      jsHeapLimitBytes: 0
    })).toContain("18 dc");
  });

  it("builds and animates SDF authoring helpers for Week 10", () => {
    const primitive = createSdfSphere({
      material: 1,
      blend: "smoothUnion",
      smoothness: 0.2,
      position: [1, 2, 3],
      radius: 0.5
    });
    const animated = animateSdfPrimitive(primitive, Math.PI / 2, {
      bob: { amplitude: 0.25, speed: 1 },
      orbit: { radius: 0.1, speed: 0, plane: "xz" }
    });

    expect(primitive.kind).toBe("sphere");
    expect(animated.position?.[1]).toBeCloseTo(2.25, 5);
    expect(animated.position?.[0]).toBeCloseTo(1.1, 5);
    expect(animated.position?.[2]).toBeCloseTo(3, 5);
  });

  it("builds capsule helpers for spirit-world guardian forms", () => {
    const primitive = createSdfCapsule({
      material: 4,
      position: [0, 1, 2],
      radius: 0.35,
      height: 1.1
    });

    expect(primitive.kind).toBe("capsule");
    expect(primitive.radius).toBe(0.35);
    expect(primitive.height).toBe(1.1);
  });

  it("builds cylinder helpers for flat spirit-world gate discs", () => {
    const primitive = createSdfCylinder({
      material: 2,
      position: [0, 4, 11],
      radius: 1.5,
      height: 0.04,
      axis: "z"
    });

    expect(primitive.kind).toBe("cylinder");
    expect(primitive.radius).toBe(1.5);
    expect(primitive.height).toBe(0.04);
    expect(primitive.axis).toBe("z");
  });

  it("scales gameplay SDF portal and effects by quality and backend policy", () => {
    const highPortal = createQualityScaledPortalBounds({ tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true });
    const lowPortal = createQualityScaledPortalBounds({ tier: "low", resolutionScale: 0.75, shadowQuality: "off", sdfEnabled: false });
    const webglEffects = createQualityScaledSdfEffects({
      quality: { tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true },
      featureMatrix: createBackendFeatureMatrix("webgl2"),
      shadowEnabled: true,
      ambientOcclusionEnabled: true,
      reflectionEnabled: true
    });

    expect(highPortal.radius).toBeGreaterThan(lowPortal.radius);
    expect(webglEffects.traceStepBudget).toBeGreaterThan(0);
    expect(webglEffects.reflectionLiteEnabled).toBe(true);
  });

  it("maps low tier to constrained content budgets and high tier to desktop", () => {
    expect(getContentBudgetForQuality({ tier: "low", resolutionScale: 0.75, shadowQuality: "off", sdfEnabled: false }).label).toBe("constrained");
    expect(getContentBudgetForQuality({ tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true }).label).toBe("desktop");
  });

  it("produces content warnings when scene counts exceed Week 9 budgets", () => {
    const audit = createContentAuditSnapshot(
      { tier: "low", resolutionScale: 0.75, shadowQuality: "off", sdfEnabled: false },
      {
        meshes: 180,
        activeMeshes: 140,
        materials: 12,
        textures: 80,
        totalVertices: 620_000,
        postProcesses: 2
      },
      {
        drawCalls: 44,
        frameTimeMs: 21,
        renderTimeMs: 6,
        activeMeshesTimeMs: 2,
        cameraRenderTimeMs: 4,
        textureCount: 80,
        textureMemoryBytes: 60 * 1024 * 1024,
        jsHeapUsedBytes: 140 * 1024 * 1024,
        jsHeapLimitBytes: 0
      }
    );

    expect(audit.warnings.length).toBeGreaterThan(0);
    expect(formatContentAuditSummary(audit)).toContain("warn");
  });

  it("reports largest texture offenders and duplicate sources", () => {
    const audit = auditTextureEntries([
      {
        label: "heroProbe",
        sourceKey: "generated",
        className: "RenderTargetTexture",
        memoryBytes: 6 * 1024 * 1024,
        attribution: "hero reflection probe"
      },
      {
        label: "gridA",
        sourceKey: "/assets/grid.png",
        className: "Texture",
        memoryBytes: 2 * 1024 * 1024,
        attribution: "boot-grid@boot ground material"
      },
      {
        label: "gridB",
        sourceKey: "/assets/grid.png",
        className: "Texture",
        memoryBytes: 2 * 1024 * 1024,
        attribution: "boot-grid@boot ground material"
      }
    ]);

    expect(audit.topOffenders[0].label).toBe("heroProbe");
    expect(audit.duplicates[0]).toEqual({
      sourceKey: "/assets/grid.png",
      count: 2,
      attributions: ["boot-grid@boot ground material"]
    });
    expect(formatTextureAuditSummary(audit)).toContain("dup boot-grid@boot ground material x2");
    expect(formatTextureAuditSummary(audit)).toContain("fix reuse shared asset /assets/grid.png");
  });

  it("estimates memory from a Babylon-like texture wrapper", () => {
    const bytes = estimateTextureMemoryFromTexture({
      isCube: false,
      getInternalTexture: () => ({
        width: 128,
        height: 64,
        baseWidth: 128,
        baseHeight: 64,
        depth: 0
      }) as never
    });

    expect(bytes).toBeGreaterThan(0);
  });

  it("infers scene-owned texture audit ownership for probes and post-process resources", () => {
    const entries = collectTextureAuditEntries({
      textures: [
        {
          name: "heroBoxProbe",
          isCube: true,
          getClassName: () => "RenderTargetCubeTexture",
          getInternalTexture: () => ({
            width: 64,
            height: 64,
            baseWidth: 64,
            baseHeight: 64,
            depth: 0
          })
        },
        {
          name: "museumGlowMainRTT",
          isCube: false,
          getClassName: () => "RenderTargetTexture",
          getInternalTexture: () => ({
            width: 128,
            height: 128,
            baseWidth: 128,
            baseHeight: 128,
            depth: 0
          })
        },
        {
          name: "sdfPreviewPass",
          isCube: false,
          getClassName: () => "PostProcess",
          getInternalTexture: () => ({
            width: 128,
            height: 128,
            baseWidth: 128,
            baseHeight: 128,
            depth: 0
          })
        }
      ]
    } as never);

    expect(entries.map((entry) => entry.assetId)).toEqual([
      "scene:reflection-probe",
      "scene:glow-layer",
      "scene:sdf-preview"
    ]);
    expect(entries.map((entry) => entry.sourceKind)).toEqual([
      "scene-owned",
      "scene-owned",
      "scene-owned"
    ]);
  });

  it("prefers explicit runtime texture ownership over heuristic inference", () => {
    const assetManager = new AssetManager();
    const texture = {
      name: "heroBoxProbe",
      isCube: true,
      getClassName: () => "RenderTargetCubeTexture",
      getInternalTexture: () => ({
        width: 64,
        height: 64,
        baseWidth: 64,
        baseHeight: 64,
        depth: 0
      })
    };

    assetManager.registerRuntimeTextureOwnership(texture as never, {
      assetId: "scene:hero-reflection-probe",
      owner: "hero reflection probe",
      description: "Explicit ownership for runtime-created reflection resources.",
      sourceUrl: "scene:hero-reflection-probe",
      sourceKind: "scene-owned"
    });

    const [entry] = collectTextureAuditEntries({ textures: [texture] } as never, assetManager);

    expect(entry.assetId).toBe("scene:hero-reflection-probe");
    expect(entry.attribution).toBe("scene:hero-reflection-probe hero reflection probe");
    expect(entry.sourceKey).toBe("scene:hero-reflection-probe");
  });

  it("reports explicit material ownership coverage and remaining gaps", () => {
    const assetManager = new AssetManager();
    const ownedMaterial = {
      name: "templeStoneMaterial",
      id: "templeStoneMaterial",
      getClassName: () => "StandardMaterial"
    };
    const unownedMaterial = {
      name: "orphanMaterial",
      id: "orphanMaterial",
      getClassName: () => "PBRMaterial"
    };

    assetManager.registerRuntimeMaterialOwnership(ownedMaterial as never, {
      assetId: "scene:gameplay-stone-material",
      owner: "temple stone material",
      description: "Explicit ownership for gameplay temple stone shading.",
      sourceKind: "scene-owned"
    });

    const entries = collectMaterialAuditEntries({ materials: [ownedMaterial, unownedMaterial] } as never, assetManager);
    const audit = auditMaterialEntries(entries);

    expect(audit.ownedMaterials).toBe(1);
    expect(audit.unownedMaterials).toBe(1);
    expect(formatMaterialAuditSummary(audit)).toContain("own 1/2");
    expect(formatMaterialAuditSummary(audit)).toContain("orphanMaterial");
  });

  it("reports explicit logical runtime resources for effect ownership coverage", () => {
    const assetManager = new AssetManager();
    assetManager.registerRuntimeResourceOwnership("scene:gameplay-glow-layer", {
      assetId: "scene:gameplay-glow-layer",
      owner: "temple glow layer",
      description: "Glow-layer effect resource.",
      sourceKind: "scene-owned"
    });
    assetManager.registerRuntimeResourceOwnership("scene:sdf-preview-post-process:templeCamera", {
      assetId: "scene:sdf-preview-post-process:templeCamera",
      owner: "SDF preview post-process",
      description: "Hybrid portal post-process resource.",
      sourceKind: "scene-owned"
    });

    const audit = auditResourceEntries(collectResourceAuditEntries(assetManager));

    expect(audit.totalResources).toBe(2);
    expect(formatResourceAuditSummary(audit)).toContain("res 2");
    expect(formatResourceAuditSummary(audit)).toContain("scene:gameplay-glow-layer");
  });

  it("publishes the latest runtime report on window", () => {
    const target = {
      localStorage: {
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window & { __GPT_GAME_REPORT__?: unknown };
    Object.assign(globalThis, { window: target });

    const report = createTestRuntimeReport();

    publishRuntimeReport(report);

    expect(target.__GPT_GAME_REPORT__).toEqual(report);
  });

  it("upserts bundle entries by stable run-and-variant key", () => {
    const first = createTestRuntimeReport({ generatedAt: "2026-03-07T00:00:00.000Z" });
    const updated = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:05:00.000Z",
      profiler: {
        ...first.profiler,
        frameTimeMs: 18
      }
    });

    const entries = upsertRuntimeReportEntry([], first);
    const nextEntries = upsertRuntimeReportEntry(entries, updated);

    expect(nextEntries).toHaveLength(1);
    expect(nextEntries[0].capturedAt).toBe("2026-03-07T00:05:00.000Z");
    expect(nextEntries[0].report.profiler.frameTimeMs).toBe(18);
  });

  it("preserves multiple named runtime histories side by side for the same variant", () => {
    const first = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:00:00.000Z",
      runId: "run-a",
      runLabel: "gallery baseline"
    });
    const second = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:06:00.000Z",
      runId: "run-b",
      runLabel: "gallery tuned"
    });

    const entries = upsertRuntimeReportEntry(upsertRuntimeReportEntry([], first), second);
    const bundle = createRuntimeReportBundle(entries, getRuntimeReportKey(second));

    expect(entries).toHaveLength(2);
    expect(getRuntimeReportBaselineOptions(bundle).map((option) => option.label)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("gallery baseline"),
        expect.stringContaining("gallery tuned")
      ])
    );
    expect(getRuntimeReportBaselineOptions(bundle)[0]?.groupLabel).toContain("run");
    expect(formatRuntimeReportBundleSummary(bundle)).toContain("2 histories");
  });

  it("builds grouped history summaries for larger profiling bundles", () => {
    const runA = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", runId: "run-a", runLabel: "baseline" });
    const runAVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      runId: "run-a",
      runLabel: "baseline",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first"
    });
    const runB = createTestRuntimeReport({ generatedAt: "2026-03-07T00:08:00.000Z", runId: "run-b", runLabel: "candidate" });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry(
          upsertRuntimeReportEntry([], runA),
          runAVariant
        ),
        runB
      ),
      getRuntimeReportKey(runA)
    );

    expect(getRuntimeReportHistoryGroups(bundle)).toEqual([
      expect.objectContaining({ runId: "run-a", entryCount: 2, sceneCount: 1, modes: ["interactive"], scenes: ["test-scene"] }),
      expect.objectContaining({ runId: "run-b", entryCount: 1, sceneCount: 1, modes: ["interactive"], scenes: ["test-scene"] })
    ]);
    expect(createRuntimeReportHistorySummary(bundle)).toEqual({
      summary: "2 histories • 1 families",
      topGroups: [
        "baseline • 2 runs • test-scene • interactive",
        "candidate • 1 run • test-scene • interactive"
      ]
    });
  });

  it("builds multi-run comparisons across backends and quality tiers", () => {
    const baseline = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:10:00.000Z",
      benchmark: summarizeBenchmarkSamples(
        "short",
        250,
        [{ name: "idle", durationMs: 1000 }],
        [{
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 10,
            frameTimeMs: 16,
            renderTimeMs: 4,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 1024,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }]
      )
    });
    const backendVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 14,
        renderTimeMs: 3.5
      },
      benchmark: summarizeBenchmarkSamples(
        "short",
        250,
        [{ name: "idle", durationMs: 1000 }],
        [{
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 9,
            frameTimeMs: 14,
            renderTimeMs: 3.5,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 900,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }]
      )
    });
    const qualityVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      quality: "low",
      contentAudit: {
        budget: getContentBudgetForQuality({ tier: "low", resolutionScale: 0.75, shadowQuality: "off", sdfEnabled: false }),
        warnings: ["active 130/120"]
      },
      textureAudit: {
        topOffenders: [],
        duplicates: [{ sourceKey: "/assets/grid.png", count: 2, attributions: ["boot-grid@boot ground material"] }],
        warnings: ["dup boot-grid@boot ground material x2", "fix reuse shared asset /assets/grid.png"]
      },
      benchmark: summarizeBenchmarkSamples(
        "short",
        250,
        [{ name: "idle", durationMs: 1000 }],
        [{
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 10,
            frameTimeMs: 17,
            renderTimeMs: 4.3,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 1100,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }]
      )
    });

    const entries = upsertRuntimeReportEntry(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry([], baseline),
        backendVariant
      ),
      qualityVariant
    );
    const bundle = createRuntimeReportBundle(entries, getRuntimeReportKey(baseline));

    expect(bundle.anchorKey).toBe(getRuntimeReportKey(baseline));
    expect(bundle.comparisons.map((comparison) => comparison.kind)).toEqual(["backend", "quality"]);
    expect(bundle.comparisons[0].frameTimeDeltaMs).toBeLessThan(0);
    expect(bundle.comparisons[1].contentWarningDelta).toBe(1);
  });

  it("formats bundle summaries and comparison rows for the Week 11 profiling UI", () => {
    const baseline = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z" });
    const candidate = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 14,
        renderTimeMs: 3.5,
        drawCalls: 8
      }
    });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(upsertRuntimeReportEntry([], baseline), candidate),
      getRuntimeReportKey(baseline)
    );

    expect(formatRuntimeReportBundleSummary(bundle)).toContain("2 runs");
    expect(formatRuntimeReportBundleSummary(bundle)).toContain("test-scene/high/webgl2");
    expect(bundle.summary.backendComparisons).toBe(1);
    expect(bundle.summary.majorRegressions).toBe(0);
    expect(getRuntimeReportBaselineOptions(bundle)).toHaveLength(2);
    expect(formatRuntimeReportComparisonSummary(bundle.comparisons[0])).toContain("[");
    expect(bundle.comparisons[0].frameTimeDeltaPercent).toBeLessThan(0);
  });

  it("keeps scene families separated when storing and comparing runtime reports", () => {
    const gameplayBaseline = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:10:00.000Z",
      scene: "gameplay",
      runId: "run-gp"
    });
    const gameplayVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      scene: "gameplay",
      runId: "run-gp",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first"
    });
    const testSceneRun = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      scene: "test",
      runId: "run-test"
    });

    const entries = upsertRuntimeReportEntry(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry([], gameplayBaseline),
        gameplayVariant
      ),
      testSceneRun
    );
    const bundle = createRuntimeReportBundle(entries, getRuntimeReportKey(gameplayBaseline));

    expect(entries).toHaveLength(3);
    expect(getRuntimeReportKey(gameplayBaseline)).not.toBe(getRuntimeReportKey(testSceneRun));
    expect(bundle.comparisons).toHaveLength(1);
    expect(bundle.comparisons[0]?.candidateLabel).toContain("gameplay");
    expect(getRuntimeReportBaselineOptions(bundle).map((option) => option.label)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("gameplay"),
        expect.stringContaining("test")
      ])
    );
  });

  it("filters runtime-report comparisons for profiling UI views", () => {
    const baseline = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z" });
    const backendVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 18,
        renderTimeMs: 4.6,
        textureMemoryBytes: baseline.profiler.textureMemoryBytes + 1024
      }
    });
    const qualityVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      quality: "low",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 14,
        renderTimeMs: 3.5,
        textureMemoryBytes: Math.max(1, baseline.profiler.textureMemoryBytes - 128)
      }
    });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry(
          upsertRuntimeReportEntry([], baseline),
          backendVariant
        ),
        qualityVariant
      ),
      getRuntimeReportKey(baseline)
    );

    expect(filterRuntimeReportComparisons(bundle.comparisons, "backend")).toHaveLength(1);
    expect(filterRuntimeReportComparisons(bundle.comparisons, "quality")).toHaveLength(1);
    expect(filterRuntimeReportComparisons(bundle.comparisons, "regressions")[0]?.status).toBe("regressed");
    expect(filterRuntimeReportComparisons(bundle.comparisons, "improvements")[0]?.status).toBe("improved");
  });

  it("builds a compact comparison display for HUD-sized profiling surfaces", () => {
    const baseline = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z" });
    const backendRegression = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 19,
        renderTimeMs: 5.1,
        textureMemoryBytes: baseline.profiler.textureMemoryBytes + 2048
      }
    });
    const qualityImprovement = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      quality: "low",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 13,
        renderTimeMs: 3.1,
        textureMemoryBytes: Math.max(1, baseline.profiler.textureMemoryBytes - 128)
      }
    });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry(
          upsertRuntimeReportEntry([], baseline),
          backendRegression
        ),
        qualityImprovement
      ),
      getRuntimeReportKey(baseline)
    );
    const display = createRuntimeReportComparisonDisplay(bundle.comparisons, 1);

    expect(display.summary).toContain("2 comps");
    expect(display.statusSummary).toContain("1 reg");
    expect(display.coverageSummary).toContain("showing 1/2");
    expect(display.visibleItems).toHaveLength(1);
    expect(display.hiddenCount).toBe(1);
    expect(display.visibleItems[0]?.status).toBe("regressed");
    expect(display.visibleItems[0]?.severity).toBe("major");
  });

  it("classifies comparison display items using explicit profiling thresholds", () => {
    const mildRegression = createRuntimeReportComparisonDisplayItem({
      kind: "backend",
      status: "regressed",
      baselineKey: "base",
      candidateKey: "candidate-a",
      baselineLabel: "base",
      candidateLabel: "candidate-a",
      frameTimeDeltaMs: 1,
      frameTimeDeltaPercent: RUNTIME_REPORT_THRESHOLDS.frameTimeMinorPercent,
      renderTimeDeltaMs: 0.4,
      renderTimeDeltaPercent: RUNTIME_REPORT_THRESHOLDS.renderTimeMinorPercent,
      drawCallsDelta: 1,
      drawCallsDeltaPercent: 4,
      textureMemoryDeltaBytes: 1024,
      textureMemoryDeltaPercent: RUNTIME_REPORT_THRESHOLDS.textureMinorPercent,
      activeMeshesDelta: 0,
      totalVerticesDelta: 0,
      contentWarningDelta: 0,
      textureWarningDelta: 0,
      duplicateSourceDelta: 0
    });
    const majorImprovement = createRuntimeReportComparisonDisplayItem({
      kind: "quality",
      status: "improved",
      baselineKey: "base",
      candidateKey: "candidate-b",
      baselineLabel: "base",
      candidateLabel: "candidate-b",
      frameTimeDeltaMs: -3,
      frameTimeDeltaPercent: -RUNTIME_REPORT_THRESHOLDS.frameTimeMajorPercent,
      renderTimeDeltaMs: -1.2,
      renderTimeDeltaPercent: -RUNTIME_REPORT_THRESHOLDS.renderTimeMajorPercent,
      drawCallsDelta: -4,
      drawCallsDeltaPercent: -12,
      textureMemoryDeltaBytes: -(1024 * 1024),
      textureMemoryDeltaPercent: -RUNTIME_REPORT_THRESHOLDS.textureMajorPercent,
      activeMeshesDelta: -2,
      totalVerticesDelta: -100,
      contentWarningDelta: -1,
      textureWarningDelta: 0,
      duplicateSourceDelta: 0
    });

    expect(mildRegression.severity).toBe("minor");
    expect(mildRegression.title).toContain("backend");
    expect(majorImprovement.severity).toBe("major");
    expect(majorImprovement.detail).toContain("frame");
  });

  it("reads the stored runtime-report bundle for visible UI consumers", () => {
    const report = createTestRuntimeReport();
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(upsertRuntimeReportEntry([], report)),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    expect(getStoredRuntimeReportBundle().entries).toHaveLength(1);
  });

  it("imports saved runtime report bundles and merges them into persisted history", () => {
    const storedReport = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", scene: "gameplay" });
    const importedA = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      scene: "gameplay",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first"
    });
    const importedB = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      scene: "test"
    });
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(upsertRuntimeReportEntry([], storedReport)),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    const importedBundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry([], importedA),
        importedB
      ),
      getRuntimeReportKey(importedA)
    );

    const merged = importRuntimeReportFile(JSON.stringify(importedBundle));

    expect(merged.entries).toHaveLength(3);
    expect(merged.anchorKey).toBe(getRuntimeReportKey(importedA));
    expect(merged.entries.map((entry) => entry.report.scene)).toEqual(
      expect.arrayContaining(["gameplay", "test"])
    );
  });

  it("can prune a single named run history without clearing the full bundle", () => {
    const baseline = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:10:00.000Z",
      runId: "run-a",
      runLabel: "baseline"
    });
    const candidate = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      runId: "run-b",
      runLabel: "candidate",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first"
    });
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(upsertRuntimeReportEntry(upsertRuntimeReportEntry([], baseline), candidate)),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    const nextBundle = removeRuntimeReportHistory("run-a");

    expect(nextBundle.entries).toHaveLength(1);
    expect(nextBundle.entries[0]?.runId).toBe("run-b");
    expect(nextBundle.anchorKey).toBe(nextBundle.entries[0]?.key ?? null);
  });

  it("can bulk-prune all histories except the selected run family", () => {
    const baseline = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", runId: "run-a", runLabel: "baseline" });
    const baselineVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      runId: "run-a",
      runLabel: "baseline",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first"
    });
    const otherHistory = createTestRuntimeReport({ generatedAt: "2026-03-07T00:08:00.000Z", runId: "run-b", runLabel: "other" });
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(
          upsertRuntimeReportEntry(
            upsertRuntimeReportEntry(
              upsertRuntimeReportEntry([], baseline),
              baselineVariant
            ),
            otherHistory
          )
        ),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    const nextBundle = retainRuntimeReportHistories(["run-a"]);

    expect(nextBundle.entries).toHaveLength(2);
    expect(new Set(nextBundle.entries.map((entry) => entry.runId))).toEqual(new Set(["run-a"]));
  });

  it("can trim older histories by keeping the latest N per scene and mode family", () => {
    const gameplayA = createTestRuntimeReport({ generatedAt: "2026-03-07T00:12:00.000Z", runId: "gp-a", runLabel: "gp-a", scene: "gameplay" });
    const gameplayB = createTestRuntimeReport({ generatedAt: "2026-03-07T00:11:00.000Z", runId: "gp-b", runLabel: "gp-b", scene: "gameplay" });
    const gameplayC = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", runId: "gp-c", runLabel: "gp-c", scene: "gameplay" });
    const testA = createTestRuntimeReport({ generatedAt: "2026-03-07T00:09:00.000Z", runId: "test-a", runLabel: "test-a", scene: "test" });
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(
          upsertRuntimeReportEntry(
            upsertRuntimeReportEntry(
              upsertRuntimeReportEntry(
                upsertRuntimeReportEntry([], gameplayA),
                gameplayB
              ),
              gameplayC
            ),
            testA
          )
        ),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    const nextBundle = trimRuntimeReportHistories(2);

    expect(new Set(nextBundle.entries.map((entry) => entry.runId))).toEqual(new Set(["gp-a", "gp-b", "test-a"]));
    expect(nextBundle.entries.some((entry) => entry.runId === "gp-c")).toBe(false);
  });

  it("supports auto-retention preset counts for one-click trimming", () => {
    const gameplayA = createTestRuntimeReport({ generatedAt: "2026-03-07T00:12:00.000Z", runId: "gp-a", scene: "gameplay" });
    const gameplayB = createTestRuntimeReport({ generatedAt: "2026-03-07T00:11:00.000Z", runId: "gp-b", scene: "gameplay" });
    const gameplayC = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", runId: "gp-c", scene: "gameplay" });
    const target = {
      localStorage: {
        getItem: () => JSON.stringify(
          upsertRuntimeReportEntry(
            upsertRuntimeReportEntry(
              upsertRuntimeReportEntry([], gameplayA),
              gameplayB
            ),
            gameplayC
          )
        ),
        setItem: () => undefined,
        removeItem: () => undefined
      }
    } as Window;
    Object.assign(globalThis, { window: target });

    const nextBundle = trimRuntimeReportHistories(1);

    expect(nextBundle.entries).toHaveLength(1);
    expect(nextBundle.entries[0]?.runId).toBe("gp-a");
  });

  it("compares against the latest candidate from each variant family when history grows", () => {
    const baseline = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:10:00.000Z",
      runId: "run-a",
      runLabel: "baseline"
    });
    const olderBackendVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      runId: "run-old",
      runLabel: "older candidate",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 17
      }
    });
    const newerBackendVariant = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      runId: "run-new",
      runLabel: "newer candidate",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 15
      }
    });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry(
          upsertRuntimeReportEntry([], baseline),
          olderBackendVariant
        ),
        newerBackendVariant
      ),
      getRuntimeReportKey(baseline)
    );

    expect(bundle.comparisons).toHaveLength(1);
    expect(bundle.comparisons[0]?.candidateLabel).toContain("newer candidate");
    expect(bundle.comparisons[0]?.frameTimeDeltaMs).toBeLessThan(0);
  });

  it("stores richer diff summary highlights in exported runtime bundles", () => {
    const baseline = createTestRuntimeReport({ generatedAt: "2026-03-07T00:10:00.000Z", scene: "gameplay" });
    const majorRegression = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:09:00.000Z",
      scene: "gameplay",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh first",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 19,
        renderTimeMs: 5.4,
        textureMemoryBytes: baseline.profiler.textureMemoryBytes * 2
      },
      contentAudit: {
        ...baseline.contentAudit,
        warnings: ["budget exceeded"]
      }
    });
    const improvement = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:08:00.000Z",
      scene: "gameplay",
      quality: "low",
      profiler: {
        ...baseline.profiler,
        frameTimeMs: 13,
        renderTimeMs: 3.1,
        textureMemoryBytes: Math.max(1, baseline.profiler.textureMemoryBytes - 128)
      }
    });

    const bundle = createRuntimeReportBundle(
      upsertRuntimeReportEntry(
        upsertRuntimeReportEntry(
          upsertRuntimeReportEntry([], baseline),
          majorRegression
        ),
        improvement
      ),
      getRuntimeReportKey(baseline)
    );

    expect(bundle.summary.regressions).toBe(1);
    expect(bundle.summary.improvements).toBe(1);
    expect(bundle.summary.majorRegressions).toBe(1);
    expect(bundle.summary.topRegression?.label).toContain("gameplay");
    expect(formatRuntimeReportBundleSummary(bundle)).toContain("top reg");
  });

  it("summarizes benchmark samples into phase reports", () => {
    const report = summarizeBenchmarkSamples(
      "short",
      250,
      [
        { name: "idle", durationMs: 1000 },
        { name: "turn", durationMs: 1000 }
      ],
      [
        {
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 10,
            frameTimeMs: 16,
            renderTimeMs: 4,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 10,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        },
        {
          phase: "idle",
          elapsedMs: 500,
          snapshot: {
            drawCalls: 12,
            frameTimeMs: 18,
            renderTimeMs: 5,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 14,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }
      ]
    );

    expect(report.phases[0].averageDrawCalls).toBe(11);
    expect(report.phases[0].maxFrameTimeMs).toBe(18);
    expect(report.phases[1].sampleCount).toBe(0);
    expect(formatBenchmarkProgress({
      preset: "short",
      currentPhase: "idle",
      elapsedMs: 500,
      totalDurationMs: 1000,
      complete: false
    })).toContain("idle");
  });

  it("maps benchmark acceptance budgets from quality tiers", () => {
    expect(getBenchmarkAcceptanceBudgetForQuality({ tier: "low", resolutionScale: 0.75, shadowQuality: "off", sdfEnabled: false })).toEqual({
      label: "constrained",
      targetFrameTimeMs: 33.3,
      softFrameTimeMs: 40
    });
    expect(getBenchmarkAcceptanceBudgetForQuality({ tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true })).toEqual({
      label: "desktop",
      targetFrameTimeMs: 16.6,
      softFrameTimeMs: 20
    });
  });

  it("formats benchmark acceptance summaries for release checks", () => {
    const summary = createBenchmarkAcceptanceSummary(
      summarizeBenchmarkSamples(
        "short",
        250,
        [
          { name: "idle", durationMs: 1000 },
          { name: "turn", durationMs: 1000 }
        ],
        [
          {
            phase: "idle",
            elapsedMs: 250,
            snapshot: {
              drawCalls: 10,
              frameTimeMs: 15,
              renderTimeMs: 4,
              activeMeshesTimeMs: 1,
              cameraRenderTimeMs: 2,
              textureCount: 3,
              textureMemoryBytes: 10,
              jsHeapUsedBytes: 0,
              jsHeapLimitBytes: 0
            }
          },
          {
            phase: "turn",
            elapsedMs: 1250,
            snapshot: {
              drawCalls: 12,
              frameTimeMs: 19,
              renderTimeMs: 5,
              activeMeshesTimeMs: 1,
              cameraRenderTimeMs: 2,
              textureCount: 3,
              textureMemoryBytes: 14,
              jsHeapUsedBytes: 0,
              jsHeapLimitBytes: 0
            }
          }
        ]
      ),
      { tier: "high", resolutionScale: 1, shadowQuality: "medium", sdfEnabled: true }
    );

    expect(summary.status).toBe("warn");
    expect(formatBenchmarkAcceptanceSummary(summary)).toContain("desktop warn");
  });

  it("summarizes repeatable benchmark matrix coverage from stored reports", () => {
    const gameplayWebgl = createTestRuntimeReport({
      scene: "gameplay",
      benchmark: summarizeBenchmarkSamples(
        "short",
        250,
        [{ name: "idle", durationMs: 1000 }],
        [{
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 10,
            frameTimeMs: 16,
            renderTimeMs: 4,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 10,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }]
      )
    });
    const testWebgpu = createTestRuntimeReport({
      generatedAt: "2026-03-07T00:05:00.000Z",
      runId: "run-b",
      runLabel: "candidate run",
      backend: "webgpu",
      requestedBackend: "webgpu",
      backendProfile: "mesh-first + hybrid",
      scene: "test",
      benchmark: summarizeBenchmarkSamples(
        "short",
        250,
        [{ name: "idle", durationMs: 1000 }],
        [{
          phase: "idle",
          elapsedMs: 250,
          snapshot: {
            drawCalls: 11,
            frameTimeMs: 17,
            renderTimeMs: 4.4,
            activeMeshesTimeMs: 1,
            cameraRenderTimeMs: 2,
            textureCount: 3,
            textureMemoryBytes: 12,
            jsHeapUsedBytes: 0,
            jsHeapLimitBytes: 0
          }
        }]
      )
    });

    const bundle = createRuntimeReportBundle([
      upsertRuntimeReportEntry([], gameplayWebgl)[0],
      upsertRuntimeReportEntry([], testWebgpu)[0]
    ]);
    const matrix = createRuntimeReportBenchmarkMatrixSummary(bundle);

    expect(matrix.coveredTargets).toBe(2);
    expect(matrix.totalTargets).toBe(8);
    expect(matrix.summary).toContain("matrix 2/8");
    expect(matrix.summary).toContain("next");
  });
});