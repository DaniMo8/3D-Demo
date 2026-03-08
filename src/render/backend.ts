import type { GameConfig } from "../config/gameConfig";
import type { RenderBackend } from "../core/types";

/** Result of runtime backend selection before engine creation. */
export interface BackendSelection {
  readonly selected: RenderBackend;
  readonly reason: string;
}

/** Structured startup diagnostics used by the Week 8 fallback UX. */
export interface BackendStartupDiagnostics {
  readonly preferredBackend: Exclude<RenderBackend, "unsupported">;
  readonly actualBackend: RenderBackend;
  readonly fallbackUsed: boolean;
  readonly warning: string;
}

/** Returns whether the current browser exposes the WebGPU entrypoint. */
function supportsWebGPU(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

/** Returns whether a throwaway canvas can create a WebGL2 context. */
function supportsWebGL2(): boolean {
  const probeCanvas = document.createElement("canvas");
  return probeCanvas.getContext("webgl2") !== null;
}

/** Chooses the preferred rendering backend from config and browser support. */
export function selectBackend(config: GameConfig): BackendSelection {
  const hasWebGPU = supportsWebGPU();
  const hasWebGL2 = supportsWebGL2();

  if (config.allowWebGPU && config.preferredBackend === "webgpu" && hasWebGPU) {
    return {
      selected: "webgpu",
      reason: "Navigator.gpu is available, so WebGPU is preferred."
    };
  }

  if (config.allowWebGL2Fallback && hasWebGL2) {
    return {
      selected: "webgl2",
      reason: hasWebGPU
        ? "WebGL2 fallback selected by config or startup fallback policy."
        : "WebGPU unavailable; using WebGL2 fallback."
    };
  }

  if (config.allowWebGPU && hasWebGPU) {
    return {
      selected: "webgpu",
      reason: "WebGPU selected because WebGL2 fallback is disabled or unavailable."
    };
  }

  return {
    selected: "unsupported",
    reason: "No supported graphics backend was detected in this browser."
  };
}

/** Builds a user-facing startup diagnostic summary for the selected backend. */
export function createBackendStartupDiagnostics(
  config: GameConfig,
  actualBackend: RenderBackend,
  reason: string
): BackendStartupDiagnostics {
  const fallbackUsed = actualBackend !== config.preferredBackend;

  if (actualBackend === "unsupported") {
    return {
      preferredBackend: config.preferredBackend,
      actualBackend,
      fallbackUsed: true,
      warning: "No supported backend is available."
    };
  }

  if (!fallbackUsed) {
    return {
      preferredBackend: config.preferredBackend,
      actualBackend,
      fallbackUsed: false,
      warning: "none"
    };
  }

  return {
    preferredBackend: config.preferredBackend,
    actualBackend,
    fallbackUsed: true,
    warning: `Preferred ${config.preferredBackend} unavailable; running ${actualBackend}. ${reason}`
  };
}
