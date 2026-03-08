/** Runtime performance values shown in the debug HUD. */
export interface FrameStatsSnapshot {
  readonly fps: number;
  readonly frameTimeMs: number;
}

/** Maintains a lightweight rolling FPS/frame-time sample for the HUD. */
export class FrameStats {
  private lastTimestamp = performance.now();
  private accumulatedTime = 0;
  private accumulatedFrames = 0;
  private fps = 0;
  private frameTimeMs = 0;

  /** Records one frame and returns the latest snapshot. */
  tick(now = performance.now()): FrameStatsSnapshot {
    const delta = now - this.lastTimestamp;
    this.lastTimestamp = now;

    this.frameTimeMs = delta;
    this.accumulatedTime += delta;
    this.accumulatedFrames += 1;

    if (this.accumulatedTime >= 500) {
      this.fps = (this.accumulatedFrames * 1000) / this.accumulatedTime;
      this.accumulatedTime = 0;
      this.accumulatedFrames = 0;
    }

    return {
      fps: this.fps,
      frameTimeMs: this.frameTimeMs
    };
  }
}
