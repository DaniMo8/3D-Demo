import type { GameConfig, SceneSelection } from "../config/gameConfig";
import { RuntimeFrameOrchestrator } from "./runtimeFrameOrchestrator";
import { RuntimeSceneLifecycle } from "./runtimeSceneLifecycle";
import { createRuntimeStartupServices } from "./runtimeStartupServices";
import { CameraController } from "../camera/CameraController";
import { BenchmarkRunner } from "../debug/benchmarkRunner";
import { DebugHud } from "../debug/debugHud";
import {
  clearRuntimeReportBundle,
  downloadRuntimeReport,
  downloadRuntimeReportBundle,
  importRuntimeReportFile,
  removeRuntimeReportHistory,
  retainRuntimeReportHistories,
  trimRuntimeReportHistories,
  type RuntimeReportComparisonFilter,
  getStoredRuntimeReportBundle
} from "../debug/runtimeReport";
import { RuntimeProfiler } from "../debug/runtimeProfiler";
import { InputManager } from "../input/InputManager";
import { QUALITY_PRESETS, type QualitySettings, type QualityTier } from "../config/quality";
import { DynamicResolutionController } from "../render/DynamicResolutionController";
import { RendererFacade } from "../render/RendererFacade";
import { SceneManager } from "../scenes/SceneManager";
import { LoadingOverlay } from "../ui/LoadingOverlay";
import { ControlsOverlay } from "../ui/ControlsOverlay";

/**
 * Owns the runtime shell for the current prototype.
 *
 * Responsibilities:
 * - create and dispose shared systems
 * - activate the primary scene
 * - coordinate phased asset loading
 * - drive the frame loop and HUD updates
 */
