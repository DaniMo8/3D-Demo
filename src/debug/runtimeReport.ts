import type { BenchmarkReport } from "./benchmarkRunner";
import type { ContentAuditSnapshot } from "./contentAudit";
import type { SceneMetricsSnapshot } from "./sceneMetrics";
import type { RuntimeProfilerSnapshot } from "./runtimeProfiler";
import type { TextureAuditSnapshot } from "./textureAudit";

const REPORT_BUNDLE_STORAGE_KEY = "gpt-game-report-bundle";
const MAX_STORED_REPORTS = 24;

/** Combined runtime snapshot exported for Week 9 regression reporting. */
export interface RuntimeReport {
  readonly generatedAt: string;
  readonly runId?: string;
  readonly runLabel?: string;
  readonly backend: string;
  readonly requestedBackend: string;
  readonly backendProfile: string;
  readonly quality: string;
  readonly renderScale: number;
  readonly scene: string;
  readonly profiler: RuntimeProfilerSnapshot;
  readonly metrics: SceneMetricsSnapshot;
  readonly contentAudit: ContentAuditSnapshot;
  readonly textureAudit: TextureAuditSnapshot;
  readonly benchmark?: BenchmarkReport;
}

/** Stored runtime snapshot keyed by backend, quality, and benchmark mode. */
export interface RuntimeReportBundleEntry {
  readonly key: string;
  readonly variantKey: string;
  readonly runId: string;
  readonly runLabel: string;
  readonly label: string;
  readonly mode: string;
  readonly capturedAt: string;
  readonly report: RuntimeReport;
}

/** Comparison kind emitted for multi-run regression bundles. */
export type RuntimeReportComparisonKind = "backend" | "quality";

/** Visible filter options used by the profiling comparison UI. */
export type RuntimeReportComparisonFilter = "all" | "backend" | "quality" | "regressions" | "improvements";

/** Coarse status used to quickly scan comparison health. */
export type RuntimeReportComparisonStatus = "improved" | "regressed" | "neutral";

/** Candidate-minus-baseline comparison between two runtime snapshots. */
export interface RuntimeReportComparison {
  readonly kind: RuntimeReportComparisonKind;
  readonly status: RuntimeReportComparisonStatus;
  readonly baselineKey: string;
  readonly candidateKey: string;
  readonly baselineLabel: string;
  readonly candidateLabel: string;
  readonly frameTimeDeltaMs: number;
  readonly frameTimeDeltaPercent: number;
  readonly renderTimeDeltaMs: number;
  readonly renderTimeDeltaPercent: number;
  readonly drawCallsDelta: number;
  readonly drawCallsDeltaPercent: number;
  readonly textureMemoryDeltaBytes: number;
  readonly textureMemoryDeltaPercent: number;
  readonly activeMeshesDelta: number;
  readonly totalVerticesDelta: number;
  readonly contentWarningDelta: number;
  readonly textureWarningDelta: number;
  readonly duplicateSourceDelta: number;
  readonly benchmarkFrameTimeDeltaMs?: number;
  readonly benchmarkRenderTimeDeltaMs?: number;
  readonly benchmarkTextureMemoryDeltaBytes?: number;
}

/** Highlight entry used by exported bundle summaries for quick triage. */
export interface RuntimeReportBundleDiffHighlight {
  readonly label: string;
  readonly kind: RuntimeReportComparisonKind;
  readonly status: RuntimeReportComparisonStatus;
  readonly severity: RuntimeReportComparisonSeverity;
  readonly frameTimeDeltaPercent: number;
  readonly renderTimeDeltaPercent: number;
  readonly textureMemoryDeltaPercent: number;
  readonly warningDelta: number;
}

/** Aggregate diff summary stored alongside exported comparison bundles. */
export interface RuntimeReportBundleDiffSummary {
  readonly regressions: number;
  readonly improvements: number;
  readonly neutral: number;
  readonly majorRegressions: number;
  readonly majorImprovements: number;
  readonly backendComparisons: number;
  readonly qualityComparisons: number;
  readonly topRegression: RuntimeReportBundleDiffHighlight | null;
  readonly topImprovement: RuntimeReportBundleDiffHighlight | null;
}

/** Exportable bundle of the latest multi-run runtime snapshots. */
export interface RuntimeReportBundle {
  readonly generatedAt: string;
  readonly anchorKey: string | null;
  readonly entries: readonly RuntimeReportBundleEntry[];
  readonly comparisons: readonly RuntimeReportComparison[];
  readonly summary: RuntimeReportBundleDiffSummary;
}

/** Named run-history grouping derived from stored bundle entries. */
export interface RuntimeReportHistoryGroup {
  readonly runId: string;
  readonly runLabel: string;
  readonly entryCount: number;
  readonly latestCapturedAt: string;
  readonly sceneCount: number;
  readonly modeCount: number;
  readonly scenes: readonly string[];
  readonly modes: readonly string[];
}

/** Selectable baseline option surfaced by the profiling UI. */
export interface RuntimeReportBaselineOption {
  readonly key: string;
  readonly label: string;
  readonly groupLabel?: string;
}

/** Coarse severity bucket used to distinguish major vs minor comparison deltas. */
export type RuntimeReportComparisonSeverity = "major" | "minor" | "neutral";

/** Structured comparison row used by richer profiling UI surfaces. */
export interface RuntimeReportComparisonDisplayItem {
  readonly title: string;
  readonly detail: string;
  readonly status: RuntimeReportComparisonStatus;
  readonly severity: RuntimeReportComparisonSeverity;
  readonly kind: RuntimeReportComparisonKind;
}

/** Compact comparison overview used by constrained UI surfaces like the HUD. */
export interface RuntimeReportComparisonDisplay {
  readonly summary: string;
  readonly statusSummary: string;
  readonly coverageSummary: string;
  readonly visibleItems: readonly RuntimeReportComparisonDisplayItem[];
  readonly hiddenCount: number;
}

