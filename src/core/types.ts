import type { Engine } from "@babylonjs/core/Engines/engine";
import type { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";

/** Union of engine types supported by the current runtime abstraction. */
export type RuntimeEngine = Engine | WebGPUEngine;

/** Backend labels exposed in config, diagnostics, and fallback logic. */
export type RenderBackend = "webgpu" | "webgl2" | "unsupported";
