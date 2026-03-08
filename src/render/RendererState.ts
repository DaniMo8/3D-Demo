import type { RenderBackend, RuntimeEngine } from "../core/types";
import type { BackendStartupDiagnostics } from "./backend";
import type { RuntimeCapabilities } from "./capabilities";

/** Mutable renderer state stored behind `RendererFacade`. */
export interface RendererState {
  readonly engine: RuntimeEngine;
  readonly backend: RenderBackend;
  readonly capabilities: RuntimeCapabilities;
  readonly startupReason: string;
  readonly startupDiagnostics: BackendStartupDiagnostics;
  renderScale: number;
}
