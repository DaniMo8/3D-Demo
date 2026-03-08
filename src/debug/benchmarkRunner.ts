import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { BenchmarkPreset } from "../config/gameConfig";
import type { QualitySettings } from "../config/quality";
import { formatMemoryMegabytes, type RuntimeProfilerSnapshot } from "./runtimeProfiler";

interface BenchmarkPhase {
  readonly name: string;
  readonly durationMs: number;
}

interface BenchmarkSample {
  readonly phase: string;
  readonly elapsedMs: number;
  readonly snapshot: RuntimeProfilerSnapshot;
}

export interface BenchmarkPhaseReport {
  readonly name: string;
  readonly durationMs: number;
  readonly sampleCount: number;
  readonly averageFrameTimeMs: number;
  readonly maxFrameTimeMs: number;
  readonly averageDrawCalls: number;
  readonly averageRenderTimeMs: number;
  readonly averageTextureMemoryBytes: number;
}

export interface BenchmarkReport {
  readonly preset: BenchmarkPreset;
  readonly totalDurationMs: number;
  readonly sampleIntervalMs: number;
  readonly generatedAt: string;
  readonly phases: readonly BenchmarkPhaseReport[];
}

export interface BenchmarkAcceptanceBudget {
  readonly label: "desktop" | "constrained";
  readonly targetFrameTimeMs: number;
  readonly softFrameTimeMs: number;
}

export interface BenchmarkAcceptanceSummary {
  readonly budget: BenchmarkAcceptanceBudget;
  readonly averageFrameTimeMs: number;
  readonly maxFrameTimeMs: number;
  readonly sampledPhaseCount: number;
  readonly status: "pass" | "warn" | "fail";
}

type BenchmarkWindow = Window & {
  __GPT_GAME_BENCHMARK__?: BenchmarkReport;
};

/** Formats a compact benchmark status string for the HUD. */
export function formatBenchmarkProgress(status: {
  readonly preset: BenchmarkPreset;
  readonly currentPhase: string;
  readonly elapsedMs: number;
  readonly totalDurationMs: number;
  readonly complete: boolean;
}): string {
  if (status.complete) {
    return `${status.preset} complete`;
  }

  const progress = Math.min(100, (status.elapsedMs / status.totalDurationMs) * 100);
  return `${status.preset} • ${status.currentPhase} • ${progress.toFixed(0)}%`;
}

/** Summarizes benchmark samples into a report object. */
export function summarizeBenchmarkSamples(
  preset: BenchmarkPreset,
  sampleIntervalMs: number,
  phases: readonly BenchmarkPhase[],
  samples: readonly BenchmarkSample[]
): BenchmarkReport {
  const phaseReports = phases.map<BenchmarkPhaseReport>((phase) => {
    const phaseSamples = samples.filter((sample) => sample.phase === phase.name);
    const safeCount = Math.max(phaseSamples.length, 1);
    const totalFrameTime = phaseSamples.reduce((sum, sample) => sum + sample.snapshot.frameTimeMs, 0);
    const totalDrawCalls = phaseSamples.reduce((sum, sample) => sum + sample.snapshot.drawCalls, 0);
    const totalRenderTime = phaseSamples.reduce((sum, sample) => sum + sample.snapshot.renderTimeMs, 0);
    const totalTextureMemory = phaseSamples.reduce((sum, sample) => sum + sample.snapshot.textureMemoryBytes, 0);
    const maxFrameTimeMs = phaseSamples.reduce((max, sample) => Math.max(max, sample.snapshot.frameTimeMs), 0);

    return {
      name: phase.name,
      durationMs: phase.durationMs,
      sampleCount: phaseSamples.length,
      averageFrameTimeMs: totalFrameTime / safeCount,
      maxFrameTimeMs,
      averageDrawCalls: totalDrawCalls / safeCount,
      averageRenderTimeMs: totalRenderTime / safeCount,
      averageTextureMemoryBytes: totalTextureMemory / safeCount
    };
  });

  return {
    preset,
    totalDurationMs: phases.reduce((sum, phase) => sum + phase.durationMs, 0),
    sampleIntervalMs,
    generatedAt: new Date().toISOString(),
    phases: phaseReports
  };
}