export class App {
  private static readonly LOADING_OVERLAY_UPDATE_INTERVAL_MS = 100;
  private static readonly HUD_SCENES: readonly SceneSelection[] = ["gameplay", "test"] as const;
  private readonly root: HTMLElement;
  private readonly config: GameConfig;
  private readonly canvas: HTMLCanvasElement;
  private readonly onResize = () => {
    this.renderer?.resize();
  };
  private readonly onSelectScene = (scene: SceneSelection) => {
    void this.sceneLifecycle?.activateManagedScene(scene, false);
  };
  private readonly onSelectReportBaseline = (key: string | null) => {
    this.selectedReportBaselineKey = key;
  };
  private readonly onSelectReportFilter = (filter: RuntimeReportComparisonFilter) => {
    this.selectedReportFilter = filter;
  };
  private readonly onNameRuntimeReportRun = () => {
    const response = window.prompt("Name this profiling run", this.currentRunLabel);
    const nextLabel = response?.trim();
    if (nextLabel) {
      this.currentRunLabel = nextLabel;
    }
  };
  private readonly onPruneRuntimeReportHistory = () => {
    const bundle = getStoredRuntimeReportBundle(this.selectedReportBaselineKey);
    const anchor = bundle.anchorKey
      ? bundle.entries.find((entry) => entry.key === bundle.anchorKey) ?? bundle.entries[0] ?? null
      : bundle.entries[0] ?? null;

    if (!anchor) {
      return;
    }

    const nextBundle = removeRuntimeReportHistory(anchor.runId, this.selectedReportBaselineKey);
    this.selectedReportBaselineKey = nextBundle.anchorKey;
  };
  private readonly onBulkPruneRuntimeReportHistories = () => {
    const bundle = getStoredRuntimeReportBundle(this.selectedReportBaselineKey);
    const anchor = bundle.anchorKey
      ? bundle.entries.find((entry) => entry.key === bundle.anchorKey) ?? bundle.entries[0] ?? null
      : bundle.entries[0] ?? null;

    if (!anchor) {
      return;
    }

    const nextBundle = retainRuntimeReportHistories([anchor.runId], this.selectedReportBaselineKey);
    this.selectedReportBaselineKey = nextBundle.anchorKey;
  };
  private readonly onTrimRuntimeReportHistories = () => {
    const response = window.prompt("Keep how many recent histories per scene/mode family?", "3");
    const count = Number(response ?? "");
    if (!Number.isFinite(count) || count < 1) {
      return;
    }

    this.applyRuntimeReportTrimCount(Math.floor(count));
  };
  private readonly onTrimRuntimeReportHistoriesPreset = (countPerFamily: number) => {
    this.applyRuntimeReportTrimCount(countPerFamily);
  };
  private readonly onDownloadRuntimeReport = () => {
    const report = this.frameOrchestrator?.getLatestRuntimeReport();
    if (report) {
      downloadRuntimeReport(report);
    }
  };
  private readonly onDownloadRuntimeReportBundle = () => {
    downloadRuntimeReportBundle(getStoredRuntimeReportBundle(this.selectedReportBaselineKey));
  };
  private readonly onImportRuntimeReportBundle = (contents: string) => {
    const bundle = importRuntimeReportFile(contents);
    this.selectedReportBaselineKey = bundle.anchorKey;
  };
  private readonly onClearRuntimeReportBundle = () => {
    this.selectedReportBaselineKey = null;
    clearRuntimeReportBundle();
  };
  private readonly onSelectQuality = (tier: QualityTier) => {
    this.applyQualityPreset(QUALITY_PRESETS[tier]);
  };
  private readonly onToggleAdaptiveResolution = () => {
    const next = !this.dynamicResolutionController?.isEnabled;
    this.dynamicResolutionController?.setEnabled(Boolean(next));
  };
  private readonly onCycleSdfDebugView = () => {
    this.sceneManager?.getActiveScene()?.cycleSdfDebugView();
  };
  private readonly onToggleSdfShadows = () => {
    this.sceneManager?.getActiveScene()?.toggleSdfShadows();
  };
  private readonly onToggleSdfAmbientOcclusion = () => {
    this.sceneManager?.getActiveScene()?.toggleSdfAmbientOcclusion();
  };
  private readonly onToggleSdfReflections = () => {
    this.sceneManager?.getActiveScene()?.toggleSdfReflections();
  };
  private debugHud: DebugHud | null = null;
  private dynamicResolutionController: DynamicResolutionController | null = null;
  private frameOrchestrator: RuntimeFrameOrchestrator | null = null;
  private input: InputManager | null = null;
  private loadingOverlay: LoadingOverlay | null = null;
  private controlsOverlay: ControlsOverlay | null = null;
  private renderer: RendererFacade | null = null;
  private runtimeProfiler: RuntimeProfiler | null = null;
  private benchmarkRunner: BenchmarkRunner | null = null;
  private sceneLifecycle: RuntimeSceneLifecycle | null = null;
  private sceneManager: SceneManager | null = null;
  private cameraController: CameraController | null = null;
  private disposed = false;
  private readonly currentRunId: string;
  private currentRunLabel: string;
  private selectedReportBaselineKey: string | null = null;
  private selectedReportFilter: RuntimeReportComparisonFilter = "all";

  constructor(root: HTMLElement, config: GameConfig) {
    this.root = root;
    this.config = config;
    this.canvas = document.createElement("canvas");
    this.canvas.id = "renderCanvas";
    this.canvas.tabIndex = 0;
    this.root.appendChild(this.canvas);
    this.currentRunId = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    this.currentRunLabel = this.createDefaultRunLabel();
  }

