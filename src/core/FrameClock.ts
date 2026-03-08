/** Frame timing payload shared by frame-pipeline stages. */
export interface FrameTick {
  readonly deltaSeconds: number;
  readonly elapsedSeconds: number;
  readonly nowMs: number;
}

/** Tracks delta time and total elapsed time for the render loop. */
export class FrameClock {
  private lastTimestamp = performance.now();
  private elapsedSeconds = 0;

  /** Advances the clock and returns the clamped delta for the current frame. */
  tick(nowMs = performance.now()): FrameTick {
    const deltaMs = nowMs - this.lastTimestamp;
    this.lastTimestamp = nowMs;

    const deltaSeconds = Math.min(deltaMs / 1000, 0.1);
    this.elapsedSeconds += deltaSeconds;

    return {
      deltaSeconds,
      elapsedSeconds: this.elapsedSeconds,
      nowMs
    };
  }
}
