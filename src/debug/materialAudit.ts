import type { AssetManager } from "../assets/AssetManager";
import type { MaterialOwnership } from "../assets/AssetTypes";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";

/** Material-level audit entry used for ownership coverage review. */
export interface MaterialAuditEntry {
  readonly label: string;
  readonly className: string;
  readonly assetId?: string;
  readonly owner?: string;
  readonly sourceKind?: MaterialOwnership["sourceKind"];
  readonly attribution: string;
}

/** Summary returned by the material-ownership audit. */
export interface MaterialAuditSnapshot {
  readonly totalMaterials: number;
  readonly ownedMaterials: number;
  readonly unownedMaterials: number;
  readonly topUnowned: readonly string[];
  readonly warnings: readonly string[];
}

function formatMaterialOwnershipAttribution(ownership: MaterialOwnership): string {
  const ownerSuffix = ownership.owner ? ` ${ownership.owner}` : "";
  return `${ownership.assetId}${ownerSuffix}`;
}

/** Audits material ownership coverage for scene-created resources. */
export function auditMaterialEntries(
  entries: readonly MaterialAuditEntry[],
  maxUnowned = 3
): MaterialAuditSnapshot {
  const unownedLabels = entries
    .filter((entry) => !entry.assetId)
    .map((entry) => entry.label)
    .sort((left, right) => left.localeCompare(right));
  const topUnowned = unownedLabels.slice(0, maxUnowned);
  const unownedMaterials = unownedLabels.length;
  const ownedMaterials = entries.length - unownedMaterials;
  const warnings: string[] = [];

  if (entries.length === 0) {
    warnings.push("own 0/0");
  } else if (unownedMaterials === 0) {
    warnings.push(`own ${ownedMaterials}/${entries.length}`);
  } else {
    warnings.push(`own ${ownedMaterials}/${entries.length}`);
    warnings.push(`unowned ${unownedMaterials}`);
  }

  return {
    totalMaterials: entries.length,
    ownedMaterials,
    unownedMaterials,
    topUnowned,
    warnings
  };
}

/** Collects material audit entries from the current Babylon scene. */
export function collectMaterialAuditEntries(scene: Scene, assetManager?: AssetManager): MaterialAuditEntry[] {
  return scene.materials.map((material) => {
    const ownership = assetManager?.getMaterialOwnership(material as Material) ?? null;
    const label = material.name || material.id || material.getClassName();
    const attribution = ownership
      ? formatMaterialOwnershipAttribution(ownership)
      : label;

    return {
      label,
      className: material.getClassName(),
      assetId: ownership?.assetId,
      owner: ownership?.owner,
      sourceKind: ownership?.sourceKind,
      attribution
    };
  });
}

/** Formats the material-audit snapshot for the debug HUD. */
export function formatMaterialAuditSummary(audit: MaterialAuditSnapshot): string {
  if (audit.totalMaterials === 0) {
    return "own 0/0 • unowned none";
  }

  if (audit.unownedMaterials === 0) {
    return `own ${audit.ownedMaterials}/${audit.totalMaterials} • unowned none`;
  }

  return `own ${audit.ownedMaterials}/${audit.totalMaterials} • unowned ${audit.unownedMaterials} • top ${audit.topUnowned[0] ?? "n/a"}`;
}