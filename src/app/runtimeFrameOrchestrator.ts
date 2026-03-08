import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { AssetManager } from "../assets/AssetManager";
import type { GameConfig, SceneSelection } from "../config/gameConfig";
import { FrameClock } from "../core/FrameClock";
import { FramePipeline } from "../core/FramePipeline";
import type { CameraController } from "../camera/CameraController";
import type { BenchmarkRunner } from "../debug/benchmarkRunner";
import {
  createBenchmarkAcceptanceSummary,
  formatBenchmarkAcceptanceSummary
} from "../debug/benchmarkRunner";
import { createContentAuditSnapshot, formatContentAuditSummary } from "../debug/contentAudit";
import type { DebugHud } from "../debug/debugHud";
import { auditMaterialEntries, collectMaterialAuditEntries, formatMaterialAuditSummary } from "../debug/materialAudit";
import { auditResourceEntries, collectResourceAuditEntries, formatResourceAuditSummary } from "../debug/resourceAudit";
import type { RuntimeReport, RuntimeReportComparisonFilter } from "../debug/runtimeReport";
import { collectSceneMetrics, formatSceneMetrics } from "../debug/sceneMetrics";
import { formatRuntimeProfilerSnapshot } from "../debug/runtimeProfiler";
import type { RuntimeProfiler } from "../debug/runtimeProfiler";
import { FrameStats, type FrameStatsSnapshot } from "../debug/stats";
import { auditTextureEntries, collectTextureAuditEntries, formatTextureAuditSummary } from "../debug/textureAudit";
import type { DynamicResolutionController } from "../render/DynamicResolutionController";
import type { EngineBootstrapResult } from "../render/createEngine";
import type { RendererFacade } from "../render/RendererFacade";
import type { BaseScene } from "../scenes/BaseScene";
import type { SceneManager } from "../scenes/SceneManager";
import { publishRuntimeReportAndBuildPanelState } from "./runtimeHudReporting";
import { createDebugHudModel, createEmptyRuntimeReportPanelState } from "./runtimeHudState";
import type { RuntimeSceneLifecycle } from "./runtimeSceneLifecycle";

/** Inputs required by the extracted per-frame runtime coordinator. */
export interface RuntimeFrameOrchestratorOptions {
  readonly assets: AssetManager;
  readonly availableScenes: readonly SceneSelection[];
  readonly benchmarkRunner: BenchmarkRunner | null;
  readonly cameraController: CameraController;
  readonly config: GameConfig;
  readonly debugHud: DebugHud | null;
  readonly dynamicResolutionController: DynamicResolutionController;
  readonly getRuntimeProfiler: () => RuntimeProfiler | null;
  readonly getRunId: () => string;
  readonly getRunLabel: () => string;
  readonly getSelectedReportBaselineKey: () => string | null;
  readonly getSelectedReportFilter: () => RuntimeReportComparisonFilter;
  readonly renderer: RendererFacade;
  readonly runtime: EngineBootstrapResult;
  readonly sceneLifecycle: RuntimeSceneLifecycle;
  readonly sceneManager: SceneManager;
}

/** Owns per-frame update/render orchestration plus HUD/report refresh. */
export class RuntimeFrameOrchestrator {
  private static readonly HUD_UPDATE_INTERVAL_MS = 200;
  private readonly stats = new FrameStats();
  private readonly frameClock = new FrameClock();
  private readonly framePipeline = new FramePipeline();
  private lastHudUpdateTimeMs = -Infinity;
  private latestRuntimeReport: RuntimeReport | null = null;

  constructor(private readonly options: RuntimeFrameOrchestratorOptions) {
    this.framePipeline.addStage({
      name: "camera",
      execute: (frame) => {
        this.options.cameraController.update(frame.deltaSeconds);
      }
    });

    this.framePipeline.addStage({
      name: "scene-update",
      execute: (frame) => {
        this.options.sceneManager.update(frame);
      }
    });

    this.framePipeline.addStage({
      name: "render",
      execute: () => {
        this.options.renderer.render(this.options.sceneManager.requireActiveScene().scene);
      }
    });
  }

