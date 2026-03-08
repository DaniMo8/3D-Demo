import type { QualitySettings } from "../config/quality";
import type { BackendFeatureMatrix } from "../render/capabilities";
import type { SdfEffects, SdfPortalBounds } from "./SdfScene";
import type { SdfAxis, SdfBlendMode, SdfPrimitive } from "./SdfTypes";

/** Friendly authoring options for animated SDF placement. */
export interface SdfMotionOptions {
  readonly bob?: {
    readonly axis?: "x" | "y" | "z";
    readonly amplitude: number;
    readonly speed: number;
    readonly phaseOffset?: number;
  };
  readonly orbit?: {
    readonly radius: number;
    readonly speed: number;
    readonly phaseOffset?: number;
    readonly plane?: "xy" | "xz" | "yz";
  };
}

interface SdfPrimitiveBase {
  readonly blend?: SdfBlendMode;
  readonly material: number;
  readonly smoothness?: number;
}

interface SdfPositionedPrimitiveBase extends SdfPrimitiveBase {
  readonly position?: readonly [number, number, number];
}

/** Builds a sphere primitive using authoring-friendly defaults. */
export function createSdfSphere(options: SdfPositionedPrimitiveBase & {
  readonly radius: number;
}): SdfPrimitive {
  return {
    kind: "sphere",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    position: options.position,
    radius: options.radius
  };
}

/** Builds a box primitive using authoring-friendly defaults. */
export function createSdfBox(options: SdfPositionedPrimitiveBase & {
  readonly size: readonly [number, number, number];
}): SdfPrimitive {
  return {
    kind: "box",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    position: options.position,
    size: options.size
  };
}

/** Builds a torus primitive using authoring-friendly defaults. */
export function createSdfTorus(options: SdfPositionedPrimitiveBase & {
  readonly radius: number;
  readonly minorRadius: number;
  readonly axis?: SdfAxis;
}): SdfPrimitive {
  return {
    kind: "torus",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    position: options.position,
    size: [options.radius, 0, 0],
    axis: options.axis,
    minorRadius: options.minorRadius
  };
}

/** Builds an axis-aware cylinder primitive for flat discs and columns. */
export function createSdfCylinder(options: SdfPositionedPrimitiveBase & {
  readonly radius: number;
  readonly height: number;
  readonly axis?: SdfAxis;
}): SdfPrimitive {
  return {
    kind: "cylinder",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    position: options.position,
    radius: options.radius,
    height: options.height,
    axis: options.axis
  };
}

/** Builds a vertical capsule primitive using authoring-friendly defaults. */
export function createSdfCapsule(options: SdfPositionedPrimitiveBase & {
  readonly radius: number;
  readonly height: number;
}): SdfPrimitive {
  return {
    kind: "capsule",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    position: options.position,
    radius: options.radius,
    height: options.height
  };
}

/** Builds a plane primitive using authoring-friendly defaults. */
export function createSdfPlane(options: SdfPrimitiveBase & {
  readonly normal?: readonly [number, number, number];
  readonly offset?: number;
}): SdfPrimitive {
  return {
    kind: "plane",
    blend: options.blend ?? "union",
    material: options.material,
    smoothness: options.smoothness,
    normal: options.normal ?? [0, 1, 0],
    offset: options.offset ?? 0
  };
}