  /** Initializes rendering, input, assets, scene state, and the main loop. */
  async init(): Promise<void> {
    if (this.disposed) {
      throw new Error("Cannot initialize a disposed app.");
    }

    const startup = await createRuntimeStartupServices({
      root: this.root,
      canvas: this.canvas,
      config: this.config,
      computeBackendAdjustedRenderScale: (multiplier) => this.computeBackendAdjustedRenderScale(this.config.quality, multiplier),
      computeAdaptiveResolutionFloor: (baseScale, backendFloor) => this.computeAdaptiveResolutionFloor(baseScale, backendFloor)
    });

    const { runtime, renderer, dynamicResolutionController, input, assets, loadingOverlay, sceneManager, cameraController } = startup;

    this.renderer = renderer;
    this.dynamicResolutionController = dynamicResolutionController;
    this.input = input;
    this.loadingOverlay = loadingOverlay;
    this.sceneManager = sceneManager;
    this.cameraController = cameraController;

    this.sceneLifecycle = new RuntimeSceneLifecycle({
      assets,
      cameraController,
      loadingOverlay,
      overlayUpdateIntervalMs: App.LOADING_OVERLAY_UPDATE_INTERVAL_MS,
      sceneManager,
      getStartupPolicySummary: () => this.formatStartupPolicySummary(),
      isDisposed: () => this.disposed,
      onSceneActivated: (scene) => {
        this.runtimeProfiler?.dispose();
        this.runtimeProfiler = new RuntimeProfiler(scene.scene);
      }
    });
    await this.sceneLifecycle.activateManagedScene(this.config.initialScene, true);
    this.benchmarkRunner = this.config.benchmark
      ? new BenchmarkRunner(this.config.benchmark.preset, this.config.benchmark.sampleIntervalMs)
      : null;

    this.controlsOverlay = new ControlsOverlay(this.root);

    if (this.config.debugHudEnabled) {
      this.debugHud = new DebugHud(this.root, {
        onSelectScene: this.onSelectScene,
        onSelectReportBaseline: this.onSelectReportBaseline,
        onSelectReportFilter: this.onSelectReportFilter,
        onNameRuntimeReportRun: this.onNameRuntimeReportRun,
        onPruneRuntimeReportHistory: this.onPruneRuntimeReportHistory,
        onBulkPruneRuntimeReportHistories: this.onBulkPruneRuntimeReportHistories,
        onTrimRuntimeReportHistories: this.onTrimRuntimeReportHistories,
        onTrimRuntimeReportHistoriesPreset: this.onTrimRuntimeReportHistoriesPreset,
        onDownloadRuntimeReport: this.onDownloadRuntimeReport,
        onDownloadRuntimeReportBundle: this.onDownloadRuntimeReportBundle,
        onImportRuntimeReportBundle: this.onImportRuntimeReportBundle,
        onClearRuntimeReportBundle: this.onClearRuntimeReportBundle,
        onSelectQuality: this.onSelectQuality,
        onToggleAdaptiveResolution: this.onToggleAdaptiveResolution,
        onCycleSdfDebugView: this.onCycleSdfDebugView,
        onToggleSdfShadows: this.onToggleSdfShadows,
        onToggleSdfAmbientOcclusion: this.onToggleSdfAmbientOcclusion,
        onToggleSdfReflections: this.onToggleSdfReflections
      });
      this.debugHud.setVisible(false);
    }

    this.controlsOverlay.setDevPanelVisible(this.debugHud?.isVisible() ?? false);

    const sceneLifecycle = this.sceneLifecycle;
    if (!sceneLifecycle) {
      throw new Error("Scene lifecycle failed to initialize.");
    }

    this.frameOrchestrator = new RuntimeFrameOrchestrator({
      assets,
      availableScenes: App.HUD_SCENES,
      benchmarkRunner: this.benchmarkRunner,
      cameraController,
      config: this.config,
      debugHud: this.debugHud,
      dynamicResolutionController,
      getRuntimeProfiler: () => this.runtimeProfiler,
      getRunId: () => this.currentRunId,
      getRunLabel: () => this.currentRunLabel,
      getSelectedReportBaselineKey: () => this.selectedReportBaselineKey,
      getSelectedReportFilter: () => this.selectedReportFilter,
      renderer,
      runtime,
      sceneLifecycle,
      sceneManager
    });

    renderer.engine.runRenderLoop(() => {
      this.handleGlobalHotkeys();
      this.frameOrchestrator?.renderFrame();
    });

    window.addEventListener("resize", this.onResize);

    this.canvas.focus();
  }