  /** Returns the newest report emitted by the current runtime session. */
  getLatestRuntimeReport(): RuntimeReport | null {
    return this.latestRuntimeReport;
  }

  /** Advances one runtime frame through update, render, benchmark, and HUD stages. */
  renderFrame(): void {
    const frame = this.frameClock.tick();
    const statsSnapshot = this.stats.tick();
    this.options.dynamicResolutionController.update(statsSnapshot.frameTimeMs);
    this.framePipeline.execute(frame);

    const activeScene = this.options.sceneManager.getActiveScene();
    this.updateBenchmark(activeScene, frame.nowMs);
    this.options.sceneLifecycle.refreshLoadingOverlay(undefined, frame.nowMs);

    if (
      this.options.debugHud
      && frame.nowMs - this.lastHudUpdateTimeMs >= RuntimeFrameOrchestrator.HUD_UPDATE_INTERVAL_MS
    ) {
      this.updateDebugHud(activeScene, statsSnapshot, frame.nowMs);
      this.lastHudUpdateTimeMs = frame.nowMs;
    }
  }

  /** Samples profiler data for the automated benchmark path when present. */
  private updateBenchmark(activeScene: BaseScene | null, nowMs: number): void {
    const runtimeProfiler = this.options.getRuntimeProfiler();
    const benchmarkRunner = this.options.benchmarkRunner;

    if (!activeScene || !runtimeProfiler || !benchmarkRunner) {
      return;
    }

    const benchmarkSample = runtimeProfiler.sample(nowMs, benchmarkRunner.getSampleIntervalMs());
    const camera = activeScene.camera;
    if ("position" in camera && "rotation" in camera) {
      benchmarkRunner.update(camera as FreeCamera, nowMs, benchmarkSample);
    }
  }

