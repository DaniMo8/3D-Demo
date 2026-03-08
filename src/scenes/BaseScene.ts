import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import type { AppContext } from "../app/AppContext";
import type { QualitySettings } from "../config/quality";
import type { FrameTick } from "../core/FrameClock";
import type { SdfDebugView } from "../sdf/SdfTypes";

/** Converts the configured clear color into Babylon's `Color4` format. */
function hexToColor4(hex: string): Color4 {
  const normalized = hex.replace("#", "");
  const safeHex = normalized.length === 6 ? normalized : "10192a";
  const r = Number.parseInt(safeHex.slice(0, 2), 16) / 255;
  const g = Number.parseInt(safeHex.slice(2, 4), 16) / 255;
  const b = Number.parseInt(safeHex.slice(4, 6), 16) / 255;
  return new Color4(r, g, b, 1);
}

/** Base abstraction for prototype scenes managed by `SceneManager`. */
export abstract class BaseScene {
  readonly scene: Scene;

  protected constructor(
    protected readonly context: AppContext,
    public readonly name: string
  ) {
    this.scene = new Scene(context.renderer.engine);
    this.scene.clearColor = hexToColor4(context.config.clearColorHex);
  }

  abstract get camera(): Camera;

  /** Performs one-time scene initialization. */
  init(): void {
    this.onInit();
  }

  /** Performs per-frame scene updates. */
  update(frame: FrameTick): void {
    this.onUpdate(frame);
  }

  /** Applies a new quality preset to the scene. */
  applyQuality(settings: QualitySettings): void {
    this.onQualityChanged(settings);
  }

  /** Advances the scene-specific SDF debug view, if supported. */
  cycleSdfDebugView(): void {
    this.onCycleSdfDebugView();
  }

  /** Returns the currently active SDF debug view. */
  getSdfDebugView(): SdfDebugView {
    return this.onGetSdfDebugView();
  }

  /** Returns a short SDF-status string for the HUD. */
  getSdfSummary(): string {
    return this.onGetSdfSummary();
  }

  /** Returns a short SDF effect-state string for the HUD. */
  getSdfEffectsSummary(): string {
    return this.onGetSdfEffectsSummary();
  }

  /** Returns a short SDF material legend for the HUD. */
  getSdfMaterialLegend(): string {
    return this.onGetSdfMaterialLegend();
  }

  /** Toggles scene-owned SDF soft shadows. */
  toggleSdfShadows(): void {
    this.onToggleSdfShadows();
  }

  /** Toggles scene-owned SDF ambient occlusion. */
  toggleSdfAmbientOcclusion(): void {
    this.onToggleSdfAmbientOcclusion();
  }

  /** Toggles scene-owned SDF reflection/refraction effects. */
  toggleSdfReflections(): void {
    this.onToggleSdfReflections();
  }

  /** Returns the current interactive state for SDF effect toggles. */
  getSdfEffectToggleState(): {
    readonly shadows: boolean;
    readonly ambientOcclusion: boolean;
    readonly reflections: boolean;
    readonly shadowInteractive: boolean;
    readonly ambientOcclusionInteractive: boolean;
    readonly reflectionInteractive: boolean;
  } {
    return this.onGetSdfEffectToggleState();
  }

  /** Returns whether SDF debug-view cycling is currently meaningful. */
  isSdfDebugAvailable(): boolean {
    return this.onIsSdfDebugAvailable();
  }

  /** Disposes scene-owned resources and the Babylon scene itself. */
  dispose(): void {
    this.onDispose();
    this.scene.dispose();
  }

  protected abstract onInit(): void;
  protected abstract onUpdate(frame: FrameTick): void;
  protected onQualityChanged(settings: QualitySettings): void {
    void settings;
  }
  protected onCycleSdfDebugView(): void {}
  protected onGetSdfDebugView(): SdfDebugView {
    return "shaded";
  }
  protected onGetSdfSummary(): string {
    return "disabled";
  }
  protected onGetSdfEffectsSummary(): string {
    return "n/a";
  }
  protected onGetSdfMaterialLegend(): string {
    return "n/a";
  }
  protected onToggleSdfShadows(): void {}
  protected onToggleSdfAmbientOcclusion(): void {}
  protected onToggleSdfReflections(): void {}
  protected onGetSdfEffectToggleState(): {
    readonly shadows: boolean;
    readonly ambientOcclusion: boolean;
    readonly reflections: boolean;
    readonly shadowInteractive: boolean;
    readonly ambientOcclusionInteractive: boolean;
    readonly reflectionInteractive: boolean;
  } {
    return {
      shadows: false,
      ambientOcclusion: false,
      reflections: false,
      shadowInteractive: false,
      ambientOcclusionInteractive: false,
      reflectionInteractive: false
    };
  }
  protected onIsSdfDebugAvailable(): boolean {
    return false;
  }
  protected onDispose(): void {}
}