  /** Disposes the full runtime graph in reverse startup order. */
  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;

    window.removeEventListener("resize", this.onResize);

    this.cameraController?.detach();
    this.cameraController = null;

    this.runtimeProfiler?.dispose();
    this.runtimeProfiler = null;
    this.benchmarkRunner = null;

    this.sceneLifecycle?.dispose();
    this.sceneLifecycle = null;

    this.frameOrchestrator = null;

    this.sceneManager?.dispose();
    this.sceneManager = null;

    this.input?.dispose();
    this.input = null;

    this.debugHud?.dispose();
    this.debugHud = null;

    this.controlsOverlay?.dispose();
    this.controlsOverlay = null;

    this.loadingOverlay?.dispose();
    this.loadingOverlay = null;

    this.dynamicResolutionController = null;

    this.renderer?.dispose();
    this.renderer = null;
    if (this.canvas.parentElement === this.root) {
      this.root.removeChild(this.canvas);
    }
  }

  /** Returns a compact startup policy summary for overlay and diagnostics text. */
  private formatStartupPolicySummary(): string {
    const diagnostics = this.renderer?.startupDiagnostics;

    if (!diagnostics) {
      return "backend pending";
    }

    if (!diagnostics.fallbackUsed) {
      return `${diagnostics.actualBackend} active`;
    }

    return `${diagnostics.preferredBackend} → ${diagnostics.actualBackend} fallback`;
  }


  /** Applies a runtime quality preset to both renderer- and scene-level systems. */
  private applyQualityPreset(settings: QualitySettings): void {
    this.config.quality = settings;
    const featureMatrix = this.renderer?.capabilities.featureMatrix;
    const renderScaleMultiplier = featureMatrix?.renderScaleMultiplier ?? 1;
    const adaptiveResolutionFloor = featureMatrix?.adaptiveResolutionFloor ?? 0.55;
    const effectiveScale = this.computeBackendAdjustedRenderScale(settings, renderScaleMultiplier);
    this.renderer?.setRenderScale(effectiveScale);
    this.dynamicResolutionController?.configureForBaseScale(
      effectiveScale,
      this.computeAdaptiveResolutionFloor(effectiveScale, adaptiveResolutionFloor),
      effectiveScale
    );
    this.sceneManager?.applyQuality(settings);
  }

  /** Computes the current backend-adjusted render scale for the selected quality preset. */
  private computeBackendAdjustedRenderScale(settings: QualitySettings, multiplier: number): number {
    return Math.max(0.6, Math.min(1.2, settings.resolutionScale * multiplier));
  }

  /** Computes the minimum adaptive scale allowed by the active backend profile. */
  private computeAdaptiveResolutionFloor(baseScale: number, backendFloor: number): number {
    return Math.max(backendFloor, Math.min(baseScale, baseScale - 0.25));
  }

  /** Creates the default label attached to the current profiling run history entry. */
  private createDefaultRunLabel(): string {
    const mode = this.config.benchmark?.preset ?? "interactive";
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    return `${mode} ${stamp}`;
  }

  /** Applies a keep-latest-N-per-family trim policy and updates the selected anchor. */
  private applyRuntimeReportTrimCount(countPerFamily: number): void {
    const nextBundle = trimRuntimeReportHistories(countPerFamily, this.selectedReportBaselineKey);
    this.selectedReportBaselineKey = nextBundle.anchorKey;
  }

  /** Handles app-level hotkeys that should work regardless of the active scene. */
  private handleGlobalHotkeys(): void {
    if (!this.input?.consumeKeyPress("F3") || !this.debugHud) {
      return;
    }

    const nextVisible = !this.debugHud.isVisible();
    this.debugHud.setVisible(nextVisible);
    this.controlsOverlay?.setDevPanelVisible(nextVisible);
  }
}
