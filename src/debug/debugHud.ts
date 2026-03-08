import type { QualitySettings } from "../config/quality";
import type { RuntimeCapabilities } from "../render/capabilities";
import type { QualityTier } from "../config/quality";
import type { SceneSelection } from "../config/gameConfig";
import type { FrameStatsSnapshot } from "./stats";
import type { SdfDebugView } from "../sdf/SdfTypes";
import type {
  RuntimeReportBaselineOption,
  RuntimeReportComparisonDisplayItem,
  RuntimeReportComparisonFilter
} from "./runtimeReport";

/** Action callbacks exposed by the HUD control row. */
export interface DebugHudActions {
  onSelectScene?(scene: SceneSelection): void;
  onSelectReportBaseline?(key: string | null): void;
  onSelectReportFilter?(filter: RuntimeReportComparisonFilter): void;
  onNameRuntimeReportRun?(): void;
  onPruneRuntimeReportHistory?(): void;
  onBulkPruneRuntimeReportHistories?(): void;
  onTrimRuntimeReportHistories?(): void;
  onTrimRuntimeReportHistoriesPreset?(countPerFamily: number): void;
  onDownloadRuntimeReport?(): void;
  onDownloadRuntimeReportBundle?(): void;
  onImportRuntimeReportBundle?(contents: string): void;
  onClearRuntimeReportBundle?(): void;
  onSelectQuality?(tier: QualityTier): void;
  onToggleAdaptiveResolution?(): void;
  onCycleSdfDebugView?(): void;
  onToggleSdfShadows?(): void;
  onToggleSdfAmbientOcclusion?(): void;
  onToggleSdfReflections?(): void;
}

/** View model consumed by the runtime HUD. */
export interface DebugHudModel {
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
  readonly reportBundleSummary: string;
  readonly reportHistorySummary: string;
  readonly reportComparisonSummary: string;
  readonly reportComparisonStatusSummary: string;
  readonly reportComparisonCoverageSummary: string;
  readonly reportComparisonItems: readonly RuntimeReportComparisonDisplayItem[];
  readonly reportBaselineOptions: readonly RuntimeReportBaselineOption[];
  readonly selectedReportBaselineKey: string | null;
  readonly selectedReportFilter: RuntimeReportComparisonFilter;
  readonly sdfSummary: string;
  readonly sdfEffectsSummary: string;
  readonly sdfMaterialLegend: string;
  readonly sdfDebugView: SdfDebugView;
  readonly sdfDebugAvailable: boolean;
  readonly sdfEffectToggleState: {
    readonly shadows: boolean;
    readonly ambientOcclusion: boolean;
    readonly reflections: boolean;
    readonly shadowInteractive: boolean;
    readonly ambientOcclusionInteractive: boolean;
    readonly reflectionInteractive: boolean;
  };
  readonly quality: QualitySettings;
  readonly renderScale: number;
  readonly scaleMode: string;
  readonly adaptiveResolutionEnabled: boolean;
  readonly dpr: number;
  readonly capabilities: RuntimeCapabilities;
  readonly stats: FrameStatsSnapshot;
}

/** Browser-side debug HUD used for live framework diagnostics and quick controls. */
export class DebugHud {
  private readonly root: HTMLDivElement;
  private readonly values = new Map<string, HTMLElement>();
  private readonly sceneButtons = new Map<SceneSelection, HTMLButtonElement>();
  private readonly qualityButtons = new Map<QualityTier, HTMLButtonElement>();
  private reportComparisonList: HTMLUListElement | null = null;
  private reportBaselineSelect: HTMLSelectElement | null = null;
  private reportFilterSelect: HTMLSelectElement | null = null;
  private reportNameButton: HTMLButtonElement | null = null;
  private reportPruneButton: HTMLButtonElement | null = null;
  private reportBulkPruneButton: HTMLButtonElement | null = null;
  private reportTrimButton: HTMLButtonElement | null = null;
  private readonly reportTrimPresetButtons = new Map<number, HTMLButtonElement>();
  private reportDownloadButton: HTMLButtonElement | null = null;
  private reportBundleDownloadButton: HTMLButtonElement | null = null;
  private reportBundleImportButton: HTMLButtonElement | null = null;
  private reportClearButton: HTMLButtonElement | null = null;
  private reportFileInput: HTMLInputElement | null = null;
  private adaptiveButton: HTMLButtonElement | null = null;
  private sdfDebugButton: HTMLButtonElement | null = null;
  private sdfShadowButton: HTMLButtonElement | null = null;
  private sdfAoButton: HTMLButtonElement | null = null;
  private sdfReflectionButton: HTMLButtonElement | null = null;

