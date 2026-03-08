import type { SdfPrimitive } from "./SdfTypes";

/** Material description for the current SDF prototype renderer. */
export interface SdfMaterial {
  readonly id: number;
  readonly label?: string;
  readonly color: readonly [number, number, number];
  readonly receivesShadows?: boolean;
  readonly receivesAmbientOcclusion?: boolean;
  readonly reflective?: boolean;
  readonly reflectionStrength?: number;
  readonly refractive?: boolean;
  readonly refractionStrength?: number;
  readonly indexOfRefraction?: number;
  readonly emissiveStrength?: number;
}

/** Screen-space portal bounds used to place the SDF preview in the scene. */
export interface SdfPortalBounds {
  readonly mode?: "portal" | "fullscreen-window";
  readonly center: readonly [number, number];
  readonly radius: number;
  readonly radiusX?: number;
  readonly radiusY?: number;
  readonly ringThickness: number;
  readonly frameColor?: readonly [number, number, number];
  readonly frameGlow?: number;
  readonly windowCenter?: readonly [number, number];
  readonly windowRadius?: number;
  readonly windowRingThickness?: number;
  readonly windowFrameColor?: readonly [number, number, number];
  readonly windowFrameGlow?: number;
}

/** Lighting values shared with the SDF shader so it better matches the mesh scene. */
export interface SdfLighting {
  readonly lightDirection: readonly [number, number, number];
  readonly ambientColor: readonly [number, number, number];
  readonly fogColor: readonly [number, number, number];
  readonly skyColor: readonly [number, number, number];
}

/** Tunable SDF effects that can be scaled by scene or quality tier. */
export interface SdfEffects {
  readonly traceStepBudget: number;
  readonly softShadowsEnabled: boolean;
  readonly shadowStrength: number;
  readonly shadowSoftness: number;
  readonly shadowDistance: number;
  readonly shadowStepBudget: number;
  readonly ambientOcclusionEnabled: boolean;
  readonly ambientOcclusionStrength: number;
  readonly ambientOcclusionStepSize: number;
  readonly ambientOcclusionSampleCount: number;
  readonly reflectionLiteEnabled: boolean;
  readonly reflectionStrength: number;
}

/** Scene-owned payload consumed by `SdfPreviewRenderer`. */
export interface SdfSceneDefinition {
  readonly primitives: readonly SdfPrimitive[];
  readonly materials: readonly SdfMaterial[];
  readonly bounds?: SdfPortalBounds;
  readonly lighting?: SdfLighting;
  readonly effects?: SdfEffects;
}

/** Default portal location and sizing used by the test scene. */
export const DEFAULT_SDF_PORTAL_BOUNDS: SdfPortalBounds = {
  mode: "portal",
  center: [0.78, 0.3],
  radius: 0.23,
  ringThickness: 0.016,
  frameColor: [0.45, 0.92, 1.0],
  frameGlow: 0.75
};

/** Default shared lighting used when the scene does not override SDF lighting. */
export const DEFAULT_SDF_LIGHTING: SdfLighting = {
  lightDirection: [0.54, 0.81, -0.22],
  ambientColor: [0.16, 0.2, 0.28],
  fogColor: [0.05, 0.07, 0.1],
  skyColor: [0.08, 0.15, 0.22]
};

/** Default effect values used when the scene does not override them. */
export const DEFAULT_SDF_EFFECTS: SdfEffects = {
  traceStepBudget: 96,
  softShadowsEnabled: false,
  shadowStrength: 0.55,
  shadowSoftness: 10,
  shadowDistance: 10,
  shadowStepBudget: 16,
  ambientOcclusionEnabled: false,
  ambientOcclusionStrength: 0.45,
  ambientOcclusionStepSize: 0.18,
  ambientOcclusionSampleCount: 4,
  reflectionLiteEnabled: false,
  reflectionStrength: 0.6
};

/** Default material palette for the prototype SDF pass. */
export const DEFAULT_SDF_MATERIALS: readonly SdfMaterial[] = [
  { id: 0, label: "floor mist", color: [0.17, 0.22, 0.32], receivesShadows: true, receivesAmbientOcclusion: true },
  { id: 1, label: "cyan mirror orb", color: [0.35, 0.88, 1.0], receivesShadows: true, receivesAmbientOcclusion: true, reflective: true, reflectionStrength: 0.5, emissiveStrength: 0.2 },
  { id: 2, label: "violet structure", color: [0.84, 0.48, 1.0], receivesShadows: true, receivesAmbientOcclusion: true },
  { id: 3, label: "amber ring", color: [1.0, 0.74, 0.36], receivesShadows: true, receivesAmbientOcclusion: true, reflective: true, reflectionStrength: 0.72, emissiveStrength: 0.16 },
  { id: 4, label: "glass seed", color: [0.62, 1.0, 0.58], receivesShadows: false, receivesAmbientOcclusion: false, refractive: true, refractionStrength: 0.58, indexOfRefraction: 1.08, emissiveStrength: 0.1 }
] as const;