/** Compact grouped-history summary used by the Week 11 profiling HUD. */
export interface RuntimeReportHistorySummary {
  readonly summary: string;
  readonly topGroups: readonly string[];
}

/** Compact coverage summary for repeatable benchmark matrix review. */
export interface RuntimeReportBenchmarkMatrixSummary {
  readonly summary: string;
  readonly coveredTargets: number;
  readonly totalTargets: number;
  readonly missingTargets: readonly string[];
}

/** Default benchmark matrix scenes expected for release-candidate checks. */
export const DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_SCENES = ["gameplay", "test"] as const;

/** Default benchmark matrix backends expected for release-candidate checks. */
export const DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_BACKENDS = ["webgpu", "webgl2"] as const;

/** Default benchmark matrix qualities expected for release-candidate checks. */
export const DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_QUALITIES = ["medium", "high"] as const;

/** Explicit thresholds used to classify runtime comparison status and severity. */
export const RUNTIME_REPORT_THRESHOLDS = {
  warningDelta: 1,
  frameTimeMinorPercent: 5,
  frameTimeMajorPercent: 12,
  renderTimeMinorPercent: 5,
  renderTimeMajorPercent: 12,
  textureMinorPercent: 8,
  textureMajorPercent: 18
} as const;

type RuntimeReportWindow = Window & {
  __GPT_GAME_REPORT__?: RuntimeReport;
  __GPT_GAME_DOWNLOAD_REPORT__?: () => RuntimeReport | null;
  __GPT_GAME_REPORTS__?: readonly RuntimeReportBundleEntry[];
  __GPT_GAME_REPORT_BUNDLE__?: RuntimeReportBundle;
  __GPT_GAME_DOWNLOAD_REPORT_BUNDLE__?: () => RuntimeReportBundle;
  __GPT_GAME_CLEAR_REPORT_BUNDLE__?: () => RuntimeReportBundle;
  __GPT_GAME_IMPORT_REPORT_BUNDLE__?: (value: string) => RuntimeReportBundle;
  __GPT_GAME_REMOVE_REPORT_HISTORY__?: (runId: string) => RuntimeReportBundle;
  __GPT_GAME_RETAIN_REPORT_HISTORIES__?: (runIds: readonly string[]) => RuntimeReportBundle;
  __GPT_GAME_TRIM_REPORT_HISTORIES__?: (countPerFamily: number) => RuntimeReportBundle;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRuntimeReport(value: unknown): value is RuntimeReport {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.generatedAt === "string"
    && (value.runId === undefined || typeof value.runId === "string")
    && (value.runLabel === undefined || typeof value.runLabel === "string")
    && typeof value.backend === "string"
    && typeof value.requestedBackend === "string"
    && typeof value.backendProfile === "string"
    && typeof value.quality === "string"
    && typeof value.renderScale === "number"
    && typeof value.scene === "string"
    && isRecord(value.profiler)
    && isRecord(value.metrics)
    && isRecord(value.contentAudit)
    && isRecord(value.textureAudit);
}

function isRuntimeReportBundleEntry(value: unknown): value is RuntimeReportBundleEntry {
  return isRecord(value)
    && typeof value.key === "string"
    && typeof value.variantKey === "string"
    && typeof value.runId === "string"
    && typeof value.runLabel === "string"
    && typeof value.label === "string"
    && typeof value.mode === "string"
    && typeof value.capturedAt === "string"
    && isRuntimeReport(value.report);
}

function toIsoLikeLabel(value: string): string {
  return value
    .replace("T", " ")
    .replace(/:\d{2}(?:\.\d+)?Z?$/, "")
    .replace(/:\d{2}$/, "");
}

function formatDefaultRunLabel(report: RuntimeReport, mode: string): string {
  return `${mode} • ${toIsoLikeLabel(report.generatedAt)}`;
}

function createRuntimeReportRunId(report: RuntimeReport): string {
  return report.runId?.trim() || `run-${slugifyLabelPart(report.generatedAt)}`;
}

function normalizeRuntimeReportBundleEntry(value: unknown): RuntimeReportBundleEntry | null {
  if (!isRecord(value) || !isRuntimeReport(value.report)) {
    return null;
  }

  const report = value.report;
  const mode = typeof value.mode === "string" ? value.mode : getReportMode(report);
  const variantKey = typeof value.variantKey === "string"
    ? value.variantKey
    : getRuntimeReportVariantKey(report);
  const runId = typeof value.runId === "string"
    ? value.runId
    : createRuntimeReportRunId(report);
  const runLabel = typeof value.runLabel === "string"
    ? value.runLabel
    : report.runLabel?.trim() || formatDefaultRunLabel(report, mode);
  const fallbackKey = report.runId
    ? `${slugifyLabelPart(runId)}__${variantKey}`
    : variantKey;

  return {
    key: typeof value.key === "string" ? value.key : fallbackKey,
    variantKey,
    runId,
    runLabel,
    label: typeof value.label === "string" ? value.label : buildEntryLabel(report, mode, runLabel),
    mode,
    capturedAt: typeof value.capturedAt === "string" ? value.capturedAt : report.generatedAt,
    report
  };
}

function extractImportableReports(value: unknown): RuntimeReport[] {
  if (isRuntimeReport(value)) {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.filter(isRuntimeReportBundleEntry).map((entry) => entry.report);
  }

  if (!isRecord(value)) {
    return [];
  }

  if (Array.isArray(value.entries)) {
    return value.entries.filter(isRuntimeReportBundleEntry).map((entry) => entry.report);
  }

  return [];
}

function mirrorRuntimeReportState(
  target: RuntimeReportWindow,
  entries: readonly RuntimeReportBundleEntry[],
  bundle: RuntimeReportBundle,
  report?: RuntimeReport
): void {
  if (report) {
    target.__GPT_GAME_REPORT__ = report;
    target.__GPT_GAME_DOWNLOAD_REPORT__ = () => {
      downloadRuntimeReport(report);
      return report;
    };
  }

  target.__GPT_GAME_REPORTS__ = entries;
  target.__GPT_GAME_REPORT_BUNDLE__ = bundle;
  target.__GPT_GAME_DOWNLOAD_REPORT_BUNDLE__ = () => {
    downloadRuntimeReportBundle(bundle);
    return bundle;
  };
  target.__GPT_GAME_CLEAR_REPORT_BUNDLE__ = () => {
    clearStoredRuntimeReportEntries();
    const emptyBundle = createRuntimeReportBundle([]);
    target.__GPT_GAME_REPORTS__ = [];
    target.__GPT_GAME_REPORT_BUNDLE__ = emptyBundle;
    return emptyBundle;
  };
  target.__GPT_GAME_IMPORT_REPORT_BUNDLE__ = (value: string) => importRuntimeReportFile(value);
  target.__GPT_GAME_REMOVE_REPORT_HISTORY__ = (runId: string) => removeRuntimeReportHistory(runId);
  target.__GPT_GAME_RETAIN_REPORT_HISTORIES__ = (runIds: readonly string[]) => retainRuntimeReportHistories(runIds);
  target.__GPT_GAME_TRIM_REPORT_HISTORIES__ = (countPerFamily: number) => trimRuntimeReportHistories(countPerFamily);
}

function slugifyLabelPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "default";
}

