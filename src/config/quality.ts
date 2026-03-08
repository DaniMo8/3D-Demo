/** Supported quality tiers exposed through the runtime HUD and query params. */
export type QualityTier = "low" | "medium" | "high";

/** Runtime-facing quality knobs used by the current prototype. */
export interface QualitySettings {
  readonly tier: QualityTier;
  readonly resolutionScale: number;
  readonly shadowQuality: "off" | "low" | "medium";
  readonly sdfEnabled: boolean;
}

/** Baseline quality presets for the prototype runtime. */
export const QUALITY_PRESETS: Record<QualityTier, QualitySettings> = {
  low: {
    tier: "low",
    resolutionScale: 0.75,
    shadowQuality: "off",
    sdfEnabled: false
  },
  medium: {
    tier: "medium",
    resolutionScale: 0.9,
    shadowQuality: "low",
    sdfEnabled: true
  },
  high: {
    tier: "high",
    resolutionScale: 1,
    shadowQuality: "medium",
    sdfEnabled: true
  }
};
