import { QUALITY_PRESETS, type QualitySettings, type QualityTier } from "./quality";
import type { RenderBackend } from "../core/types";

/** Supported repeatable benchmark presets for Week 9 profiling runs. */
export type BenchmarkPreset = "short" | "full";

/** Startup scene selections currently supported by the runtime. */
export type SceneSelection = "gameplay" | "test";

/** Benchmark capture configuration resolved from query params. */
export interface BenchmarkConfig {
  readonly preset: BenchmarkPreset;
  readonly sampleIntervalMs: number;
}

/** Default quality tier used when no query override is supplied. */
export const DEFAULT_QUALITY_TIER: QualityTier = "high";

/** Quality tiers that currently prefer the WebGL2 hybrid fallback profile by default. */
export const HYBRID_FALLBACK_QUALITY_TIERS: readonly QualityTier[] = ["medium", "high"] as const;

/** Startup configuration resolved from the browser environment and query params. */
export interface GameConfig {
  readonly preferredBackend: Exclude<RenderBackend, "unsupported">;
  readonly allowWebGPU: boolean;
  readonly allowWebGL2Fallback: boolean;
  readonly presentationMode: boolean;
  readonly debugHudEnabled: boolean;
  readonly clearColorHex: string;
  readonly benchmark: BenchmarkConfig | null;
  readonly initialScene: SceneSelection;
  quality: QualitySettings;
}

/** Returns whether the current quality tier should prefer the hybrid WebGL2 profile. */
export function prefersHybridFallbackForQualityTier(qualityTier: QualityTier): boolean {
  return HYBRID_FALLBACK_QUALITY_TIERS.includes(qualityTier);
}

/** Returns the frozen automatic backend preference for the supplied quality tier. */
export function getAutoPreferredBackendForQualityTier(
  qualityTier: QualityTier
): Exclude<RenderBackend, "unsupported"> {
  return prefersHybridFallbackForQualityTier(qualityTier) ? "webgl2" : "webgpu";
}

/** Parses the optional benchmark preset query value. */
export function parseBenchmarkPreset(value: string | null): BenchmarkPreset | null {
  if (value === "short" || value === "full") {
    return value;
  }

  if (value === "1" || value === "true" || value === "on") {
    return "short";
  }

  return null;
}

/** Parses the optional startup scene query value. */
export function parseSceneSelection(value: string | null): SceneSelection {
  return value === "test" ? "test" : "gameplay";
}

/** Parses the optional presentation-mode query value. */
export function parsePresentationMode(value: string | null): boolean {
  return value === "1" || value === "true" || value === "on" || value === "presentation";
}

/** Reads the requested quality tier from query params, defaulting to `high`. */
function readQualityTier(): QualityTier {
  const params = new URLSearchParams(window.location.search);
  const tier = params.get("quality");

  if (tier === "low" || tier === "medium" || tier === "high") {
    return tier;
  }

  return DEFAULT_QUALITY_TIER;
}

/**
 * Chooses the preferred backend.
 *
 * Medium/high currently prefer WebGL2 unless the user explicitly requests WebGPU,
 * because the hybrid SDF portal is only stable on the WebGL2 path today.
 */
function readPreferredBackend(qualityTier: QualityTier): Exclude<RenderBackend, "unsupported"> {
  const params = new URLSearchParams(window.location.search);
  const backend = params.get("backend");

  if (backend === "webgl2") {
    return "webgl2";
  }

  if (backend === "webgpu") {
    return "webgpu";
  }

  return getAutoPreferredBackendForQualityTier(qualityTier);
}

/** Resolves the optional benchmark config from query params. */
function readBenchmarkConfig(): BenchmarkConfig | null {
  const params = new URLSearchParams(window.location.search);
  const preset = parseBenchmarkPreset(params.get("benchmark"));

  if (!preset) {
    return null;
  }

  return {
    preset,
    sampleIntervalMs: preset === "full" ? 300 : 250
  };
}

/** Resolves the initial managed scene from query params. */
function readInitialScene(): SceneSelection {
  const params = new URLSearchParams(window.location.search);
  return parseSceneSelection(params.get("scene"));
}

/** Resolves whether the current session should hide debug-first UI for presentations. */
function readPresentationMode(): boolean {
  const params = new URLSearchParams(window.location.search);
  return parsePresentationMode(params.get("presentation"));
}

/** Creates the startup configuration for the current browser session. */
export function createGameConfig(): GameConfig {
  const qualityTier = readQualityTier();
  const presentationMode = readPresentationMode();

  return {
    preferredBackend: readPreferredBackend(qualityTier),
    allowWebGPU: true,
    allowWebGL2Fallback: true,
    presentationMode,
    debugHudEnabled: !presentationMode,
    clearColorHex: "#10192a",
    benchmark: readBenchmarkConfig(),
    initialScene: readInitialScene(),
    quality: QUALITY_PRESETS[qualityTier]
  };
}