  constructor(parent: HTMLElement, actions?: DebugHudActions) {
    this.root = document.createElement("div");
    this.root.className = "debug-hud";
    this.root.innerHTML = `
      <h1>Temple Rift dev panel</h1>
      <div class="debug-hud__controls">
        <button type="button" data-scene="gameplay">Gameplay</button>
        <button type="button" data-scene="test">Test</button>
        <button type="button" data-quality="low">Low</button>
        <button type="button" data-quality="medium">Medium</button>
        <button type="button" data-quality="high">High</button>
        <button type="button" data-action="adaptive">Adaptive off</button>
        <button type="button" data-action="sdf-debug">SDF: shaded</button>
        <button type="button" data-action="sdf-shadow">Shadow</button>
        <button type="button" data-action="sdf-ao">AO</button>
        <button type="button" data-action="sdf-reflection">Refl/Refr</button>
      </div>
      <section class="debug-hud__reports">
        <div class="debug-hud__reports-header">
          <strong>Profiler bundle</strong>
          <div class="debug-hud__reports-selects">
            <select data-action="report-filter" aria-label="Profiler comparison filter">
              <option value="all">All comps</option>
              <option value="backend">Backend</option>
              <option value="quality">Quality</option>
              <option value="regressions">Regressions</option>
              <option value="improvements">Improvements</option>
            </select>
            <select data-action="report-baseline" aria-label="Profiler baseline"></select>
          </div>
        </div>
        <p class="debug-hud__reports-summary" data-key="report-summary"></p>
        <p class="debug-hud__reports-summary debug-hud__reports-summary--secondary" data-key="report-history-summary"></p>
        <div class="debug-hud__reports-badges">
          <span class="debug-hud__reports-badge" data-key="report-status-summary"></span>
          <span class="debug-hud__reports-badge" data-key="report-coverage-summary"></span>
        </div>
        <p class="debug-hud__reports-summary debug-hud__reports-summary--secondary" data-key="report-comparison-summary"></p>
        <ul class="debug-hud__reports-list" data-role="report-comparisons"></ul>
        <div class="debug-hud__report-actions">
          <button type="button" data-action="report-name">Name run</button>
          <button type="button" data-action="report-prune">Clear history</button>
          <button type="button" data-action="report-bulk-prune">Keep selected</button>
          <button type="button" data-action="report-trim">Trim older</button>
          <button type="button" data-action="report-trim-preset" data-trim-count="1">Keep 1</button>
          <button type="button" data-action="report-trim-preset" data-trim-count="3">Keep 3</button>
          <button type="button" data-action="report-trim-preset" data-trim-count="5">Keep 5</button>
          <button type="button" data-action="report-download">Download run</button>
          <button type="button" data-action="report-bundle-download">Download bundle</button>
          <button type="button" data-action="report-bundle-import">Import bundle</button>
          <button type="button" data-action="report-clear">Clear bundle</button>
        </div>
        <input type="file" data-action="report-file" accept="application/json,.json" hidden />
      </section>
      <dl>
        <dt>Requested</dt><dd data-key="requested"></dd>
        <dt>Backend</dt><dd data-key="backend"></dd>
        <dt>Profile</dt><dd data-key="profile"></dd>
        <dt>Warning</dt><dd data-key="warning"></dd>
        <dt>Scene</dt><dd data-key="scene"></dd>
        <dt>Assets</dt><dd data-key="assets"></dd>
        <dt>Containers</dt><dd data-key="containers"></dd>
        <dt>Metrics</dt><dd data-key="metrics"></dd>
        <dt>Perf</dt><dd data-key="perf"></dd>
        <dt>Content</dt><dd data-key="content"></dd>
        <dt>Mat</dt><dd data-key="mat-audit"></dd>
        <dt>Res</dt><dd data-key="res-audit"></dd>
        <dt>Tex</dt><dd data-key="tex-audit"></dd>
        <dt>Bench</dt><dd data-key="bench"></dd>
        <dt>SDF</dt><dd data-key="sdf"></dd>
        <dt>SDF FX</dt><dd data-key="sdf-fx"></dd>
        <dt>SDF Mat</dt><dd data-key="sdf-mat"></dd>
        <dt>Reason</dt><dd data-key="reason"></dd>
        <dt>FPS</dt><dd data-key="fps"></dd>
        <dt>Frame</dt><dd data-key="frame"></dd>
        <dt>Quality</dt><dd data-key="quality"></dd>
        <dt>Scale</dt><dd data-key="scale"></dd>
        <dt>Mode</dt><dd data-key="mode"></dd>
        <dt>DPR</dt><dd data-key="dpr"></dd>
        <dt>Compute</dt><dd data-key="compute"></dd>
      </dl>
    `;

    parent.appendChild(this.root);

    this.root.querySelectorAll<HTMLElement>("[data-key]").forEach((node) => {
      const key = node.dataset.key;
      if (key) {
        this.values.set(key, node);
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-scene]").forEach((button) => {
      const scene = button.dataset.scene as SceneSelection | undefined;
      if (!scene) {
        return;
      }

      this.sceneButtons.set(scene, button);
      button.addEventListener("click", () => actions?.onSelectScene?.(scene));
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-quality]").forEach((button) => {
      const quality = button.dataset.quality as QualityTier | undefined;
      if (!quality) {
        return;
      }

      this.qualityButtons.set(quality, button);
      button.addEventListener("click", () => actions?.onSelectQuality?.(quality));
    });

