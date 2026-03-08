/** Lightweight always-visible controls legend shown in the top-left corner. */
export class ControlsOverlay {
  private readonly root: HTMLDivElement;
  private readonly devPanelHint: HTMLSpanElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "controls-overlay";
    this.root.innerHTML = `
      <div class="controls-overlay__panel">
        <div class="controls-overlay__title">Temple Rift controls</div>
        <ul class="controls-overlay__list">
          <li><span>Click</span><strong>capture mouse look</strong></li>
          <li><span>W A S D</span><strong>move</strong></li>
          <li><span>Space</span><strong>jump</strong></li>
          <li><span>Esc</span><strong>release mouse</strong></li>
          <li><span>Q</span><strong>toggle world overlay</strong></li>
          <li><span>E</span><strong>SDF debug view</strong></li>
          <li><span>Gate</span><strong>walk through to swap worlds</strong></li>
        </ul>
        <p class="controls-overlay__hint"><span data-role="dev-panel-hint">F3 shows dev panel</span></p>
      </div>
    `;

    this.devPanelHint = this.root.querySelector<HTMLSpanElement>("[data-role='dev-panel-hint']")!;
    parent.appendChild(this.root);
  }

  /** Updates the helper text for the hidden developer panel toggle. */
  setDevPanelVisible(visible: boolean): void {
    this.devPanelHint.textContent = visible ? "F3 hides dev panel" : "F3 shows dev panel";
  }

  /** Removes the overlay from the DOM. */
  dispose(): void {
    this.root.remove();
  }
}