/** Primitive shapes supported by the current SDF scene encoder. */
export type SdfPrimitiveKind = "sphere" | "box" | "torus" | "plane" | "capsule" | "cylinder";
/** Axis selectors used by axis-aware primitives such as torus and cylinder. */
export type SdfAxis = "x" | "y" | "z";
/** Blend operations supported when combining SDF primitives. */
export type SdfBlendMode = "union" | "smoothUnion";
/** Debug visualizations exposed through the runtime HUD. */
export type SdfDebugView = "shaded" | "normals" | "distance" | "steps" | "material";

/** Scene-side primitive description encoded for the shader. */
export interface SdfPrimitive {
  readonly kind: SdfPrimitiveKind;
  readonly blend: SdfBlendMode;
  readonly material: number;
  readonly smoothness?: number;
  readonly position?: readonly [number, number, number];
  readonly size?: readonly [number, number, number];
  readonly radius?: number;
  readonly minorRadius?: number;
  readonly height?: number;
  readonly axis?: SdfAxis;
  readonly normal?: readonly [number, number, number];
  readonly offset?: number;
}

/** Packed primitive buffers sent to the preview shader. */
export interface EncodedSdfScene {
  readonly count: number;
  readonly meta: number[];
  readonly dataA: number[];
  readonly dataB: number[];
}

/** Packed SDF material buffer sent to the preview shader. */
export interface EncodedSdfMaterials {
  readonly colors: number[];
  readonly params: number[];
  readonly paramsB: number[];
}

const KIND_TO_ID: Record<SdfPrimitiveKind, number> = {
  sphere: 0,
  box: 1,
  torus: 2,
  plane: 3,
  capsule: 4,
  cylinder: 5
};

const AXIS_TO_ID: Record<SdfAxis, number> = {
  y: 0,
  x: 1,
  z: 2
};

const BLEND_TO_ID: Record<SdfBlendMode, number> = {
  union: 0,
  smoothUnion: 1
};

/** Encodes scene primitives into caller-provided fixed-width arrays. */
export function encodeSdfSceneToBuffers(
  primitives: readonly SdfPrimitive[],
  meta: number[],
  dataA: number[],
  dataB: number[],
  maxPrimitives = 8
): number {
  const count = Math.min(primitives.length, maxPrimitives);
  const targetLength = maxPrimitives * 4;

  meta.length = targetLength;
  dataA.length = targetLength;
  dataB.length = targetLength;

  for (let index = 0; index < count; index += 1) {
    const primitive = primitives[index];
    const baseOffset = index * 4;
    meta[baseOffset] = KIND_TO_ID[primitive.kind];
    meta[baseOffset + 1] = BLEND_TO_ID[primitive.blend];
    meta[baseOffset + 2] = primitive.material;
    meta[baseOffset + 3] = primitive.smoothness ?? 0;

    if (primitive.kind === "plane") {
      const normal = primitive.normal ?? [0, 1, 0];
      dataA[baseOffset] = normal[0];
      dataA[baseOffset + 1] = normal[1];
      dataA[baseOffset + 2] = normal[2];
      dataA[baseOffset + 3] = primitive.offset ?? 0;
      dataB[baseOffset] = 0;
      dataB[baseOffset + 1] = 0;
      dataB[baseOffset + 2] = 0;
      dataB[baseOffset + 3] = 0;
      continue;
    }

    if (primitive.kind === "capsule") {
      const position = primitive.position ?? [0, 0, 0];
      dataA[baseOffset] = position[0];
      dataA[baseOffset + 1] = position[1];
      dataA[baseOffset + 2] = position[2];
      dataA[baseOffset + 3] = primitive.radius ?? 0.5;
      dataB[baseOffset] = primitive.height ?? primitive.size?.[1] ?? 1;
      dataB[baseOffset + 1] = 0;
      dataB[baseOffset + 2] = 0;
      dataB[baseOffset + 3] = 0;
      continue;
    }

    if (primitive.kind === "cylinder") {
      const position = primitive.position ?? [0, 0, 0];
      dataA[baseOffset] = position[0];
      dataA[baseOffset + 1] = position[1];
      dataA[baseOffset + 2] = position[2];
      dataA[baseOffset + 3] = primitive.radius ?? 0.5;
      dataB[baseOffset] = primitive.height ?? primitive.size?.[1] ?? 1;
      dataB[baseOffset + 1] = AXIS_TO_ID[primitive.axis ?? "y"];
      dataB[baseOffset + 2] = 0;
      dataB[baseOffset + 3] = 0;
      continue;
    }

    const position = primitive.position ?? [0, 0, 0];
    const size = primitive.size ?? [1, 1, 1];
    dataA[baseOffset] = position[0];
    dataA[baseOffset + 1] = position[1];
    dataA[baseOffset + 2] = position[2];
    dataA[baseOffset + 3] = primitive.radius ?? size[0];
    dataB[baseOffset] = size[0];
    dataB[baseOffset + 1] = primitive.kind === "torus" ? AXIS_TO_ID[primitive.axis ?? "y"] : size[1];
    dataB[baseOffset + 2] = size[2];
    dataB[baseOffset + 3] = primitive.minorRadius ?? 0.25;
  }

  for (let index = count * 4; index < targetLength; index += 1) {
    meta[index] = 0;
    dataA[index] = 0;
    dataB[index] = 0;
  }

  return count;
}

