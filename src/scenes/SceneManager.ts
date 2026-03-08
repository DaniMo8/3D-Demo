import type { AppContext } from "../app/AppContext";
import type { QualitySettings } from "../config/quality";
import type { FrameTick } from "../core/FrameClock";
import { BaseScene } from "./BaseScene";

/** Factory signature for creating managed scenes. */
export type SceneFactory = (context: AppContext) => BaseScene;

/** Owns scene registration, activation, update forwarding, and disposal. */
export class SceneManager {
  private readonly sceneFactories = new Map<string, SceneFactory>();
  private activeScene: BaseScene | null = null;
  private activeSceneId: string | null = null;

  constructor(private readonly context: AppContext) {}

  /** Registers a scene factory under a stable name. */
  register(name: string, factory: SceneFactory): void {
    if (this.sceneFactories.has(name)) {
      throw new Error(`Scene "${name}" is already registered.`);
    }

    this.sceneFactories.set(name, factory);
  }

  /** Disposes the current scene and activates the requested one. */
  activate(name: string): BaseScene {
    const factory = this.sceneFactories.get(name);
    if (!factory) {
      throw new Error(`Scene "${name}" is not registered.`);
    }

    this.activeScene?.dispose();
    this.activeScene = factory(this.context);
    this.activeSceneId = name;
    this.activeScene.init();
    return this.activeScene;
  }

  /** Forwards per-frame updates to the active scene. */
  update(frame: FrameTick): void {
    this.activeScene?.update(frame);
  }

  /** Returns the active scene, if any. */
  getActiveScene(): BaseScene | null {
    return this.activeScene;
  }

  /** Returns the stable registered id of the active scene, if any. */
  getActiveSceneId(): string | null {
    return this.activeSceneId;
  }

  /** Returns the active scene name for diagnostics. */
  getActiveSceneName(): string {
    return this.activeScene?.name ?? "none";
  }

  /** Returns the active scene or throws if none is loaded. */
  requireActiveScene(): BaseScene {
    if (!this.activeScene) {
      throw new Error("No active scene is loaded.");
    }

    return this.activeScene;
  }

  /** Applies a quality preset to the active scene. */
  applyQuality(settings: QualitySettings): void {
    this.activeScene?.applyQuality(settings);
  }

  /** Disposes the active scene, if one exists. */
  dispose(): void {
    this.activeScene?.dispose();
    this.activeScene = null;
    this.activeSceneId = null;
  }
}
