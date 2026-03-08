import type { AssetManager } from "../assets/AssetManager";
import type { AssetPhase, TextureOwnership } from "../assets/AssetTypes";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { Scene } from "@babylonjs/core/scene";
import { formatMemoryMegabytes } from "./runtimeProfiler";

type TextureAuditSourceKind = TextureOwnership["sourceKind"];

/** Texture-level audit entry used for offender and duplicate analysis. */
export interface TextureAuditEntry {
  readonly label: string;
  readonly sourceKey: string;
  readonly className: string;
  readonly memoryBytes: number;
  readonly assetId?: string;
  readonly phase?: AssetPhase;
  readonly owner?: string;
  readonly sourceKind?: TextureAuditSourceKind;
  readonly attribution: string;
}

/** Summary returned by the Week 9 per-texture audit. */
export interface TextureAuditSnapshot {
  readonly topOffenders: readonly TextureAuditEntry[];
  readonly duplicates: readonly {
    readonly sourceKey: string;
    readonly count: number;
    readonly attributions: readonly string[];
  }[];
  readonly warnings: readonly string[];
}

type TextureLike = BaseTexture & {
  readonly url?: string | null;
};

interface InferredTextureOwnership {
  readonly assetId: string;
  readonly owner: string;
  readonly sourceKind: TextureAuditSourceKind;
  readonly sourceKey: string;
  readonly attribution: string;
}

function formatOwnershipAttribution(ownership: TextureOwnership): string {
  const phaseSuffix = ownership.phase ? `@${ownership.phase}` : "";
  const ownerSuffix = ownership.owner ? ` ${ownership.owner}` : "";
  return `${ownership.assetId}${phaseSuffix}${ownerSuffix}`;
}

function inferSceneTextureOwnership(texture: BaseTexture, className: string, candidate: TextureLike): InferredTextureOwnership | null {
  const label = texture.name || candidate.url || className;
  const normalized = `${className} ${texture.name ?? ""} ${candidate.url ?? ""}`.toLowerCase();

  if (texture.isCube || normalized.includes("probe")) {
    return {
      assetId: "scene:reflection-probe",
      owner: "reflection probe",
      sourceKind: "scene-owned",
      sourceKey: `scene:reflection-probe:${label}`,
      attribution: `scene:reflection-probe ${label}`
    };
  }

  if (normalized.includes("glow")) {
    return {
      assetId: "scene:glow-layer",
      owner: "glow layer",
      sourceKind: "scene-owned",
      sourceKey: `scene:glow-layer:${label}`,
      attribution: `scene:glow-layer ${label}`
    };
  }

  if (normalized.includes("depth")) {
    return {
      assetId: "scene:depth-map",
      owner: "depth renderer",
      sourceKind: "scene-owned",
      sourceKey: `scene:depth-map:${label}`,
      attribution: `scene:depth-map ${label}`
    };
  }

  if (normalized.includes("sdfpreview") || normalized.includes("postprocess")) {
    return {
      assetId: "scene:sdf-preview",
      owner: "SDF preview post-process",
      sourceKind: "scene-owned",
      sourceKey: `scene:sdf-preview:${label}`,
      attribution: `scene:sdf-preview ${label}`
    };
  }

  if (className === "DynamicTexture") {
    return {
      assetId: "scene:dynamic-texture",
      owner: "dynamic texture",
      sourceKind: "scene-owned",
      sourceKey: `scene:dynamic-texture:${label}`,
      attribution: `scene:dynamic-texture ${label}`
    };
  }

  if (normalized.includes("rendertarget") || normalized.includes("render target")) {
    return {
      assetId: "scene:render-target",
      owner: "render target",
      sourceKind: "scene-owned",
      sourceKey: `scene:render-target:${label}`,
      attribution: `scene:render-target ${label}`
    };
  }

  return null;
}

/** Estimates memory for a Babylon texture from its internal texture, if present. */
export function estimateTextureMemoryFromTexture(texture: Pick<BaseTexture, "isCube" | "getInternalTexture">): number {
  const internalTexture = texture.getInternalTexture();

  if (!internalTexture) {
    return 0;
  }

  const width = Math.max(internalTexture.baseWidth || internalTexture.width || 0, 1);
  const height = Math.max(internalTexture.baseHeight || internalTexture.height || 0, 1);
  const depth = Math.max(internalTexture.depth || 1, 1);
  const faceCount = texture.isCube ? 6 : 1;
  return Math.round(width * height * depth * faceCount * 4 * 1.33);
}