function getReportMode(report: RuntimeReport): string {
  return report.benchmark?.preset ?? "interactive";
}

function buildEntryLabel(
  report: RuntimeReport,
  mode: string,
  runLabel: string,
  requestedSuffix = report.requestedBackend !== report.backend
    ? ` (requested ${report.requestedBackend})`
    : ""
): string {
  return `${runLabel} • ${report.scene} • ${mode} • ${report.quality} • ${report.backend}${requestedSuffix}`;
}

function compareNumbers(candidate: number, baseline: number): number {
  return candidate - baseline;
}

function comparePercent(candidate: number, baseline: number): number {
  if (baseline === 0) {
    return candidate === 0 ? 0 : 100;
  }

  return ((candidate - baseline) / Math.abs(baseline)) * 100;
}

function formatSignedNumber(value: number, digits = 1): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}`;
}

function formatSignedInteger(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${Math.round(value)}`;
}

function formatSignedPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function hasMajorDelta(comparison: RuntimeReportComparison): boolean {
  return Math.abs(comparison.frameTimeDeltaPercent) >= RUNTIME_REPORT_THRESHOLDS.frameTimeMajorPercent
    || Math.abs(comparison.renderTimeDeltaPercent) >= RUNTIME_REPORT_THRESHOLDS.renderTimeMajorPercent
    || Math.abs(comparison.textureMemoryDeltaPercent) >= RUNTIME_REPORT_THRESHOLDS.textureMajorPercent
    || Math.abs(comparison.contentWarningDelta + comparison.textureWarningDelta) >= RUNTIME_REPORT_THRESHOLDS.warningDelta;
}

function getComparisonSeverity(comparison: RuntimeReportComparison): RuntimeReportComparisonSeverity {
  if (comparison.status === "neutral") {
    return "neutral";
  }

  return hasMajorDelta(comparison) ? "major" : "minor";
}

function getComparisonStatusPriority(status: RuntimeReportComparisonStatus): number {
  switch (status) {
    case "regressed":
      return 0;
    case "improved":
      return 1;
    default:
      return 2;
  }
}

function getComparisonSeverityScore(comparison: RuntimeReportComparison): number {
  return Math.max(
    Math.abs(comparison.frameTimeDeltaPercent),
    Math.abs(comparison.renderTimeDeltaPercent),
    Math.abs(comparison.textureMemoryDeltaPercent),
    Math.abs(comparison.drawCallsDeltaPercent)
  );
}

function createRuntimeReportBundleDiffHighlight(
  comparison: RuntimeReportComparison
): RuntimeReportBundleDiffHighlight {
  return {
    label: comparison.candidateLabel,
    kind: comparison.kind,
    status: comparison.status,
    severity: getComparisonSeverity(comparison),
    frameTimeDeltaPercent: comparison.frameTimeDeltaPercent,
    renderTimeDeltaPercent: comparison.renderTimeDeltaPercent,
    textureMemoryDeltaPercent: comparison.textureMemoryDeltaPercent,
    warningDelta: comparison.contentWarningDelta + comparison.textureWarningDelta
  };
}

function createRuntimeReportBundleDiffSummary(
  comparisons: readonly RuntimeReportComparison[]
): RuntimeReportBundleDiffSummary {
  const regressions = comparisons.filter((comparison) => comparison.status === "regressed");
  const improvements = comparisons.filter((comparison) => comparison.status === "improved");
  const backendComparisons = comparisons.filter((comparison) => comparison.kind === "backend").length;
  const qualityComparisons = comparisons.length - backendComparisons;
  const sortBySeverity = (left: RuntimeReportComparison, right: RuntimeReportComparison): number => {
    return getComparisonSeverityScore(right) - getComparisonSeverityScore(left)
      || left.kind.localeCompare(right.kind)
      || left.candidateLabel.localeCompare(right.candidateLabel);
  };

  return {
    regressions: regressions.length,
    improvements: improvements.length,
    neutral: comparisons.length - regressions.length - improvements.length,
    majorRegressions: regressions.filter((comparison) => getComparisonSeverity(comparison) === "major").length,
    majorImprovements: improvements.filter((comparison) => getComparisonSeverity(comparison) === "major").length,
    backendComparisons,
    qualityComparisons,
    topRegression: regressions.length > 0
      ? createRuntimeReportBundleDiffHighlight([...regressions].sort(sortBySeverity)[0])
      : null,
    topImprovement: improvements.length > 0
      ? createRuntimeReportBundleDiffHighlight([...improvements].sort(sortBySeverity)[0])
      : null
  };
}

