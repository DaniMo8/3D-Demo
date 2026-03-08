/** View model for the blocking boot/critical loading overlay. */
export interface LoadingOverlayModel {
  readonly title: string;
  readonly message: string;
  readonly detail: string;
  readonly progress: number;
}

/** Simple DOM overlay used while boot and critical assets are loading. */
export class LoadingOverlay {
  private readonly root: HTMLDivElement;
  private readonly titleNode: HTMLHeadingElement;
  private readonly messageNode: HTMLParagraphElement;
  private readonly detailNode: HTMLParagraphElement;
  private readonly progressFill: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "loading-overlay";
    this.root.innerHTML = `
      <div class="loading-overlay__panel">
        <h1 class="loading-overlay__title"></h1>
        <p class="loading-overlay__message"></p>
        <div class="loading-overlay__bar"><div class="loading-overlay__fill"></div></div>
        <p class="loading-overlay__detail"></p>
      </div>
    `;

    this.titleNode = this.root.querySelector<HTMLHeadingElement>(".loading-overlay__title")!;
    this.messageNode = this.root.querySelector<HTMLParagraphElement>(".loading-overlay__message")!;
    this.detailNode = this.root.querySelector<HTMLParagraphElement>(".loading-overlay__detail")!;
    this.progressFill = this.root.querySelector<HTMLDivElement>(".loading-overlay__fill")!;
    parent.appendChild(this.root);
  }

  /** Applies a fresh view model to the overlay. */
  update(model: LoadingOverlayModel): void {
    this.titleNode.textContent = model.title;
    this.messageNode.textContent = model.message;
    this.detailNode.textContent = model.detail;
    this.progressFill.style.width = `${Math.max(0, Math.min(1, model.progress)) * 100}%`;
  }

  /** Makes the overlay visible. */
  show(): void {
    this.root.classList.remove("is-hidden");
  }

  /** Hides the overlay while keeping it mounted for later reuse. */
  hide(): void {
    this.root.classList.add("is-hidden");
  }

  /** Removes the overlay from the DOM. */
  dispose(): void {
    this.root.remove();
  }
}
