import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import type { GameConfig } from "../config/gameConfig";
import type { RuntimeEngine } from "../core/types";
import { createCapabilities, type RuntimeCapabilities } from "./capabilities";
import { createBackendStartupDiagnostics, type BackendStartupDiagnostics, selectBackend } from "./backend";

/** Result of engine bootstrap and backend negotiation. */
export interface EngineBootstrapResult {
  readonly engine: RuntimeEngine;
  readonly backend: RuntimeCapabilities["backend"];
  readonly capabilities: RuntimeCapabilities;
  readonly reason: string;
  readonly diagnostics: BackendStartupDiagnostics;
}

/** Creates a Babylon WebGPU engine instance. */
async function createWebGPUEngine(canvas: HTMLCanvasElement): Promise<WebGPUEngine> {
  const engine = new WebGPUEngine(canvas, {
    antialias: true,
    adaptToDeviceRatio: true
  });

  await engine.initAsync();
  return engine;
}

/** Creates a Babylon WebGL2 engine instance. */
function createWebGL2Engine(canvas: HTMLCanvasElement): Engine {
  return new Engine(
    canvas,
    true,
    {
      preserveDrawingBuffer: false,
      stencil: true,
      disableWebGL2Support: false
    },
    true
  );
}

/** Creates the runtime rendering engine with fallback behavior when needed. */
export async function createRenderingEngine(
  canvas: HTMLCanvasElement,
  config: GameConfig
): Promise<EngineBootstrapResult> {
  const backendSelection = selectBackend(config);

  if (backendSelection.selected === "unsupported") {
    throw new Error(backendSelection.reason);
  }

  try {
    if (backendSelection.selected === "webgpu") {
      const engine = await createWebGPUEngine(canvas);
      const capabilities = createCapabilities("webgpu");
      return {
        engine,
        backend: "webgpu",
        capabilities,
        reason: backendSelection.reason,
        diagnostics: createBackendStartupDiagnostics(config, "webgpu", backendSelection.reason)
      };
    }

    const engine = createWebGL2Engine(canvas);
    const capabilities = createCapabilities("webgl2");
    return {
      engine,
      backend: "webgl2",
      capabilities,
      reason: backendSelection.reason,
      diagnostics: createBackendStartupDiagnostics(config, "webgl2", backendSelection.reason)
    };
  } catch (error) {
    if (backendSelection.selected === "webgpu" && config.allowWebGL2Fallback) {
      const fallback = createWebGL2Engine(canvas);
      const capabilities = createCapabilities("webgl2");
      const message = error instanceof Error ? error.message : String(error);
      return {
        engine: fallback,
        backend: "webgl2",
        capabilities,
        reason: `WebGPU initialization failed (${message}); using WebGL2 fallback.`,
        diagnostics: createBackendStartupDiagnostics(
          config,
          "webgl2",
          `WebGPU initialization failed (${message}); using WebGL2 fallback.`
        )
      };
    }

    throw error;
  }
}