/** Returns the release-check budget used to interpret benchmark reports. */
export function getBenchmarkAcceptanceBudgetForQuality(settings: QualitySettings): BenchmarkAcceptanceBudget {
  if (settings.tier === "low") {
    return {
      label: "constrained",
      targetFrameTimeMs: 33.3,
      softFrameTimeMs: 40
    };
  }

  return {
    label: "desktop",
    targetFrameTimeMs: 16.6,
    softFrameTimeMs: 20
  };
}

/** Produces a release-check summary from a completed benchmark report. */
export function createBenchmarkAcceptanceSummary(
  report: BenchmarkReport,
  settings: QualitySettings
): BenchmarkAcceptanceSummary {
  const budget = getBenchmarkAcceptanceBudgetForQuality(settings);
  const sampledPhases = report.phases.filter((phase) => phase.sampleCount > 0);
  let totalSamples = 0;
  let totalFrameTimeMs = 0;
  let maxFrameTimeMs = 0;

  for (const phase of sampledPhases) {
    totalSamples += phase.sampleCount;
    totalFrameTimeMs += phase.averageFrameTimeMs * phase.sampleCount;
    maxFrameTimeMs = Math.max(maxFrameTimeMs, phase.maxFrameTimeMs);
  }

  const averageFrameTimeMs = totalSamples > 0 ? totalFrameTimeMs / totalSamples : 0;
  let status: BenchmarkAcceptanceSummary["status"] = "pass";

  if (totalSamples === 0 || averageFrameTimeMs > budget.softFrameTimeMs || maxFrameTimeMs > budget.softFrameTimeMs * 1.25) {
    status = "fail";
  } else if (averageFrameTimeMs > budget.targetFrameTimeMs || maxFrameTimeMs > budget.softFrameTimeMs) {
    status = "warn";
  }

  return {
    budget,
    averageFrameTimeMs,
    maxFrameTimeMs,
    sampledPhaseCount: sampledPhases.length,
    status
  };
}

/** Formats a release-check benchmark summary for the HUD and notes. */
export function formatBenchmarkAcceptanceSummary(summary: BenchmarkAcceptanceSummary): string {
  if (summary.sampledPhaseCount === 0) {
    return `${summary.budget.label} ${summary.status} • no samples`;
  }

  return `${summary.budget.label} ${summary.status} • avg ${summary.averageFrameTimeMs.toFixed(1)} ms • max ${summary.maxFrameTimeMs.toFixed(1)} ms`;
}

/**
 * Drives a simple repeatable camera path and captures profiler samples.
 *
 * Results are written to `window.__GPT_GAME_BENCHMARK__` and the browser console
 * so Week 9 profiling can be repeated without hand-flying the camera.
 */
export class BenchmarkRunner {
  private readonly phases: readonly BenchmarkPhase[];
  private readonly totalDurationMs: number;
  private readonly samples: BenchmarkSample[] = [];
  private startTimeMs: number | null = null;
  private lastSampleAtMs = -Infinity;
  private startPosition: { x: number; y: number; z: number } | null = null;
  private startRotation: { x: number; y: number; z: number } | null = null;
  private complete = false;
  private report: BenchmarkReport | null = null;

  constructor(
    private readonly preset: BenchmarkPreset,
    private readonly sampleIntervalMs: number
  ) {
    this.phases = preset === "full"
      ? [
          { name: "idle", durationMs: 3500 },
          { name: "strafe", durationMs: 4500 },
          { name: "push-in", durationMs: 4500 },
          { name: "turn", durationMs: 3500 }
        ]
      : [
          { name: "idle", durationMs: 2500 },
          { name: "strafe", durationMs: 3500 },
          { name: "turn", durationMs: 2500 }
        ];
    this.totalDurationMs = this.phases.reduce((sum, phase) => sum + phase.durationMs, 0);
  }

  /** Returns the sample interval used by this benchmark preset. */
  getSampleIntervalMs(): number {
    return this.sampleIntervalMs;
  }