function getBenchmarkAggregate(report?: BenchmarkReport): {
  readonly frameTimeMs: number;
  readonly renderTimeMs: number;
  readonly textureMemoryBytes: number;
} | null {
  if (!report) {
    return null;
  }

  const sampledPhases = report.phases.filter((phase) => phase.sampleCount > 0);
  if (sampledPhases.length === 0) {
    return null;
  }

  let totalSamples = 0;
  let totalFrameTimeMs = 0;
  let totalRenderTimeMs = 0;
  let totalTextureMemoryBytes = 0;

  for (const phase of sampledPhases) {
    totalSamples += phase.sampleCount;
    totalFrameTimeMs += phase.averageFrameTimeMs * phase.sampleCount;
    totalRenderTimeMs += phase.averageRenderTimeMs * phase.sampleCount;
    totalTextureMemoryBytes += phase.averageTextureMemoryBytes * phase.sampleCount;
  }

  if (totalSamples === 0) {
    return null;
  }

  return {
    frameTimeMs: totalFrameTimeMs / totalSamples,
    renderTimeMs: totalRenderTimeMs / totalSamples,
    textureMemoryBytes: totalTextureMemoryBytes / totalSamples
  };
}

function getRuntimeReportComparisonStatus(input: {
  readonly frameTimeDeltaPercent: number;
  readonly renderTimeDeltaPercent: number;
  readonly textureMemoryDeltaPercent: number;
  readonly contentWarningDelta: number;
  readonly textureWarningDelta: number;
}): RuntimeReportComparisonStatus {
  const warningDelta = input.contentWarningDelta + input.textureWarningDelta;

  if (
    warningDelta >= RUNTIME_REPORT_THRESHOLDS.warningDelta
    || input.frameTimeDeltaPercent >= RUNTIME_REPORT_THRESHOLDS.frameTimeMinorPercent
    || input.renderTimeDeltaPercent >= RUNTIME_REPORT_THRESHOLDS.renderTimeMinorPercent
    || input.textureMemoryDeltaPercent >= RUNTIME_REPORT_THRESHOLDS.textureMinorPercent
  ) {
    return "regressed";
  }

  if (
    warningDelta <= -RUNTIME_REPORT_THRESHOLDS.warningDelta
    || input.frameTimeDeltaPercent <= -RUNTIME_REPORT_THRESHOLDS.frameTimeMinorPercent
    || input.renderTimeDeltaPercent <= -RUNTIME_REPORT_THRESHOLDS.renderTimeMinorPercent
    || input.textureMemoryDeltaPercent <= -RUNTIME_REPORT_THRESHOLDS.textureMinorPercent
  ) {
    return "improved";
  }

  return "neutral";
}

function createRuntimeReportComparison(
  baseline: RuntimeReportBundleEntry,
  candidate: RuntimeReportBundleEntry,
  kind: RuntimeReportComparisonKind
): RuntimeReportComparison {
  const baselineBenchmark = getBenchmarkAggregate(baseline.report.benchmark);
  const candidateBenchmark = getBenchmarkAggregate(candidate.report.benchmark);
  const frameTimeDeltaMs = compareNumbers(candidate.report.profiler.frameTimeMs, baseline.report.profiler.frameTimeMs);
  const frameTimeDeltaPercent = comparePercent(candidate.report.profiler.frameTimeMs, baseline.report.profiler.frameTimeMs);
  const renderTimeDeltaMs = compareNumbers(candidate.report.profiler.renderTimeMs, baseline.report.profiler.renderTimeMs);
  const renderTimeDeltaPercent = comparePercent(candidate.report.profiler.renderTimeMs, baseline.report.profiler.renderTimeMs);
  const drawCallsDelta = compareNumbers(candidate.report.profiler.drawCalls, baseline.report.profiler.drawCalls);
  const drawCallsDeltaPercent = comparePercent(candidate.report.profiler.drawCalls, baseline.report.profiler.drawCalls);
  const textureMemoryDeltaBytes = compareNumbers(candidate.report.profiler.textureMemoryBytes, baseline.report.profiler.textureMemoryBytes);
  const textureMemoryDeltaPercent = comparePercent(candidate.report.profiler.textureMemoryBytes, baseline.report.profiler.textureMemoryBytes);
  const contentWarningDelta = compareNumbers(candidate.report.contentAudit.warnings.length, baseline.report.contentAudit.warnings.length);
  const textureWarningDelta = compareNumbers(candidate.report.textureAudit.warnings.length, baseline.report.textureAudit.warnings.length);
  const duplicateSourceDelta = compareNumbers(candidate.report.textureAudit.duplicates.length, baseline.report.textureAudit.duplicates.length);
  const status = getRuntimeReportComparisonStatus({
    frameTimeDeltaPercent,
    renderTimeDeltaPercent,
    textureMemoryDeltaPercent,
    contentWarningDelta,
    textureWarningDelta
  });

  return {
    kind,
    status,
    baselineKey: baseline.key,
    candidateKey: candidate.key,
    baselineLabel: baseline.label,
    candidateLabel: candidate.label,
    frameTimeDeltaMs,
    frameTimeDeltaPercent,
    renderTimeDeltaMs,
    renderTimeDeltaPercent,
    drawCallsDelta,
    drawCallsDeltaPercent,
    textureMemoryDeltaBytes,
    textureMemoryDeltaPercent,
    activeMeshesDelta: compareNumbers(candidate.report.metrics.activeMeshes, baseline.report.metrics.activeMeshes),
    totalVerticesDelta: compareNumbers(candidate.report.metrics.totalVertices, baseline.report.metrics.totalVertices),
    contentWarningDelta,
    textureWarningDelta,
    duplicateSourceDelta,
    benchmarkFrameTimeDeltaMs: baselineBenchmark && candidateBenchmark
      ? compareNumbers(candidateBenchmark.frameTimeMs, baselineBenchmark.frameTimeMs)
      : undefined,
    benchmarkRenderTimeDeltaMs: baselineBenchmark && candidateBenchmark
      ? compareNumbers(candidateBenchmark.renderTimeMs, baselineBenchmark.renderTimeMs)
      : undefined,
    benchmarkTextureMemoryDeltaBytes: baselineBenchmark && candidateBenchmark
      ? compareNumbers(candidateBenchmark.textureMemoryBytes, baselineBenchmark.textureMemoryBytes)
      : undefined
  };
}

