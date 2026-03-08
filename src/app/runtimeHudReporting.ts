import {
  createRuntimeReportBenchmarkMatrixSummary,
  createRuntimeReportHistorySummary,
  createRuntimeReportComparisonDisplay,
  filterRuntimeReportComparisons,
  formatRuntimeReportBundleSummary,
  getRuntimeReportBaselineOptions,
  getStoredRuntimeReportBundle,
  publishRuntimeReport,
  type RuntimeReport,
  type RuntimeReportComparisonFilter
} from "../debug/runtimeReport";
import type { RuntimeReportPanelState } from "./runtimeHudState";

/** Publishes a report and returns the profiling panel state needed by the HUD. */
export function publishRuntimeReportAndBuildPanelState(
  report: RuntimeReport,
  selectedReportBaselineKey: string | null,
  selectedReportFilter: RuntimeReportComparisonFilter
): RuntimeReportPanelState {
  publishRuntimeReport(report);

  const bundle = getStoredRuntimeReportBundle(selectedReportBaselineKey ?? undefined);
  const filteredComparisons = filterRuntimeReportComparisons(bundle.comparisons, selectedReportFilter);
  const comparisonDisplay = createRuntimeReportComparisonDisplay(filteredComparisons);
  const historySummary = createRuntimeReportHistorySummary(bundle);
  const benchmarkMatrixSummary = createRuntimeReportBenchmarkMatrixSummary(bundle);
  return {
    reportBundleSummary: formatRuntimeReportBundleSummary(bundle),
    reportHistorySummary: historySummary.topGroups.length > 0
      ? `${historySummary.summary} • ${benchmarkMatrixSummary.summary} • ${historySummary.topGroups.join(" • ")}`
      : `${historySummary.summary} • ${benchmarkMatrixSummary.summary}`,
    reportComparisonSummary: comparisonDisplay.summary,
    reportComparisonStatusSummary: comparisonDisplay.statusSummary,
    reportComparisonCoverageSummary: comparisonDisplay.hiddenCount > 0
      ? `${comparisonDisplay.coverageSummary} • +${comparisonDisplay.hiddenCount} more`
      : comparisonDisplay.coverageSummary,
    reportComparisonItems: comparisonDisplay.visibleItems,
    reportBaselineOptions: getRuntimeReportBaselineOptions(bundle),
    selectedReportBaselineKey,
    selectedReportFilter
  };
}