  /** Returns the completed benchmark report, if the scripted run has finished. */
  getReport(): BenchmarkReport | null {
    return this.report;
  }

  /** Returns a compact status string for the debug HUD. */
  getStatus(nowMs = performance.now()): string {
    const elapsedMs = this.startTimeMs === null ? 0 : Math.max(0, nowMs - this.startTimeMs);
    return formatBenchmarkProgress({
      preset: this.preset,
      currentPhase: this.getPhase(elapsedMs).name,
      elapsedMs,
      totalDurationMs: this.totalDurationMs,
      complete: this.complete
    });
  }

  /** Applies scripted camera motion and records profiler samples. */
  update(camera: FreeCamera, nowMs: number, snapshot: RuntimeProfilerSnapshot): void {
    if (this.complete) {
      return;
    }

    if (this.startTimeMs === null) {
      this.startTimeMs = nowMs;
      this.startPosition = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
      this.startRotation = { x: camera.rotation.x, y: camera.rotation.y, z: camera.rotation.z };
    }

    const elapsedMs = nowMs - this.startTimeMs;
    const phaseState = this.getPhase(elapsedMs);
    this.applyCameraPose(camera, phaseState.name, phaseState.progress);

    if (nowMs - this.lastSampleAtMs >= this.sampleIntervalMs) {
      this.samples.push({ phase: phaseState.name, elapsedMs, snapshot });
      this.lastSampleAtMs = nowMs;
    }

    if (elapsedMs >= this.totalDurationMs) {
      this.complete = true;
      this.report = summarizeBenchmarkSamples(this.preset, this.sampleIntervalMs, this.phases, this.samples);
      this.publishReport();
    }
  }

  private getPhase(elapsedMs: number): { name: string; progress: number } {
    let offsetMs = 0;

    for (const phase of this.phases) {
      if (elapsedMs < offsetMs + phase.durationMs) {
        return {
          name: phase.name,
          progress: phase.durationMs === 0 ? 1 : (elapsedMs - offsetMs) / phase.durationMs
        };
      }
      offsetMs += phase.durationMs;
    }

    const lastPhase = this.phases[this.phases.length - 1];
    return { name: lastPhase.name, progress: 1 };
  }

  private applyCameraPose(camera: FreeCamera, phaseName: string, progress: number): void {
    if (!this.startPosition || !this.startRotation) {
      return;
    }

    const base = this.startPosition;
    const rotation = this.startRotation;
    camera.position.copyFromFloats(base.x, base.y, base.z);
    camera.rotation.x = rotation.x;
    camera.rotation.y = rotation.y;
    camera.rotation.z = rotation.z;

    if (phaseName === "strafe") {
      camera.position.x = base.x + Math.sin(progress * Math.PI * 2) * 2.2;
      camera.rotation.y = rotation.y + Math.sin(progress * Math.PI) * 0.18;
      return;
    }

    if (phaseName === "push-in") {
      camera.position.z = base.z + progress * 3.4;
      camera.rotation.y = rotation.y + 0.14;
      return;
    }

    if (phaseName === "turn") {
      camera.rotation.y = rotation.y + progress * 1.35;
      camera.rotation.x = rotation.x + Math.sin(progress * Math.PI) * 0.08;
    }
  }

  private publishReport(): void {
    if (!this.report) {
      return;
    }

    if (typeof window !== "undefined") {
      const target = window as BenchmarkWindow;
      target.__GPT_GAME_BENCHMARK__ = this.report;
    }

    console.groupCollapsed(`[benchmark] ${this.preset} completed`);
    console.table(this.report.phases.map((phase) => ({
      phase: phase.name,
      samples: phase.sampleCount,
      avgFrameMs: phase.averageFrameTimeMs.toFixed(2),
      maxFrameMs: phase.maxFrameTimeMs.toFixed(2),
      avgDrawCalls: phase.averageDrawCalls.toFixed(1),
      avgRenderMs: phase.averageRenderTimeMs.toFixed(2),
      avgTextureMemory: formatMemoryMegabytes(phase.averageTextureMemoryBytes)
    })));
    console.info("window.__GPT_GAME_BENCHMARK__", this.report);
    console.groupEnd();
  }
}