function sortEntries(entries: readonly RuntimeReportBundleEntry[]): RuntimeReportBundleEntry[] {
  return [...entries].sort((left, right) => right.capturedAt.localeCompare(left.capturedAt));
}

function getComparableEntries(
  entries: readonly RuntimeReportBundleEntry[],
  anchor: RuntimeReportBundleEntry
): RuntimeReportBundleEntry[] {
  const latestByVariant = new Map<string, RuntimeReportBundleEntry>();

  for (const entry of entries) {
    if (
      entry.key === anchor.key
      || entry.variantKey === anchor.variantKey
      || entry.mode !== anchor.mode
      || entry.report.scene !== anchor.report.scene
    ) {
      continue;
    }

    if (!latestByVariant.has(entry.variantKey)) {
      latestByVariant.set(entry.variantKey, entry);
    }
  }

  return [...latestByVariant.values()];
}

function loadStoredRuntimeReportEntries(): RuntimeReportBundleEntry[] {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(REPORT_BUNDLE_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return sortEntries(parsed.map((entry) => normalizeRuntimeReportBundleEntry(entry)).filter((entry) => entry !== null))
      .slice(0, MAX_STORED_REPORTS);
  } catch {
    return [];
  }
}

function persistRuntimeReportEntries(entries: readonly RuntimeReportBundleEntry[]): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(REPORT_BUNDLE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage errors so reporting never breaks the runtime loop.
  }
}

function resolveAnchorKeyAfterEntryMutation(
  entries: readonly RuntimeReportBundleEntry[],
  preferredAnchorKey?: string | null
): string | null {
  if (entries.length === 0) {
    return null;
  }

  if (preferredAnchorKey && entries.some((entry) => entry.key === preferredAnchorKey)) {
    return preferredAnchorKey;
  }

  return entries[0]?.key ?? null;
}

function clearStoredRuntimeReportEntries(): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(REPORT_BUNDLE_STORAGE_KEY);
  } catch {
    // Ignore storage errors so reporting never breaks the runtime loop.
  }
}

