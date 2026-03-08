import type { QualitySettings } from "../config/quality";
import type { RuntimeProfilerSnapshot } from "./runtimeProfiler";
import type { SceneMetricsSnapshot } from "./sceneMetrics";
import { formatMemoryMegabytes } from "./runtimeProfiler";

/** Budget profile label used by the current Week 9 content-audit pass. */
export type ContentBudgetClass = "desktop" | "constrained";

/** Runtime content budget values checked by the audit pass. */
export interface ContentBudget {
  readonly label: ContentBudgetClass;
  readonly activeMeshes: number;
  readonly textures: number;
  readonly totalVertices: number;
  readonly postProcesses: number;
  readonly textureMemoryBytes: number;
  readonly jsHeapBytes?: number;
}

/** Compact result produced by the Week 9 content-audit pass. */
export interface ContentAuditSnapshot {
  readonly budget: ContentBudget;
  readonly warnings: readonly string[];
}

const DESKTOP_BUDGET: ContentBudget = {
  label: "desktop",
  activeMeshes: 250,
  textures: 128,
  totalVertices: 1_500_000,
  postProcesses: 3,
  textureMemoryBytes: 96 * 1024 * 1024,
  jsHeapBytes: 256 * 1024 * 1024
};

const CONSTRAINED_BUDGET: ContentBudget = {
  label: "constrained",
  activeMeshes: 120,
  textures: 64,
  totalVertices: 500_000,
  postProcesses: 1,
  textureMemoryBytes: 48 * 1024 * 1024,
  jsHeapBytes: 128 * 1024 * 1024
};

function formatCount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }

  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k`;
  }

  return String(value);
}

/** Returns the content budget class implied by the current quality tier. */
export function getContentBudgetForQuality(settings: QualitySettings): ContentBudget {
  return settings.tier === "low" ? CONSTRAINED_BUDGET : DESKTOP_BUDGET;
}

/** Produces content warnings from scene counts and runtime memory/profiler data. */
export function createContentAuditSnapshot(
  quality: QualitySettings,
  metrics: SceneMetricsSnapshot,
  profiler: RuntimeProfilerSnapshot
): ContentAuditSnapshot {
  const budget = getContentBudgetForQuality(quality);
  const warnings: string[] = [];

  if (metrics.activeMeshes > budget.activeMeshes) {
    warnings.push(`active ${metrics.activeMeshes}/${budget.activeMeshes}`);
  }

  if (metrics.textures > budget.textures) {
    warnings.push(`textures ${metrics.textures}/${budget.textures}`);
  }

  if (metrics.totalVertices > budget.totalVertices) {
    warnings.push(`verts ${formatCount(metrics.totalVertices)}/${formatCount(budget.totalVertices)}`);
  }

  if (metrics.postProcesses > budget.postProcesses) {
    warnings.push(`post ${metrics.postProcesses}/${budget.postProcesses}`);
  }

  if (profiler.textureMemoryBytes > budget.textureMemoryBytes) {
    warnings.push(`tex mem ${formatMemoryMegabytes(profiler.textureMemoryBytes)}/${formatMemoryMegabytes(budget.textureMemoryBytes)}`);
  }

  if (budget.jsHeapBytes !== undefined && profiler.jsHeapUsedBytes !== undefined && profiler.jsHeapUsedBytes > budget.jsHeapBytes) {
    warnings.push(`heap ${formatMemoryMegabytes(profiler.jsHeapUsedBytes)}/${formatMemoryMegabytes(budget.jsHeapBytes)}`);
  }

  return { budget, warnings };
}

/** Formats the content-audit result for the debug HUD. */
export function formatContentAuditSummary(audit: ContentAuditSnapshot): string {
  if (audit.warnings.length === 0) {
    return `${audit.budget.label} ok`;
  }

  return `${audit.budget.label} warn • ${audit.warnings.slice(0, 3).join(" • ")}`;
}