/** Encodes a sparse material list into caller-provided fixed-width buffers. */
export function encodeSdfMaterialsToBuffers(
  materials: readonly {
    readonly id: number;
    readonly color: readonly [number, number, number];
    readonly receivesShadows?: boolean;
    readonly receivesAmbientOcclusion?: boolean;
    readonly reflective?: boolean;
    readonly reflectionStrength?: number;
    readonly refractive?: boolean;
    readonly refractionStrength?: number;
    readonly indexOfRefraction?: number;
    readonly emissiveStrength?: number;
  }[],
  colors: number[],
  params: number[],
  paramsB: number[],
  maxMaterials = 8
): void {
  const targetLength = maxMaterials * 4;
  colors.length = targetLength;
  params.length = targetLength;
  paramsB.length = targetLength;

  for (let index = 0; index < maxMaterials; index += 1) {
    const material = materials.find((entry) => entry.id === index);
    const color = material?.color ?? [1, 1, 1];
    const baseOffset = index * 4;

    colors[baseOffset] = color[0];
    colors[baseOffset + 1] = color[1];
    colors[baseOffset + 2] = color[2];
    colors[baseOffset + 3] = 1;

    params[baseOffset] = material?.receivesShadows === false ? 0 : 1;
    params[baseOffset + 1] = material?.receivesAmbientOcclusion === false ? 0 : 1;
    params[baseOffset + 2] = material?.reflective ? 1 : 0;
    params[baseOffset + 3] = material?.reflectionStrength ?? 0;

    paramsB[baseOffset] = material?.refractive ? 1 : 0;
    paramsB[baseOffset + 1] = material?.refractionStrength ?? 0;
    paramsB[baseOffset + 2] = material?.indexOfRefraction ?? 1;
    paramsB[baseOffset + 3] = material?.emissiveStrength ?? 0;
  }
}

/** Encodes scene primitives into fixed-width arrays for uniform upload. */
export function encodeSdfScene(primitives: readonly SdfPrimitive[], maxPrimitives = 8): EncodedSdfScene {
  const meta: number[] = new Array(maxPrimitives * 4).fill(0);
  const dataA: number[] = new Array(maxPrimitives * 4).fill(0);
  const dataB: number[] = new Array(maxPrimitives * 4).fill(0);
  const count = encodeSdfSceneToBuffers(primitives, meta, dataA, dataB, maxPrimitives);

  return {
    count,
    meta,
    dataA,
    dataB
  };
}

/** Encodes a sparse material list into a fixed-width color array. */
export function encodeSdfMaterials(
  materials: readonly {
    readonly id: number;
    readonly color: readonly [number, number, number];
    readonly receivesShadows?: boolean;
    readonly receivesAmbientOcclusion?: boolean;
    readonly reflective?: boolean;
    readonly reflectionStrength?: number;
    readonly refractive?: boolean;
    readonly refractionStrength?: number;
    readonly indexOfRefraction?: number;
    readonly emissiveStrength?: number;
  }[],
  maxMaterials = 8
): EncodedSdfMaterials {
  const colors: number[] = new Array(maxMaterials * 4).fill(0);
  const params: number[] = new Array(maxMaterials * 4).fill(0);
  const paramsB: number[] = new Array(maxMaterials * 4).fill(0);
  encodeSdfMaterialsToBuffers(materials, colors, params, paramsB, maxMaterials);

  return { colors, params, paramsB };
}

/** Ordered list of debug views used when cycling through the HUD control. */
export const SDF_DEBUG_VIEWS: readonly SdfDebugView[] = [
  "shaded",
  "normals",
  "distance",
  "steps",
  "material"
] as const;
