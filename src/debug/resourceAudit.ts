import type { AssetManager } from "../assets/AssetManager";
import type { RuntimeResourceOwnership } from "../assets/AssetTypes";

/** Resource-level audit entry used for logical scene-system ownership review. */
export interface ResourceAuditEntry {
  readonly assetId: string;
  readonly owner?: string;
  readonly description?: string;
  readonly sourceKind: RuntimeResourceOwnership["sourceKind"];
}

/** Summary returned by the runtime-resource ownership audit. */
export interface ResourceAuditSnapshot {
  readonly totalResources: number;
  readonly topResources: readonly string[];
  readonly warnings: readonly string[];
}

/** Collects registered logical runtime resources from the asset manager. */
export function collectResourceAuditEntries(assetManager: AssetManager): ResourceAuditEntry[] {
  return assetManager.listRuntimeResourceOwnership().map((ownership) => ({
    assetId: ownership.assetId,
    owner: ownership.owner,
    description: ownership.description,
    sourceKind: ownership.sourceKind
  }));
}

/** Audits logical runtime resource coverage. */
export function auditResourceEntries(entries: readonly ResourceAuditEntry[], maxVisible = 3): ResourceAuditSnapshot {
  const topResources = entries
    .map((entry) => entry.owner ? `${entry.assetId} ${entry.owner}` : entry.assetId)
    .sort((left, right) => left.localeCompare(right))
    .slice(0, maxVisible);

  return {
    totalResources: entries.length,
    topResources,
    warnings: [`res ${entries.length}`]
  };
}

/** Formats the runtime-resource audit snapshot for the debug HUD. */
export function formatResourceAuditSummary(audit: ResourceAuditSnapshot): string {
  if (audit.totalResources === 0) {
    return "res 0 • top none";
  }

  return `res ${audit.totalResources} • top ${audit.topResources[0] ?? "n/a"}`;
}