/** Applies simple bob/orbit motion to a primitive while preserving authoring shape data. */
export function animateSdfPrimitive(
  primitive: SdfPrimitive,
  elapsedSeconds: number,
  motion: SdfMotionOptions
): SdfPrimitive {
  const basePosition = primitive.position ?? [0, 0, 0];
  const animatedPosition: [number, number, number] = [basePosition[0], basePosition[1], basePosition[2]];

  if (motion.bob) {
    const axis = motion.bob.axis ?? "y";
    const phase = elapsedSeconds * motion.bob.speed + (motion.bob.phaseOffset ?? 0);
    const offset = Math.sin(phase) * motion.bob.amplitude;

    if (axis === "x") {
      animatedPosition[0] += offset;
    } else if (axis === "z") {
      animatedPosition[2] += offset;
    } else {
      animatedPosition[1] += offset;
    }
  }

  if (motion.orbit) {
    const phase = elapsedSeconds * motion.orbit.speed + (motion.orbit.phaseOffset ?? 0);
    const radius = motion.orbit.radius;
    const plane = motion.orbit.plane ?? "xz";

    if (plane === "xy") {
      animatedPosition[0] += Math.cos(phase) * radius;
      animatedPosition[1] += Math.sin(phase) * radius;
    } else if (plane === "yz") {
      animatedPosition[1] += Math.cos(phase) * radius;
      animatedPosition[2] += Math.sin(phase) * radius;
    } else {
      animatedPosition[0] += Math.cos(phase) * radius;
      animatedPosition[2] += Math.sin(phase) * radius;
    }
  }

  return {
    ...primitive,
    position: animatedPosition
  };
}

/** Creates quality-aware portal bounds for gameplay scenes. */
export function createQualityScaledPortalBounds(
  quality: QualitySettings,
  overrides: Partial<SdfPortalBounds> = {}
): SdfPortalBounds {
  const radius = quality.tier === "high" ? 0.28 : quality.tier === "medium" ? 0.25 : 0.22;
  const ringThickness = quality.tier === "high" ? 0.016 : 0.013;

  return {
    mode: overrides.mode,
    center: overrides.center ?? [0.74, 0.34],
    radius: overrides.radius ?? radius,
    radiusX: overrides.radiusX ?? overrides.radius ?? radius,
    radiusY: overrides.radiusY ?? overrides.radius ?? radius,
    ringThickness: overrides.ringThickness ?? ringThickness,
    frameColor: overrides.frameColor ?? (quality.tier === "high"
      ? [0.94, 0.62, 0.35]
      : quality.tier === "medium"
        ? [0.48, 0.88, 1.0]
        : [0.35, 0.72, 0.92]),
    frameGlow: overrides.frameGlow ?? (quality.tier === "high" ? 0.95 : 0.74),
    windowCenter: overrides.windowCenter,
    windowRadius: overrides.windowRadius,
    windowRingThickness: overrides.windowRingThickness,
    windowFrameColor: overrides.windowFrameColor,
    windowFrameGlow: overrides.windowFrameGlow
  };
}

/** Creates quality- and backend-aware SDF effect defaults for gameplay scenes. */
export function createQualityScaledSdfEffects(args: {
  readonly quality: QualitySettings;
  readonly featureMatrix: BackendFeatureMatrix;
  readonly shadowEnabled: boolean;
  readonly ambientOcclusionEnabled: boolean;
  readonly reflectionEnabled: boolean;
}): SdfEffects {
  const { featureMatrix, quality } = args;
  const isHigh = quality.tier === "high";
  const isLow = quality.tier === "low";

  return {
    traceStepBudget: isLow
      ? Math.min(40, featureMatrix.sdfTraceStepBudget)
      : isHigh
        ? Math.min(64, featureMatrix.sdfTraceStepBudget)
        : Math.min(52, featureMatrix.sdfTraceStepBudget),
    softShadowsEnabled: args.shadowEnabled,
    shadowStrength: isHigh ? 0.64 : 0.4,
    shadowSoftness: isHigh ? 10 : 6,
    shadowDistance: isHigh ? 9 : 6,
    shadowStepBudget: isHigh
      ? Math.min(10, featureMatrix.shadowStepBudget)
      : Math.min(6, featureMatrix.shadowStepBudget),
    ambientOcclusionEnabled: args.ambientOcclusionEnabled,
    ambientOcclusionStrength: isHigh ? 0.42 : 0.24,
    ambientOcclusionStepSize: isHigh ? 0.26 : 0.32,
    ambientOcclusionSampleCount: isHigh
      ? Math.min(2, featureMatrix.ambientOcclusionSampleCount)
      : Math.min(1, featureMatrix.ambientOcclusionSampleCount),
    reflectionLiteEnabled: args.reflectionEnabled && featureMatrix.reflectionLite,
    reflectionStrength: isHigh ? 0.58 : 0
  };
}