    this.reportComparisonList = this.root.querySelector<HTMLUListElement>("[data-role='report-comparisons']");
    this.reportFilterSelect = this.root.querySelector<HTMLSelectElement>("[data-action='report-filter']");
    this.reportBaselineSelect = this.root.querySelector<HTMLSelectElement>("[data-action='report-baseline']");
    this.reportNameButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-name']");
    this.reportPruneButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-prune']");
    this.reportBulkPruneButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-bulk-prune']");
    this.reportTrimButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-trim']");
    this.reportDownloadButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-download']");
    this.reportBundleDownloadButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-bundle-download']");
    this.reportBundleImportButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-bundle-import']");
    this.reportClearButton = this.root.querySelector<HTMLButtonElement>("[data-action='report-clear']");
    this.reportFileInput = this.root.querySelector<HTMLInputElement>("[data-action='report-file']");
    this.root.querySelectorAll<HTMLButtonElement>("[data-action='report-trim-preset']").forEach((button) => {
      const count = Number(button.dataset.trimCount ?? "");
      if (!Number.isFinite(count) || count < 1) {
        return;
      }

      this.reportTrimPresetButtons.set(count, button);
      button.addEventListener("click", () => actions?.onTrimRuntimeReportHistoriesPreset?.(count));
    });

