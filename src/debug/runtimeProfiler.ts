import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import type { InternalTexture } from "@babylonjs/core/Materials/Textures/internalTexture";
import type { Scene } from "@babylonjs/core/scene";

interface BrowserMemorySnapshot {
  readonly usedJSHeapSize: number;
  readonly totalJSHeapSize: number;
  readonly jsHeapSizeLimit: number;
}

interface PerformanceWithMemory extends Performance {
  readonly memory?: BrowserMemorySnapshot;
}

/** Lightweight performance sample used by the Week 9 HUD and audit docs. */
export interface RuntimeProfilerSnapshot {
  readonly drawCalls: number;
  readonly frameTimeMs: number;
  readonly renderTimeMs: number;
  readonly activeMeshesTimeMs: number;
  readonly cameraRenderTimeMs: number;
  readonly textureCount: number;
  readonly textureMemoryBytes: number;
  readonly jsHeapUsedBytes?: number;
  readonly jsHeapLimitBytes?: number;
}

/** Estimates GPU texture memory from Babylon internal texture dimensions. */
export function estimateTextureMemoryBytes(
  textures: readonly Pick<InternalTexture, "width" | "height" | "baseWidth" | "baseHeight" | "depth" | "isCube">[]
): number {
  let totalBytes = 0;

  for (const texture of textures) {
    const width = Math.max(texture.baseWidth || texture.width || 0, 1);
    const height = Math.max(texture.baseHeight || texture.height || 0, 1);
    const depth = Math.max(texture.depth || 1, 1);
    const faceCount = texture.isCube ? 6 : 1;
    totalBytes += width * height * depth * faceCount * 4 * 1.33;
  }

  return Math.round(totalBytes);
}

/** Formats a byte count as a compact MiB string. */
export function formatMemoryMegabytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes)) {
    return "n/a";
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Formats a runtime profiler sample for the debug HUD. */
export function formatRuntimeProfilerSnapshot(snapshot: RuntimeProfilerSnapshot): string {
  const heap = snapshot.jsHeapUsedBytes === undefined
    ? "heap n/a"
    : `${formatMemoryMegabytes(snapshot.jsHeapUsedBytes)} heap`;

  return [
    `${snapshot.drawCalls} dc`,
    `${snapshot.renderTimeMs.toFixed(2)} render`,
    `${snapshot.activeMeshesTimeMs.toFixed(2)} active`,
    `${formatMemoryMegabytes(snapshot.textureMemoryBytes)} tex`,
    heap
  ].join(" • ");
}

/**
 * Wraps Babylon scene instrumentation and a few browser-side counters.
 *
 * Samples are cached briefly so the HUD can stay informative without forcing
 * expensive string/DOM churn every render tick.
 */
export class RuntimeProfiler {
  private readonly instrumentation: SceneInstrumentation;
  private lastSampleTimeMs = -Infinity;
  private cachedSnapshot: RuntimeProfilerSnapshot;

  constructor(private readonly scene: Scene) {
    this.instrumentation = new SceneInstrumentation(scene);
    this.instrumentation.captureFrameTime = true;
    this.instrumentation.captureRenderTime = true;
    this.instrumentation.captureActiveMeshesEvaluationTime = true;
    this.instrumentation.captureCameraRenderTime = true;

    this.cachedSnapshot = {
      drawCalls: 0,
      frameTimeMs: 0,
      renderTimeMs: 0,
      activeMeshesTimeMs: 0,
      cameraRenderTimeMs: 0,
      textureCount: 0,
      textureMemoryBytes: 0
    };
  }

  /** Returns the latest performance sample, reusing the last one inside the cooldown window. */
  sample(nowMs = performance.now(), minIntervalMs = 200): RuntimeProfilerSnapshot {
    if (nowMs - this.lastSampleTimeMs < minIntervalMs) {
      return this.cachedSnapshot;
    }

    const engine = this.scene.getEngine();
    const textures = engine.getLoadedTexturesCache();
    const memory = (performance as PerformanceWithMemory).memory;

    this.cachedSnapshot = {
      drawCalls: Math.round(this.instrumentation.drawCallsCounter.current),
      frameTimeMs: this.instrumentation.frameTimeCounter.current,
      renderTimeMs: this.instrumentation.renderTimeCounter.current,
      activeMeshesTimeMs: this.instrumentation.activeMeshesEvaluationTimeCounter.current,
      cameraRenderTimeMs: this.instrumentation.cameraRenderTimeCounter.current,
      textureCount: textures.length,
      textureMemoryBytes: estimateTextureMemoryBytes(textures),
      jsHeapUsedBytes: memory?.usedJSHeapSize,
      jsHeapLimitBytes: memory?.jsHeapSizeLimit
    };
    this.lastSampleTimeMs = nowMs;

    return this.cachedSnapshot;
  }

  /** Releases instrumentation observers. */
  dispose(): void {
    this.instrumentation.dispose();
  }
}