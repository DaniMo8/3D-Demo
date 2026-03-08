import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { Scene } from "@babylonjs/core/scene";
import type { AssetManager } from "../assets/AssetManager";
import type { SceneSelection } from "../config/gameConfig";
import { CameraController } from "../camera/CameraController";
import type { BaseScene } from "../scenes/BaseScene";
import { SceneManager } from "../scenes/SceneManager";
import { LoadingOverlay } from "../ui/LoadingOverlay";

/** Lifecycle hooks used by the extracted scene/loading coordinator. */
export interface RuntimeSceneLifecycleOptions {
  readonly assets: AssetManager;
  readonly cameraController: CameraController;
  readonly loadingOverlay: LoadingOverlay;
  readonly overlayUpdateIntervalMs: number;
  readonly sceneManager: SceneManager;
  readonly getStartupPolicySummary: () => string;
  readonly isDisposed: () => boolean;
  readonly onSceneActivated: (scene: BaseScene) => void;
}

/** Owns managed-scene activation plus boot/critical/deferred preload coordination. */
export class RuntimeSceneLifecycle {
  private deferredPreloadTimer: number | null = null;
  private lastLoadingOverlayUpdateMs = -Infinity;
  private loadingStage: "boot" | "critical" | "ready" = "boot";
  private sceneActivationVersion = 0;

  constructor(private readonly options: RuntimeSceneLifecycleOptions) {}

  /** Returns a compact asset-progress string for HUD and overlay surfaces. */
  getAssetSummary(): string {
    const snapshot = this.options.assets.getSnapshot();
    return `${snapshot.ready}/${snapshot.total} ready, ${snapshot.loading} loading, ${snapshot.failed} failed`;
  }

  /** Returns a compact container-health string for HUD and overlay surfaces. */
  getContainerSummary(): string {
    const snapshot = this.options.assets.getSnapshot();

    if (snapshot.failedContainers === 0) {
      return "ok";
    }

    return `${snapshot.failedContainers} failed (${snapshot.failedContainerIds.join(", ")})`;
  }

  /** Activates a managed scene and keeps camera/profiler/preloads aligned with it. */
  async activateManagedScene(name: SceneSelection, awaitBootPreload: boolean): Promise<BaseScene> {
    if (!awaitBootPreload && this.options.sceneManager.getActiveSceneId() === name) {
      return this.options.sceneManager.requireActiveScene();
    }

    if (this.deferredPreloadTimer !== null) {
      window.clearTimeout(this.deferredPreloadTimer);
      this.deferredPreloadTimer = null;
    }

    const activationVersion = ++this.sceneActivationVersion;
    const activeScene = this.options.sceneManager.activate(name);
    this.options.onSceneActivated(activeScene);
    this.options.cameraController.attach(activeScene.camera as FreeCamera);
    this.syncSceneQueryParam(name);

    this.loadingStage = "boot";
    this.refreshLoadingOverlay(awaitBootPreload ? "Loading startup assets" : `Switching to ${name} scene`);

    const bootPreload = this.options.assets.preloadPhase("boot", activeScene.scene);
    if (awaitBootPreload) {
      await bootPreload;

      if (this.options.isDisposed() || activationVersion !== this.sceneActivationVersion) {
        return activeScene;
      }

      this.refreshLoadingOverlay("Startup assets ready");
      this.startBackgroundPreloads(activeScene.scene);
      return activeScene;
    }

    void bootPreload.then(() => {
      if (this.options.isDisposed() || activationVersion !== this.sceneActivationVersion) {
        return;
      }

      this.refreshLoadingOverlay("Scene assets ready");
      this.startBackgroundPreloads(activeScene.scene);
    }).catch((error) => {
      console.warn(`Failed to preload boot assets for scene "${name}".`, error);

      if (this.options.isDisposed() || activationVersion !== this.sceneActivationVersion) {
        return;
      }

      this.loadingStage = "ready";
      this.refreshLoadingOverlay("Scene ready with asset warnings");
      this.options.loadingOverlay.hide();
    });

    return activeScene;
  }

  /** Keeps the loading overlay synchronized with current asset state. */
  refreshLoadingOverlay(message?: string, nowMs = performance.now()): void {
    if (this.options.isDisposed()) {
      return;
    }

    if (!message && nowMs - this.lastLoadingOverlayUpdateMs < this.options.overlayUpdateIntervalMs) {
      return;
    }

    this.lastLoadingOverlayUpdateMs = nowMs;

    if (this.loadingStage === "ready") {
      this.options.loadingOverlay.update({
        title: "Scene ready",
        message: message ?? "Minimum startup content is available.",
        detail: this.getAssetSummary(),
        progress: 1
      });
      return;
    }

    const ids = [
      ...this.options.assets.listPhase("boot").map((asset) => asset.id),
      ...this.options.assets.listPhase("critical").map((asset) => asset.id)
    ];
    const completed = ids.filter((id) => {
      const status = this.options.assets.getStatus(id);
      return status === "ready" || status === "failed";
    }).length;
    const progress = ids.length === 0 ? 1 : completed / ids.length;

    this.options.loadingOverlay.show();
    this.options.loadingOverlay.update({
      title: this.loadingStage === "boot" ? "Loading boot content" : "Loading critical content",
      message: message ?? "Preparing the first interactive scene.",
      detail: `${completed}/${ids.length} blocking assets processed • ${this.getContainerSummary()} • ${this.options.getStartupPolicySummary()}`,
      progress
    });
  }

  /** Clears timers owned by the lifecycle helper. */
  dispose(): void {
    if (this.deferredPreloadTimer !== null) {
      window.clearTimeout(this.deferredPreloadTimer);
      this.deferredPreloadTimer = null;
    }
  }

  /** Starts non-blocking asset phases after the boot phase has completed. */
  private startBackgroundPreloads(scene: Scene): void {
    this.loadingStage = "critical";
    this.refreshLoadingOverlay("Loading critical assets");
    void this.preloadPhaseInBackground("critical", scene, true);

    this.deferredPreloadTimer = window.setTimeout(() => {
      void this.preloadPhaseInBackground("deferred", scene, false);
    }, 1200);
  }

  /** Runs a preload phase without blocking the render loop. */
  private async preloadPhaseInBackground(
    phase: "critical" | "deferred",
    scene: Scene,
    controlsOverlay: boolean
  ): Promise<void> {
    if (this.options.isDisposed()) {
      return;
    }

    try {
      await this.options.assets.preloadPhase(phase, scene);

      if (controlsOverlay && !this.options.isDisposed()) {
        this.loadingStage = "ready";
        this.refreshLoadingOverlay("Scene ready");
        this.options.loadingOverlay.hide();
      }
    } catch (error) {
      console.warn(`Failed to preload ${phase} assets.`, error);

      if (controlsOverlay && !this.options.isDisposed()) {
        this.loadingStage = "ready";
        this.refreshLoadingOverlay("Scene ready with asset warnings");
        this.options.loadingOverlay.hide();
      }
    }
  }

  /** Mirrors the active managed scene into the URL for easy reload/sharing. */
  private syncSceneQueryParam(scene: SceneSelection): void {
    const url = new URL(window.location.href);
    url.searchParams.set("scene", scene);
    window.history.replaceState(window.history.state, "", url);
  }
}