    this.reportFilterSelect?.addEventListener("change", () => {
      const value = this.reportFilterSelect?.value as RuntimeReportComparisonFilter | undefined;
      actions?.onSelectReportFilter?.(value ?? "all");
    });
    this.reportBaselineSelect?.addEventListener("change", () => {
      const value = this.reportBaselineSelect?.value ?? "";
      actions?.onSelectReportBaseline?.(value || null);
    });
    this.reportNameButton?.addEventListener("click", () => actions?.onNameRuntimeReportRun?.());
    this.reportPruneButton?.addEventListener("click", () => actions?.onPruneRuntimeReportHistory?.());
    this.reportBulkPruneButton?.addEventListener("click", () => actions?.onBulkPruneRuntimeReportHistories?.());
    this.reportTrimButton?.addEventListener("click", () => actions?.onTrimRuntimeReportHistories?.());
    this.reportDownloadButton?.addEventListener("click", () => actions?.onDownloadRuntimeReport?.());
    this.reportBundleDownloadButton?.addEventListener("click", () => actions?.onDownloadRuntimeReportBundle?.());
    this.reportBundleImportButton?.addEventListener("click", () => {
      this.reportFileInput?.click();
    });
    this.reportClearButton?.addEventListener("click", () => actions?.onClearRuntimeReportBundle?.());
    this.reportFileInput?.addEventListener("change", async () => {
      const file = this.reportFileInput?.files?.[0];
      if (!file) {
        return;
      }

      try {
        const contents = await file.text();
        actions?.onImportRuntimeReportBundle?.(contents);
      } finally {
        if (this.reportFileInput) {
          this.reportFileInput.value = "";
        }
      }
    });

    this.adaptiveButton = this.root.querySelector<HTMLButtonElement>("[data-action='adaptive']");
    this.adaptiveButton?.addEventListener("click", () => actions?.onToggleAdaptiveResolution?.());

    this.sdfDebugButton = this.root.querySelector<HTMLButtonElement>("[data-action='sdf-debug']");
    this.sdfDebugButton?.addEventListener("click", () => actions?.onCycleSdfDebugView?.());

    this.sdfShadowButton = this.root.querySelector<HTMLButtonElement>("[data-action='sdf-shadow']");
    this.sdfShadowButton?.addEventListener("click", () => actions?.onToggleSdfShadows?.());

    this.sdfAoButton = this.root.querySelector<HTMLButtonElement>("[data-action='sdf-ao']");
    this.sdfAoButton?.addEventListener("click", () => actions?.onToggleSdfAmbientOcclusion?.());

