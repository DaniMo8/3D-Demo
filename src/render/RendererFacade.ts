import type { Scene } from "@babylonjs/core/scene";
import type { EngineBootstrapResult } from "./createEngine";
import type { RendererState } from "./RendererState";

/** Thin wrapper around the selected Babylon engine and render-scale state. */
export class RendererFacade {
  private readonly state: RendererState;

  constructor(runtime: EngineBootstrapResult, initialRenderScale: number) {
    this.state = {
      engine: runtime.engine,
      backend: runtime.backend,
      capabilities: runtime.capabilities,
      startupReason: runtime.reason,
      startupDiagnostics: runtime.diagnostics,
      renderScale: initialRenderScale
    };

    this.setRenderScale(initialRenderScale);
  }

  /** Active Babylon engine instance. */
  get engine() {
    return this.state.engine;
  }

  /** Selected rendering backend label. */
  get backend() {
    return this.state.backend;
  }

  /** Capability snapshot for the current backend. */
  get capabilities() {
    return this.state.capabilities;
  }

  /** Human-readable startup reason/fallback explanation. */
  get startupReason() {
    return this.state.startupReason;
  }

  /** Structured startup diagnostics for backend fallback UX. */
  get startupDiagnostics() {
    return this.state.startupDiagnostics;
  }

  /** Current hardware-backed render scale. */
  get renderScale() {
    return this.state.renderScale;
  }

  /** Updates the engine hardware scaling level from a normalized render scale. */
  setRenderScale(scale: number): void {
    this.state.renderScale = scale;
    this.state.engine.setHardwareScalingLevel(1 / scale);
  }

  /** Renders the supplied scene once. */
  render(scene: Scene): void {
    scene.render();
  }

  /** Forwards a resize event to the underlying engine. */
  resize(): void {
    this.state.engine.resize();
  }

  /** Stops the render loop and disposes the selected engine. */
  dispose(): void {
    this.state.engine.stopRenderLoop();
    this.state.engine.dispose();
  }
}
