import type { SceneSelection } from "../config/gameConfig";
import type { QualitySettings } from "../config/quality";
import type { DebugHudModel } from "../debug/debugHud";
import type { FrameStatsSnapshot } from "../debug/stats";
import type {
  RuntimeReportBaselineOption,
  RuntimeReportComparisonDisplayItem,
  RuntimeReportComparisonFilter
} from "../debug/runtimeReport";
import type { RuntimeCapabilities } from "../render/capabilities";
import type { SdfDebugView } from "../sdf/SdfTypes";

/** Report-panel view state shown inside the runtime HUD. */
export interface RuntimeReportPanelState {
  readonly reportBundleSummary: string;
  readonly reportHistorySummary: string;
  readonly reportComparisonSummary: string;
  readonly reportComparisonStatusSummary: string;
  readonly reportComparisonCoverageSummary: string;
  readonly reportComparisonItems: readonly RuntimeReportComparisonDisplayItem[];
  readonly reportBaselineOptions: readonly RuntimeReportBaselineOption[];
  readonly selectedReportBaselineKey: string | null;
  readonly selectedReportFilter: RuntimeReportComparisonFilter;
}

/** Inputs required to build the full debug HUD view model. */
export interface CreateDebugHudModelInput {
  readonly availableScenes: readonly SceneSelection[];
  readonly activeSceneId: SceneSelection | null;
  readonly backend: string;
  readonly requestedBackend: string;
  readonly backendProfile: string;
  readonly backendWarning: string;
  readonly startupReason: string;
  readonly activeScene: string;
  readonly assetSummary: string;
  readonly containerSummary: string;
  readonly metricsSummary: string;
  readonly performanceSummary: string;
  readonly contentSummary: string;
  readonly materialAuditSummary: string;
  readonly resourceAuditSummary: string;
  readonly textureAuditSummary: string;
  readonly benchmarkSummary: string;
  readonly reportPanel: RuntimeReportPanelState;
  readonly sdfSummary: string;
  readonly sdfEffectsSummary: string;
  readonly sdfMaterialLegend: string;
  readonly sdfDebugView: SdfDebugView;
  readonly sdfDebugAvailable: boolean;
  readonly sdfEffectToggleState: DebugHudModel["sdfEffectToggleState"];
  readonly quality: QualitySettings;
  readonly renderScale: number;
  readonly scaleMode: string;
  readonly adaptiveResolutionEnabled: boolean;
  readonly dpr: number;
  readonly capabilities: RuntimeCapabilities;
  readonly stats: FrameStatsSnapshot;
}

/** Creates the default empty report-panel state before any runtime report exists. */
export function createEmptyRuntimeReportPanelState(
  selectedReportBaselineKey: string | null,
  selectedReportFilter: RuntimeReportComparisonFilter
): RuntimeReportPanelState {
  return {
    reportBundleSummary: "no stored runs",
    reportHistorySummary: "0 histories • 0 families",
    reportComparisonSummary: "no comparable baseline/candidate pairs yet",
    reportComparisonStatusSummary: "0 reg • 0 imp • 0 neu",
    reportComparisonCoverageSummary: "0 backend • 0 quality • showing 0/0",
    reportComparisonItems: [],
    reportBaselineOptions: [],
    selectedReportBaselineKey,
    selectedReportFilter
  };
}

/** Builds the debug HUD view model from current runtime values. */
export function createDebugHudModel(input: CreateDebugHudModelInput): DebugHudModel {
  return {
    availableScenes: input.availableScenes,
    activeSceneId: input.activeSceneId,
    backend: input.backend,
    requestedBackend: input.requestedBackend,
    backendProfile: input.backendProfile,
    backendWarning: input.backendWarning,
    startupReason: input.startupReason,
    activeScene: input.activeScene,
    assetSummary: input.assetSummary,
    containerSummary: input.containerSummary,
    metricsSummary: input.metricsSummary,
    performanceSummary: input.performanceSummary,
    contentSummary: input.contentSummary,
    materialAuditSummary: input.materialAuditSummary,
    resourceAuditSummary: input.resourceAuditSummary,
    textureAuditSummary: input.textureAuditSummary,
    benchmarkSummary: input.benchmarkSummary,
    reportBundleSummary: input.reportPanel.reportBundleSummary,
    reportHistorySummary: input.reportPanel.reportHistorySummary,
    reportComparisonSummary: input.reportPanel.reportComparisonSummary,
    reportComparisonStatusSummary: input.reportPanel.reportComparisonStatusSummary,
    reportComparisonCoverageSummary: input.reportPanel.reportComparisonCoverageSummary,
    reportComparisonItems: input.reportPanel.reportComparisonItems,
    reportBaselineOptions: input.reportPanel.reportBaselineOptions,
    selectedReportBaselineKey: input.reportPanel.selectedReportBaselineKey,
    selectedReportFilter: input.reportPanel.selectedReportFilter,
    sdfSummary: input.sdfSummary,
    sdfEffectsSummary: input.sdfEffectsSummary,
    sdfMaterialLegend: input.sdfMaterialLegend,
    sdfDebugView: input.sdfDebugView,
    sdfDebugAvailable: input.sdfDebugAvailable,
    sdfEffectToggleState: input.sdfEffectToggleState,
    quality: input.quality,
    renderScale: input.renderScale,
    scaleMode: input.scaleMode,
    adaptiveResolutionEnabled: input.adaptiveResolutionEnabled,
    dpr: input.dpr,
    capabilities: input.capabilities,
    stats: input.stats
  };
}