    this.sdfReflectionButton = this.root.querySelector<HTMLButtonElement>("[data-action='sdf-reflection']");
    this.sdfReflectionButton?.addEventListener("click", () => actions?.onToggleSdfReflections?.());
  }

  /** Shows or hides the HUD without disposing it. */
  setVisible(visible: boolean): void {
    this.root.classList.toggle("is-hidden", !visible);
    this.root.setAttribute("aria-hidden", visible ? "false" : "true");
  }

  /** Returns whether the HUD is currently visible. */
  isVisible(): boolean {
    return !this.root.classList.contains("is-hidden");
  }

  /** Applies a fresh view model to the HUD. */
  update(model: DebugHudModel): void {
    this.sceneButtons.forEach((button, scene) => {
      const available = model.availableScenes.includes(scene);
      button.classList.toggle("is-active", scene === model.activeSceneId);
      button.disabled = !available;
    });

    this.write("requested", model.requestedBackend.toUpperCase());
    this.write("backend", model.backend.toUpperCase());
    this.write("profile", model.backendProfile);
    this.write("warning", model.backendWarning);
    this.write("scene", model.activeScene);
    this.write("assets", model.assetSummary);
    this.write("containers", model.containerSummary);
    this.write("metrics", model.metricsSummary);
    this.write("perf", model.performanceSummary);
    this.write("content", model.contentSummary);
    this.write("mat-audit", model.materialAuditSummary);
    this.write("res-audit", model.resourceAuditSummary);
    this.write("tex-audit", model.textureAuditSummary);
    this.write("bench", model.benchmarkSummary);
    this.write("report-summary", model.reportBundleSummary);
    this.write("report-history-summary", model.reportHistorySummary);
    this.write("report-status-summary", model.reportComparisonStatusSummary);
    this.write("report-coverage-summary", model.reportComparisonCoverageSummary);
    this.write("report-comparison-summary", model.reportComparisonSummary);
    this.write("sdf", model.sdfSummary);
    this.write("sdf-fx", model.sdfEffectsSummary);
    this.write("sdf-mat", model.sdfMaterialLegend);
    this.write("reason", model.startupReason);
    this.write("fps", model.stats.fps > 0 ? `${model.stats.fps.toFixed(1)} fps` : "warming up");
    this.write("frame", `${model.stats.frameTimeMs.toFixed(2)} ms`);
    this.write("quality", model.quality.tier);
    this.write("scale", `${model.renderScale.toFixed(2)}x`);
    this.write("mode", model.scaleMode);
    this.write("dpr", model.dpr.toFixed(2));
    this.write("compute", model.capabilities.supportsCompute ? "available" : "unavailable");

    this.qualityButtons.forEach((button, tier) => {
      button.classList.toggle("is-active", tier === model.quality.tier);
    });

    if (this.reportBaselineSelect) {
      const nextValue = model.selectedReportBaselineKey ?? "";
      const optionSignature = model.reportBaselineOptions
        .map((option) => `${option.groupLabel ?? ""}:${option.key}:${option.label}`)
        .join("|");
      if (this.reportBaselineSelect.dataset.signature !== optionSignature) {
        this.reportBaselineSelect.innerHTML = "";

        const autoOption = document.createElement("option");
        autoOption.value = "";
        autoOption.textContent = "Latest run";
        this.reportBaselineSelect.appendChild(autoOption);

        const groups = new Map<string, HTMLOptGroupElement>();
        for (const option of model.reportBaselineOptions) {
          const node = document.createElement("option");
          node.value = option.key;
          node.textContent = option.label;

          if (!option.groupLabel) {
            this.reportBaselineSelect.appendChild(node);
            continue;
          }

          let group = groups.get(option.groupLabel);
          if (!group) {
            group = document.createElement("optgroup");
            group.label = option.groupLabel;
            groups.set(option.groupLabel, group);
            this.reportBaselineSelect.appendChild(group);
          }

          group.appendChild(node);
        }

        this.reportBaselineSelect.dataset.signature = optionSignature;
      }

      this.reportBaselineSelect.value = nextValue;
      this.reportBaselineSelect.disabled = model.reportBaselineOptions.length === 0;
    }

    if (this.reportFilterSelect) {
      this.reportFilterSelect.value = model.selectedReportFilter;
      this.reportFilterSelect.disabled = model.reportBaselineOptions.length === 0;
    }

    if (this.reportComparisonList) {
      this.reportComparisonList.innerHTML = "";
      if (model.reportComparisonItems.length === 0) {
        const item = document.createElement("li");
        item.className = "debug-hud__reports-item debug-hud__reports-item--empty";
        item.textContent = "No comparable baseline/candidate pairs yet.";
        this.reportComparisonList.appendChild(item);
      } else {
        model.reportComparisonItems.forEach((comparison) => {
          this.reportComparisonList?.appendChild(this.createComparisonItem(comparison));
        });
      }
    }

    const reportActionsDisabled = model.reportBaselineOptions.length === 0;
    if (this.reportNameButton) {
      this.reportNameButton.disabled = false;
    }
    if (this.reportPruneButton) {
      this.reportPruneButton.disabled = reportActionsDisabled;
    }
    if (this.reportBulkPruneButton) {
      this.reportBulkPruneButton.disabled = reportActionsDisabled;
    }
    if (this.reportTrimButton) {
      this.reportTrimButton.disabled = reportActionsDisabled;
    }
    this.reportTrimPresetButtons.forEach((button) => {
      button.disabled = reportActionsDisabled;
    });
    if (this.reportDownloadButton) {
      this.reportDownloadButton.disabled = reportActionsDisabled;
    }
    if (this.reportBundleDownloadButton) {
      this.reportBundleDownloadButton.disabled = reportActionsDisabled;
    }
    if (this.reportBundleImportButton) {
      this.reportBundleImportButton.disabled = false;
    }
    if (this.reportClearButton) {
      this.reportClearButton.disabled = reportActionsDisabled;
    }

    if (this.adaptiveButton) {
      this.adaptiveButton.textContent = model.adaptiveResolutionEnabled ? "Adaptive on" : "Adaptive off";
      this.adaptiveButton.classList.toggle("is-active", model.adaptiveResolutionEnabled);
    }

    if (this.sdfDebugButton) {
      this.sdfDebugButton.textContent = model.sdfDebugAvailable ? `SDF: ${model.sdfDebugView}` : "SDF: unavailable";
      this.sdfDebugButton.classList.toggle("is-active", model.sdfDebugAvailable && model.sdfDebugView !== "shaded");
      this.sdfDebugButton.disabled = !model.sdfDebugAvailable;
    }

    if (this.sdfShadowButton) {
      this.sdfShadowButton.textContent = model.sdfEffectToggleState.shadows ? "Shadow on" : "Shadow off";
      this.sdfShadowButton.classList.toggle("is-active", model.sdfEffectToggleState.shadows);
      this.sdfShadowButton.disabled = !model.sdfEffectToggleState.shadowInteractive;
    }

    if (this.sdfAoButton) {
      this.sdfAoButton.textContent = model.sdfEffectToggleState.ambientOcclusion ? "AO on" : "AO off";
      this.sdfAoButton.classList.toggle("is-active", model.sdfEffectToggleState.ambientOcclusion);
      this.sdfAoButton.disabled = !model.sdfEffectToggleState.ambientOcclusionInteractive;
    }

    if (this.sdfReflectionButton) {
      this.sdfReflectionButton.textContent = model.sdfEffectToggleState.reflections ? "Refl on" : "Refl off";
      this.sdfReflectionButton.classList.toggle("is-active", model.sdfEffectToggleState.reflections);
      this.sdfReflectionButton.disabled = !model.sdfEffectToggleState.reflectionInteractive;
    }
  }

  /** Removes the HUD from the DOM. */
  dispose(): void {
    this.root.remove();
  }

  /** Builds a styled comparison row for the profiling report panel. */
  private createComparisonItem(comparison: RuntimeReportComparisonDisplayItem): HTMLLIElement {
    const item = document.createElement("li");
    item.className = [
      "debug-hud__reports-item",
      `debug-hud__reports-item--${comparison.status}`,
      `debug-hud__reports-item--${comparison.severity}`
    ].join(" ");

    const titleRow = document.createElement("div");
    titleRow.className = "debug-hud__reports-item-header";

    const statusChip = document.createElement("span");
    statusChip.className = [
      "debug-hud__reports-chip",
      `debug-hud__reports-chip--${comparison.status}`,
      `debug-hud__reports-chip--${comparison.severity}`
    ].join(" ");
    statusChip.textContent = comparison.status === "regressed"
      ? comparison.severity === "major" ? "Major reg" : "Regressed"
      : comparison.status === "improved"
        ? comparison.severity === "major" ? "Major imp" : "Improved"
        : "Neutral";

    const kindChip = document.createElement("span");
    kindChip.className = "debug-hud__reports-chip debug-hud__reports-chip--kind";
    kindChip.textContent = comparison.kind;

    const title = document.createElement("strong");
    title.textContent = comparison.title;

    titleRow.append(statusChip, kindChip, title);

    const detail = document.createElement("div");
    detail.className = "debug-hud__reports-item-detail";
    detail.textContent = comparison.detail;

    item.append(titleRow, detail);
    return item;
  }

  /** Writes a single field value into the definition list. */
  private write(key: string, value: string): void {
    const target = this.values.get(key);
    if (target) {
      target.textContent = value;
      target.classList.remove("accent");
      if (key === "backend") {
        target.classList.add("accent");
      } else if (key === "warning" && value !== "none") {
        target.classList.add("accent");
      }
    }
  }
}
