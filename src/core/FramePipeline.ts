import type { FrameTick } from "./FrameClock";

/** A single ordered stage in the runtime frame loop. */
export interface FrameStage {
  readonly name: string;
  execute(frame: FrameTick): void;
}

/** Minimal ordered pipeline used to keep the per-frame work explicit. */
export class FramePipeline {
  private readonly stages: FrameStage[] = [];

  /** Appends a new stage to the end of the pipeline. */
  addStage(stage: FrameStage): void {
    this.stages.push(stage);
  }

  /** Executes all registered stages in registration order. */
  execute(frame: FrameTick): void {
    for (const stage of this.stages) {
      stage.execute(frame);
    }
  }
}
