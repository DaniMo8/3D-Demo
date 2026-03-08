import type { RenderBackend } from "../core/types";

/** Explicit backend feature matrix used for Week 8 specialization policy. */
export interface BackendFeatureMatrix {
  readonly summary: string;
  readonly renderScaleMultiplier: number;
  readonly adaptiveResolutionFloor: number;
  readonly sdfPreview: boolean;
  readonly sdfTraceStepBudget: number;
  readonly shadowStepBudget: number;
  readonly ambientOcclusionSampleCount: number;
  readonly reflectionLite: boolean;
  readonly refractionLite: boolean;
  readonly computeAssistedSystems: boolean;
  readonly degradedFallback: boolean;
}

/** Runtime capability flags surfaced to diagnostics and feature gates. */
export interface RuntimeCapabilities {
  readonly backend: RenderBackend;
  readonly webGPUSupported: boolean;
  readonly webGL2Supported: boolean;
  readonly supportsCompute: boolean;
  readonly supportsStorageBuffers: boolean;
  readonly featureMatrix: BackendFeatureMatrix;
}

/** Returns the explicit Week 8 feature matrix for the selected backend. */
export function createBackendFeatureMatrix(backend: RenderBackend): BackendFeatureMatrix {
  if (backend === "webgpu") {
    return {
      summary: "mesh-first + hybrid",
      renderScaleMultiplier: 1.06,
      adaptiveResolutionFloor: 0.68,
      sdfPreview: true,
      sdfTraceStepBudget: 56,
      shadowStepBudget: 12,
      ambientOcclusionSampleCount: 2,
      reflectionLite: true,
      refractionLite: true,
      computeAssistedSystems: true,
      degradedFallback: false
    };
  }

  if (backend === "webgl2") {
    return {
      summary: "hybrid fallback",
      renderScaleMultiplier: 0.92,
      adaptiveResolutionFloor: 0.58,
      sdfPreview: true,
      sdfTraceStepBudget: 84,
      shadowStepBudget: 24,
      ambientOcclusionSampleCount: 5,
      reflectionLite: true,
      refractionLite: true,
      computeAssistedSystems: false,
      degradedFallback: true
    };
  }

  return {
    summary: "unsupported",
    renderScaleMultiplier: 1,
    adaptiveResolutionFloor: 0.55,
    sdfPreview: false,
    sdfTraceStepBudget: 0,
    shadowStepBudget: 0,
    ambientOcclusionSampleCount: 0,
    reflectionLite: false,
    refractionLite: false,
    computeAssistedSystems: false,
    degradedFallback: false
  };
}

/** Creates a simple capability snapshot for the selected backend. */
export function createCapabilities(backend: RenderBackend): RuntimeCapabilities {
  const webGPUSupported = typeof navigator !== "undefined" && "gpu" in navigator;
  const probeCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const webGL2Supported = probeCanvas?.getContext("webgl2") !== null;
  const featureMatrix = createBackendFeatureMatrix(backend);

  return {
    backend,
    webGPUSupported,
    webGL2Supported,
    supportsCompute: featureMatrix.computeAssistedSystems,
    supportsStorageBuffers: backend === "webgpu",
    featureMatrix
  };
}