/** Audits a list of texture entries for largest offenders and duplicate sources. */
export function auditTextureEntries(
  entries: readonly TextureAuditEntry[],
  maxOffenders = 3
): TextureAuditSnapshot {
  const topOffenders = [...entries]
    .sort((left, right) => right.memoryBytes - left.memoryBytes)
    .slice(0, maxOffenders);

  const duplicateCounts = new Map<string, { count: number; attributions: Set<string> }>();
  for (const entry of entries) {
    if (entry.sourceKey === "generated" || entry.sourceKey === "unknown") {
      continue;
    }

    const existing = duplicateCounts.get(entry.sourceKey);
    if (existing) {
      existing.count += 1;
      existing.attributions.add(entry.attribution);
      continue;
    }

    duplicateCounts.set(entry.sourceKey, {
      count: 1,
      attributions: new Set([entry.attribution])
    });
  }

  const duplicates = [...duplicateCounts.entries()]
    .filter(([, entry]) => entry.count > 1)
    .map(([sourceKey, entry]) => ({
      sourceKey,
      count: entry.count,
      attributions: [...entry.attributions].sort()
    }))
    .sort((left, right) => right.count - left.count || left.sourceKey.localeCompare(right.sourceKey));

  const warnings: string[] = [];
  if (topOffenders.length > 0) {
    const top = topOffenders[0];
    warnings.push(`top ${top.attribution} ${formatMemoryMegabytes(top.memoryBytes)}`);
  }

  if (duplicates.length > 0) {
    const duplicate = duplicates[0];
    warnings.push(`dup ${duplicate.attributions[0] ?? duplicate.sourceKey} x${duplicate.count}`);

    const duplicateReuseHint = duplicate.sourceKey.startsWith("/assets/")
      ? `fix reuse shared asset ${duplicate.sourceKey}`
      : `fix consolidate duplicate source ${duplicate.sourceKey}`;
    warnings.push(duplicateReuseHint);
  }

  if (topOffenders.length > 0) {
    const top = topOffenders[0];
    const topOffenderHint = top.className.includes("RenderTarget") || top.sourceKind === "scene-owned"
      ? `fix lower runtime texture budget for ${top.attribution}`
      : `fix downscale or compress ${top.attribution}`;
    warnings.push(topOffenderHint);
  }

  return {
    topOffenders,
    duplicates,
    warnings
  };
}

/** Collects texture audit entries from the current Babylon scene. */
export function collectTextureAuditEntries(scene: Scene, assetManager?: AssetManager): TextureAuditEntry[] {
  return scene.textures.map((texture) => {
    const candidate = texture as TextureLike;
    const className = texture.getClassName();
    const ownership = assetManager?.getTextureOwnership(texture) ?? null;
    const inferredOwnership = ownership ? null : inferSceneTextureOwnership(texture, className, candidate);
    const sourceKey = ownership?.sourceUrl
      ?? inferredOwnership?.sourceKey
      ?? candidate.url
      ?? (className === "DynamicTexture" ? "generated" : texture.name || "unknown");
    const label = texture.name || candidate.url || className;
    const attribution = ownership
      ? formatOwnershipAttribution(ownership)
      : (inferredOwnership?.attribution ?? texture.name ?? candidate.url ?? className);

    return {
      label,
      sourceKey,
      className,
      memoryBytes: estimateTextureMemoryFromTexture(texture),
      assetId: ownership?.assetId ?? inferredOwnership?.assetId,
      phase: ownership?.phase,
      owner: ownership?.owner ?? inferredOwnership?.owner,
      sourceKind: ownership?.sourceKind ?? inferredOwnership?.sourceKind,
      attribution
    };
  });
}

/** Formats the texture-audit snapshot for the debug HUD. */
export function formatTextureAuditSummary(audit: TextureAuditSnapshot): string {
  if (audit.warnings.length === 0) {
    return "largest n/a • dup none";
  }

  if (audit.duplicates.length === 0) {
    return audit.warnings.slice(0, 2).concat("dup none").join(" • ");
  }

  return audit.warnings.slice(0, 3).join(" • ");
}