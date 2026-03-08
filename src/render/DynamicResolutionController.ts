import { RendererFacade } from "./RendererFacade";

/**
 * Small adaptive-resolution controller.
 *
 * It nudges the hardware scaling level toward a target frame-time band while
 * respecting the currently selected quality preset.
 */
export class DynamicResolutionController {
  private enabled = false;
  private minScale: number;
  private maxScale: number;
  private smoothedFrameTimeMs = 16.6;

  constructor(
    private readonly renderer: RendererFacade,
    baseScale: number,
    minScale = Math.max(0.55, baseScale - 0.25),
    maxScale = baseScale
  ) {
    this.minScale = minScale;
    this.maxScale = maxScale;
  }

  /** Returns whether adaptive resolution is currently active. */
  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Enables or disables adaptive scaling. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;

    if (!enabled) {
      this.renderer.setRenderScale(this.maxScale);
    }
  }

  /** Re-bases the controller when the user changes quality presets. */
  configureForBaseScale(
    baseScale: number,
    minScale = Math.max(0.55, baseScale - 0.25),
    maxScale = baseScale
  ): void {
    this.maxScale = maxScale;
    this.minScale = Math.min(minScale, maxScale);

    if (!this.enabled) {
      this.renderer.setRenderScale(maxScale);
    } else {
      const clamped = Math.max(this.minScale, Math.min(this.maxScale, this.renderer.renderScale));
      this.renderer.setRenderScale(clamped);
    }
  }

  /** Re-bases the controller around an explicit scale range. */
  configureForScaleRange(minScale: number, maxScale: number): void {
    this.configureForBaseScale(maxScale, minScale, maxScale);
  }

  /** Advances the controller using the latest measured frame time. */
  update(frameTimeMs: number): void {
    if (!this.enabled) {
      return;
    }

    this.smoothedFrameTimeMs = this.smoothedFrameTimeMs * 0.9 + frameTimeMs * 0.1;
    let nextScale = this.renderer.renderScale;

    if (this.smoothedFrameTimeMs > 18.5) {
      nextScale -= 0.04;
    } else if (this.smoothedFrameTimeMs < 14.5) {
      nextScale += 0.02;
    }

    nextScale = Math.max(this.minScale, Math.min(this.maxScale, nextScale));

    if (Math.abs(nextScale - this.renderer.renderScale) >= 0.01) {
      this.renderer.setRenderScale(nextScale);
    }
  }
}