  /** Rebuilds the HUD view model and publishes a fresh runtime report bundle entry. */
  private updateDebugHud(activeScene: BaseScene | null, statsSnapshot: FrameStatsSnapshot, nowMs: number): void {
    const debugHud = this.options.debugHud;
    if (!debugHud) {
      return;
    }

    const sceneMetrics = activeScene ? collectSceneMetrics(activeScene.scene) : null;
    const metricsSummary = sceneMetrics ? formatSceneMetrics(sceneMetrics) : "unavailable";
    const runtimeProfiler = this.options.getRuntimeProfiler();
    const profilerSnapshot = activeScene && runtimeProfiler
      ? runtimeProfiler.sample(nowMs, RuntimeFrameOrchestrator.HUD_UPDATE_INTERVAL_MS)
      : null;
    const performanceSummary = profilerSnapshot
      ? formatRuntimeProfilerSnapshot(profilerSnapshot)
      : "unavailable";
    const contentAudit = sceneMetrics && profilerSnapshot
      ? createContentAuditSnapshot(this.options.config.quality, sceneMetrics, profilerSnapshot)
      : null;
    const contentSummary = contentAudit
      ? formatContentAuditSummary(contentAudit)
      : "unavailable";
    const materialAudit = activeScene
      ? auditMaterialEntries(collectMaterialAuditEntries(activeScene.scene, this.options.assets))
      : null;
    const materialAuditSummary = materialAudit
      ? formatMaterialAuditSummary(materialAudit)
      : "unavailable";
    const resourceAudit = auditResourceEntries(collectResourceAuditEntries(this.options.assets));
    const resourceAuditSummary = formatResourceAuditSummary(resourceAudit);
    const textureAudit = activeScene
      ? auditTextureEntries(collectTextureAuditEntries(activeScene.scene, this.options.assets))
      : null;
    const textureAuditSummary = textureAudit
      ? formatTextureAuditSummary(textureAudit)
      : "unavailable";
    const benchmarkReport = this.options.benchmarkRunner?.getReport() ?? null;
    const benchmarkSummary = benchmarkReport
      ? formatBenchmarkAcceptanceSummary(createBenchmarkAcceptanceSummary(benchmarkReport, this.options.config.quality))
      : this.options.benchmarkRunner?.getStatus(nowMs) ?? "off";
    const sdfSummary = activeScene?.getSdfSummary() ?? "disabled";
    const sdfEffectsSummary = activeScene?.getSdfEffectsSummary() ?? "n/a";
    const sdfMaterialLegend = activeScene?.getSdfMaterialLegend() ?? "n/a";
    let reportPanel = createEmptyRuntimeReportPanelState(
      this.options.getSelectedReportBaselineKey(),
      this.options.getSelectedReportFilter()
    );
    const sdfEffectToggleState = activeScene?.getSdfEffectToggleState() ?? {
      shadows: false,
      ambientOcclusion: false,
      reflections: false,
      shadowInteractive: false,
      ambientOcclusionInteractive: false,
      reflectionInteractive: false
    };

    if (activeScene && sceneMetrics && profilerSnapshot && contentAudit && textureAudit) {
      const report = {
        generatedAt: new Date().toISOString(),
        runId: this.options.getRunId(),
        runLabel: this.options.getRunLabel(),
        backend: this.options.renderer.backend,
        requestedBackend: this.options.renderer.startupDiagnostics.preferredBackend,
        backendProfile: this.options.renderer.capabilities.featureMatrix.summary,
        quality: this.options.config.quality.tier,
        renderScale: this.options.renderer.renderScale,
        scene: this.options.sceneManager.getActiveSceneName(),
        profiler: profilerSnapshot,
        metrics: sceneMetrics,
        contentAudit,
        textureAudit,
        benchmark: benchmarkReport ?? undefined
      } satisfies RuntimeReport;

      this.latestRuntimeReport = report;
      reportPanel = publishRuntimeReportAndBuildPanelState(
        report,
        this.options.getSelectedReportBaselineKey(),
        this.options.getSelectedReportFilter()
      );
    }

    debugHud.update(createDebugHudModel({
      availableScenes: this.options.availableScenes,
      activeSceneId: (this.options.sceneManager.getActiveSceneId() as SceneSelection | null) ?? null,
      backend: this.options.renderer.backend,
      requestedBackend: this.options.renderer.startupDiagnostics.preferredBackend,
      backendProfile: this.options.renderer.capabilities.featureMatrix.summary,
      backendWarning: this.options.renderer.startupDiagnostics.warning ?? this.options.runtime.diagnostics.warning,
      startupReason: this.options.renderer.startupReason,
      activeScene: this.options.sceneManager.getActiveSceneName(),
      assetSummary: this.options.sceneLifecycle.getAssetSummary(),
      containerSummary: this.options.sceneLifecycle.getContainerSummary(),
      metricsSummary,
      performanceSummary,
      contentSummary,
      materialAuditSummary,
      resourceAuditSummary,
      textureAuditSummary,
      benchmarkSummary,
      reportPanel,
      sdfSummary,
      sdfEffectsSummary,
      sdfMaterialLegend,
      sdfDebugView: activeScene?.getSdfDebugView() ?? "shaded",
      sdfDebugAvailable: activeScene?.isSdfDebugAvailable() ?? false,
      sdfEffectToggleState,
      quality: this.options.config.quality,
      renderScale: this.options.renderer.renderScale,
      scaleMode: this.options.dynamicResolutionController.isEnabled ? "adaptive" : "fixed",
      adaptiveResolutionEnabled: this.options.dynamicResolutionController.isEnabled,
      dpr: window.devicePixelRatio,
      capabilities: this.options.renderer.capabilities,
      stats: statsSnapshot
    }));
  }
}