function downloadJson(value: object, fileName: string): void {
  if (typeof document === "undefined") {
    return;
  }

  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Returns the stable variant key shared by comparable runtime-report families. */
export function getRuntimeReportVariantKey(report: RuntimeReport): string {
  const mode = getReportMode(report);
  return [
    slugifyLabelPart(report.scene),
    slugifyLabelPart(mode),
    slugifyLabelPart(report.quality),
    slugifyLabelPart(report.backend),
    slugifyLabelPart(report.requestedBackend),
    slugifyLabelPart(report.backendProfile)
  ].join("__");
}

/** Returns the storage key used for a specific named runtime-report run entry. */
export function getRuntimeReportKey(report: RuntimeReport): string {
  const variantKey = getRuntimeReportVariantKey(report);
  if (!report.runId?.trim()) {
    return variantKey;
  }

  return `${slugifyLabelPart(report.runId)}__${variantKey}`;
}

/** Converts a single runtime report into an exportable bundle entry. */
export function createRuntimeReportEntry(report: RuntimeReport): RuntimeReportBundleEntry {
  const mode = getReportMode(report);
  const runId = createRuntimeReportRunId(report);
  const runLabel = report.runLabel?.trim() || formatDefaultRunLabel(report, mode);
  const variantKey = getRuntimeReportVariantKey(report);

  return {
    key: getRuntimeReportKey(report),
    variantKey,
    runId,
    runLabel,
    label: buildEntryLabel(report, mode, runLabel),
    mode,
    capturedAt: report.generatedAt,
    report
  };
}

/** Upserts a report into the stored bundle entries using its run-specific storage key. */
export function upsertRuntimeReportEntry(
  entries: readonly RuntimeReportBundleEntry[],
  report: RuntimeReport,
  maxEntries = MAX_STORED_REPORTS
): RuntimeReportBundleEntry[] {
  const nextEntry = createRuntimeReportEntry(report);
  const filtered = entries.filter((entry) => entry.key !== nextEntry.key);
  return sortEntries([nextEntry, ...filtered]).slice(0, maxEntries);
}

/** Builds a comparison bundle anchored to the latest matching runtime report. */
export function createRuntimeReportBundle(
  entries: readonly RuntimeReportBundleEntry[],
  anchorKey?: string | null
): RuntimeReportBundle {
  const sortedEntries = sortEntries(entries);
  const anchor = anchorKey
    ? sortedEntries.find((entry) => entry.key === anchorKey) ?? sortedEntries[0] ?? null
    : sortedEntries[0] ?? null;
  const comparisons = anchor
    ? getComparableEntries(sortedEntries, anchor)
        .flatMap<RuntimeReportComparison>((entry) => {
          if (entry.report.quality === anchor.report.quality && entry.report.backend !== anchor.report.backend) {
            return [createRuntimeReportComparison(anchor, entry, "backend")];
          }

          if (entry.report.backend === anchor.report.backend && entry.report.quality !== anchor.report.quality) {
            return [createRuntimeReportComparison(anchor, entry, "quality")];
          }

          return [];
        })
        .sort((left, right) => left.kind.localeCompare(right.kind) || left.candidateLabel.localeCompare(right.candidateLabel))
    : [];

  return {
    generatedAt: new Date().toISOString(),
    anchorKey: anchor?.key ?? null,
    entries: sortedEntries,
    comparisons,
    summary: createRuntimeReportBundleDiffSummary(comparisons)
  };
}

/** Returns the latest persisted report entries for UI and tooling surfaces. */
export function getStoredRuntimeReportEntries(): RuntimeReportBundleEntry[] {
  return loadStoredRuntimeReportEntries();
}

/** Builds a bundle directly from persisted entries using an optional anchor override. */
export function getStoredRuntimeReportBundle(anchorKey?: string | null): RuntimeReportBundle {
  return createRuntimeReportBundle(loadStoredRuntimeReportEntries(), anchorKey);
}

/** Builds grouped history summaries so larger bundles can be browsed by run family. */
export function getRuntimeReportHistoryGroups(bundle: RuntimeReportBundle): RuntimeReportHistoryGroup[] {
  const groups = new Map<string, RuntimeReportBundleEntry[]>();

  for (const entry of bundle.entries) {
    const existing = groups.get(entry.runId);
    if (existing) {
      existing.push(entry);
    } else {
      groups.set(entry.runId, [entry]);
    }
  }

  return [...groups.entries()]
    .map<RuntimeReportHistoryGroup>(([runId, entries]) => {
      const scenes = [...new Set(entries.map((entry) => entry.report.scene))].sort();
      const modes = [...new Set(entries.map((entry) => entry.mode))].sort();

      return {
        runId,
        runLabel: entries[0]?.runLabel ?? runId,
        entryCount: entries.length,
        latestCapturedAt: entries[0]?.capturedAt ?? "",
        sceneCount: scenes.length,
        modeCount: modes.length,
        scenes,
        modes
      };
    })
    .sort((left, right) => right.latestCapturedAt.localeCompare(left.latestCapturedAt) || left.runLabel.localeCompare(right.runLabel));
}

/** Builds a compact grouped-history summary for the profiling HUD. */
export function createRuntimeReportHistorySummary(
  bundle: RuntimeReportBundle,
  maxVisibleGroups = 2
): RuntimeReportHistorySummary {
  if (bundle.entries.length === 0) {
    return {
      summary: "0 histories • 0 families",
      topGroups: []
    };
  }

  const groups = getRuntimeReportHistoryGroups(bundle);
  const familyCount = new Set(groups.map((group) => getRuntimeReportHistoryFamilyKey(group))).size;
  const topGroups = groups
    .slice(0, maxVisibleGroups)
    .map((group) => `${group.runLabel} • ${group.entryCount} run${group.entryCount === 1 ? "" : "s"} • ${group.scenes.join("/")} • ${group.modes.join("/")}`);

  return {
    summary: `${groups.length} histories • ${familyCount} families`,
    topGroups
  };
}

/** Builds repeatable benchmark-matrix coverage from stored benchmark runs. */
export function createRuntimeReportBenchmarkMatrixSummary(
  bundle: RuntimeReportBundle,
  scenes: readonly string[] = DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_SCENES,
  backends: readonly string[] = DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_BACKENDS,
  qualities: readonly string[] = DEFAULT_RUNTIME_REPORT_BENCHMARK_MATRIX_QUALITIES
): RuntimeReportBenchmarkMatrixSummary {
  const targets = scenes.flatMap((scene) => backends.flatMap((backend) => qualities.map((quality) => `${scene}/${backend}/${quality}`)));
  if (targets.length === 0) {
    return {
      summary: "matrix n/a",
      coveredTargets: 0,
      totalTargets: 0,
      missingTargets: []
    };
  }

  const completedTargets = new Set(
    bundle.entries
      .filter((entry) => Boolean(entry.report.benchmark))
      .map((entry) => `${entry.report.scene}/${entry.report.backend}/${entry.report.quality}`)
  );
  const coveredTargets = targets.filter((target) => completedTargets.has(target));
  const missingTargets = targets.filter((target) => !completedTargets.has(target));
  const benchmarkRunCount = bundle.entries.filter((entry) => Boolean(entry.report.benchmark)).length;
  const nextTargets = missingTargets.slice(0, 2).join(" • ");

  return {
    summary: missingTargets.length > 0
      ? `matrix ${coveredTargets.length}/${targets.length} • ${benchmarkRunCount} bench runs • next ${nextTargets}`
      : `matrix ${coveredTargets.length}/${targets.length} • ${benchmarkRunCount} bench runs • complete`,
    coveredTargets: coveredTargets.length,
    totalTargets: targets.length,
    missingTargets
  };
}

function getRuntimeReportHistoryFamilyKey(group: RuntimeReportHistoryGroup): string {
  return `${group.scenes.join("+")}__${group.modes.join("+")}`;
}

/** Builds visible baseline options for the profiling comparison UI. */
export function getRuntimeReportBaselineOptions(bundle: RuntimeReportBundle): RuntimeReportBaselineOption[] {
  const groups = getRuntimeReportHistoryGroups(bundle);
  const groupLabels = new Map(groups.map((group) => {
    const detail = `${group.entryCount} run${group.entryCount === 1 ? "" : "s"} • ${group.sceneCount} scene${group.sceneCount === 1 ? "" : "s"} • ${group.modeCount} mode${group.modeCount === 1 ? "" : "s"}`;
    return [group.runId, `${group.runLabel} • ${detail}`] as const;
  }));

  return bundle.entries.map((entry) => ({
    key: entry.key,
    label: entry.key === bundle.anchorKey ? `${entry.label} • anchor` : entry.label,
    groupLabel: groupLabels.get(entry.runId) ?? entry.runLabel
  }));
}

/** Filters visible comparisons for the profiling UI. */
export function filterRuntimeReportComparisons(
  comparisons: readonly RuntimeReportComparison[],
  filter: RuntimeReportComparisonFilter
): RuntimeReportComparison[] {
  switch (filter) {
    case "backend":
      return comparisons.filter((comparison) => comparison.kind === "backend");
    case "quality":
      return comparisons.filter((comparison) => comparison.kind === "quality");
    case "regressions":
      return comparisons.filter((comparison) => comparison.status === "regressed");
    case "improvements":
      return comparisons.filter((comparison) => comparison.status === "improved");
    default:
      return [...comparisons];
  }
}

/** Formats a compact summary for the first-class profiling panel. */
export function formatRuntimeReportBundleSummary(bundle: RuntimeReportBundle): string {
  if (bundle.entries.length === 0) {
    return "no stored runs";
  }

  const anchor = bundle.anchorKey
    ? bundle.entries.find((entry) => entry.key === bundle.anchorKey) ?? bundle.entries[0]
    : bundle.entries[0];
  const topRegression = bundle.summary.topRegression
    ? ` • top reg ${bundle.summary.topRegression.kind}/${bundle.summary.topRegression.label}`
    : "";
  const historyCount = new Set(bundle.entries.map((entry) => entry.runId)).size;
  const benchmarkMatrix = createRuntimeReportBenchmarkMatrixSummary(bundle).summary;

  return `${bundle.entries.length} runs • ${historyCount} histories • ${bundle.comparisons.length} comps • ${bundle.summary.backendComparisons} backend • ${bundle.summary.qualityComparisons} quality • ${benchmarkMatrix} • ${bundle.summary.majorRegressions} major reg • ${bundle.summary.majorImprovements} major imp • anchor ${anchor?.runLabel ?? "n/a"}/${anchor?.report.scene ?? "n/a"}/${anchor?.report.quality ?? "n/a"}/${anchor?.report.backend ?? "n/a"}${topRegression}`;
}

/** Formats a single comparison into a readable regression/progress line. */
export function formatRuntimeReportComparisonSummary(comparison: RuntimeReportComparison): string {
  const statusLabel = comparison.status === "regressed"
    ? "REG"
    : comparison.status === "improved"
      ? "IMP"
      : "NEU";

  return [
    `[${statusLabel}] ${comparison.kind} vs ${comparison.candidateLabel}`,
    `frame ${formatSignedNumber(comparison.frameTimeDeltaMs, 2)} ms (${formatSignedPercent(comparison.frameTimeDeltaPercent)})`,
    `render ${formatSignedNumber(comparison.renderTimeDeltaMs, 2)} ms (${formatSignedPercent(comparison.renderTimeDeltaPercent)})`,
    `draw ${formatSignedInteger(comparison.drawCallsDelta)} (${formatSignedPercent(comparison.drawCallsDeltaPercent)})`,
    `tex ${formatSignedInteger(Math.round(comparison.textureMemoryDeltaBytes / (1024 * 1024)))} MB (${formatSignedPercent(comparison.textureMemoryDeltaPercent)})`,
    `warn ${formatSignedInteger(comparison.contentWarningDelta + comparison.textureWarningDelta)}`
  ].join(" • ");
}

/** Builds a structured display item for richer profiling surfaces. */
export function createRuntimeReportComparisonDisplayItem(
  comparison: RuntimeReportComparison
): RuntimeReportComparisonDisplayItem {
  const severity = getComparisonSeverity(comparison);

  return {
    title: `${comparison.kind} • ${comparison.candidateLabel}`,
    detail: [
      `frame ${formatSignedNumber(comparison.frameTimeDeltaMs, 2)} ms (${formatSignedPercent(comparison.frameTimeDeltaPercent)})`,
      `render ${formatSignedNumber(comparison.renderTimeDeltaMs, 2)} ms (${formatSignedPercent(comparison.renderTimeDeltaPercent)})`,
      `draw ${formatSignedInteger(comparison.drawCallsDelta)}`,
      `tex ${formatSignedInteger(Math.round(comparison.textureMemoryDeltaBytes / (1024 * 1024)))} MB`,
      `warn ${formatSignedInteger(comparison.contentWarningDelta + comparison.textureWarningDelta)}`
    ].join(" • "),
    status: comparison.status,
    severity,
    kind: comparison.kind
  };
}

/** Builds a compact display model for comparison-heavy UI surfaces. */
export function createRuntimeReportComparisonDisplay(
  comparisons: readonly RuntimeReportComparison[],
  maxVisible = 4
): RuntimeReportComparisonDisplay {
  if (comparisons.length === 0) {
    return {
      summary: "no comparable baseline/candidate pairs yet",
      statusSummary: "0 reg • 0 imp • 0 neu",
      coverageSummary: "0 backend • 0 quality • showing 0/0",
      visibleItems: [],
      hiddenCount: 0
    };
  }

  const regressions = comparisons.filter((comparison) => comparison.status === "regressed").length;
  const improvements = comparisons.filter((comparison) => comparison.status === "improved").length;
  const neutral = comparisons.length - regressions - improvements;
  const backend = comparisons.filter((comparison) => comparison.kind === "backend").length;
  const quality = comparisons.length - backend;
  const sorted = [...comparisons].sort((left, right) => {
    return getComparisonStatusPriority(left.status) - getComparisonStatusPriority(right.status)
      || getComparisonSeverityScore(right) - getComparisonSeverityScore(left)
      || left.kind.localeCompare(right.kind)
      || left.candidateLabel.localeCompare(right.candidateLabel);
  });
  const visibleComparisons = sorted.slice(0, maxVisible);
  const hiddenCount = Math.max(0, comparisons.length - visibleComparisons.length);

  return {
    summary: `${comparisons.length} comps • ${regressions} reg • ${improvements} imp • ${neutral} neu`,
    statusSummary: `${regressions} reg • ${improvements} imp • ${neutral} neu`,
    coverageSummary: `${backend} backend • ${quality} quality • showing ${visibleComparisons.length}/${comparisons.length}`,
    visibleItems: visibleComparisons.map((comparison) => createRuntimeReportComparisonDisplayItem(comparison)),
    hiddenCount
  };
}

/** Imports saved runtime report JSON and merges it into persisted bundle history. */
export function importRuntimeReportFile(value: string): RuntimeReportBundle {
  const parsed = JSON.parse(value) as unknown;
  const reports = extractImportableReports(parsed);

  if (reports.length === 0) {
    throw new Error("Imported file did not contain a runtime report or report bundle.");
  }

  const entries = reports.reduce<RuntimeReportBundleEntry[]>((nextEntries, report) => {
    return upsertRuntimeReportEntry(nextEntries, report);
  }, loadStoredRuntimeReportEntries());
  const anchorReport = reports[0] ?? null;
  const bundle = createRuntimeReportBundle(entries, anchorReport ? createRuntimeReportEntry(anchorReport).key : undefined);

  persistRuntimeReportEntries(entries);

  if (typeof window !== "undefined") {
    mirrorRuntimeReportState(window as RuntimeReportWindow, entries, bundle, anchorReport ?? undefined);
  }

  return bundle;
}

/** Writes the latest runtime report to the browser window for inspection. */
export function publishRuntimeReport(report: RuntimeReport): void {
  if (typeof window === "undefined") {
    return;
  }

  const target = window as RuntimeReportWindow;
  const entries = upsertRuntimeReportEntry(loadStoredRuntimeReportEntries(), report);
  const bundle = createRuntimeReportBundle(entries, createRuntimeReportEntry(report).key);

  persistRuntimeReportEntries(entries);
  mirrorRuntimeReportState(target, entries, bundle, report);
}

/** Clears persisted runtime report history and mirrors the empty state to the browser window. */
export function clearRuntimeReportBundle(): RuntimeReportBundle {
  clearStoredRuntimeReportEntries();

  const emptyBundle = createRuntimeReportBundle([]);
  if (typeof window !== "undefined") {
    const target = window as RuntimeReportWindow;
    target.__GPT_GAME_REPORTS__ = [];
    target.__GPT_GAME_REPORT_BUNDLE__ = emptyBundle;
  }

  return emptyBundle;
}

/** Removes all stored entries associated with a named run history and returns the next bundle state. */
export function removeRuntimeReportHistory(runId: string, preferredAnchorKey?: string | null): RuntimeReportBundle {
  const entries = loadStoredRuntimeReportEntries().filter((entry) => entry.runId !== runId);
  const anchorKey = resolveAnchorKeyAfterEntryMutation(entries, preferredAnchorKey);
  const bundle = createRuntimeReportBundle(entries, anchorKey);

  persistRuntimeReportEntries(entries);

  if (typeof window !== "undefined") {
    mirrorRuntimeReportState(window as RuntimeReportWindow, entries, bundle);
  }

  return bundle;
}

/** Retains only the specified run histories and removes all others in one bulk-prune action. */
export function retainRuntimeReportHistories(
  runIds: readonly string[],
  preferredAnchorKey?: string | null
): RuntimeReportBundle {
  const retain = new Set(runIds);
  const entries = loadStoredRuntimeReportEntries().filter((entry) => retain.has(entry.runId));
  const anchorKey = resolveAnchorKeyAfterEntryMutation(entries, preferredAnchorKey);
  const bundle = createRuntimeReportBundle(entries, anchorKey);

  persistRuntimeReportEntries(entries);

  if (typeof window !== "undefined") {
    mirrorRuntimeReportState(window as RuntimeReportWindow, entries, bundle);
  }

  return bundle;
}

/** Keeps the latest N named histories per scene/mode family and removes older histories. */
export function trimRuntimeReportHistories(
  countPerFamily: number,
  preferredAnchorKey?: string | null
): RuntimeReportBundle {
  const trimmedCount = Math.max(1, Math.floor(countPerFamily));
  const entries = loadStoredRuntimeReportEntries();
  const groups = getRuntimeReportHistoryGroups(createRuntimeReportBundle(entries));
  const keptRunIds = new Set<string>();
  const keptPerFamily = new Map<string, number>();

  for (const group of groups) {
    const familyKey = getRuntimeReportHistoryFamilyKey(group);
    const count = keptPerFamily.get(familyKey) ?? 0;
    if (count >= trimmedCount) {
      continue;
    }

    keptRunIds.add(group.runId);
    keptPerFamily.set(familyKey, count + 1);
  }

  return retainRuntimeReportHistories([...keptRunIds], preferredAnchorKey);
}

/** Downloads a runtime report as a JSON file. */
export function downloadRuntimeReport(report: RuntimeReport): void {
  downloadJson(report, `gpt-game-report-${report.generatedAt.replace(/[:.]/g, "-")}.json`);
}

/** Downloads the current multi-run runtime bundle as a JSON file. */
export function downloadRuntimeReportBundle(bundle: RuntimeReportBundle): void {
  downloadJson(bundle, `gpt-game-report-bundle-${bundle.generatedAt.replace(/[:.]/g, "-")}.json`);
}