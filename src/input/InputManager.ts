/** Aggregated mouse-look delta consumed once per frame. */
export interface LookDelta {
  readonly x: number;
  readonly y: number;
}

/**
 * Tracks keyboard and pointer state for the prototype camera controller.
 *
 * Input is intentionally simple and game-like: keyboard movement plus
 * click-to-capture mouse look while the canvas has focus.
 */
export class InputManager {
  private readonly pressedKeys = new Set<string>();
  private readonly justPressedKeys = new Set<string>();
  private readonly pressedButtons = new Set<number>();
  private lookX = 0;
  private lookY = 0;

  constructor(private readonly element: HTMLElement) {
    this.element.addEventListener("pointerdown", this.onPointerDown);
    this.element.addEventListener("pointerup", this.onPointerUp);
    this.element.addEventListener("pointerleave", this.onPointerUp);
    this.element.addEventListener("pointercancel", this.onPointerCancel);
    this.element.addEventListener("pointermove", this.onPointerMove);
    this.element.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  /** Returns whether the given keyboard code is currently pressed. */
  isKeyDown(code: string): boolean {
    return this.pressedKeys.has(code);
  }

  /** Returns and resets the accumulated look delta for the current frame. */
  consumeLookDelta(): LookDelta {
    const delta = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return delta;
  }

  /** Returns `true` once for each fresh key press until consumed. */
  consumeKeyPress(code: string): boolean {
    if (!this.justPressedKeys.has(code)) {
      return false;
    }

    this.justPressedKeys.delete(code);
    return true;
  }

  /** Removes all listeners and clears any cached input state. */
  dispose(): void {
    this.element.removeEventListener("pointerdown", this.onPointerDown);
    this.element.removeEventListener("pointerup", this.onPointerUp);
    this.element.removeEventListener("pointerleave", this.onPointerUp);
    this.element.removeEventListener("pointercancel", this.onPointerCancel);
    this.element.removeEventListener("pointermove", this.onPointerMove);
    this.element.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.clearState();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.element.focus();
    this.pressedButtons.add(event.button);

    if (document.pointerLockElement !== this.element && typeof this.element.requestPointerLock === "function") {
      void this.element.requestPointerLock();
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.pressedButtons.delete(event.button);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.pressedButtons.delete(event.button);
    this.lookX = 0;
    this.lookY = 0;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const pointerLocked = document.pointerLockElement === this.element;

    if (!pointerLocked) {
      return;
    }

    this.lookX += event.movementX;
    this.lookY += event.movementY;
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === "F3") {
      event.preventDefault();
    }

    if (!this.pressedKeys.has(event.code)) {
      this.justPressedKeys.add(event.code);
    }

    this.pressedKeys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressedKeys.delete(event.code);
  };

  private readonly onWindowBlur = (): void => {
    if (document.pointerLockElement === this.element && typeof document.exitPointerLock === "function") {
      document.exitPointerLock();
    }
    this.clearState();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.visibilityState !== "visible") {
      this.clearState();
    }
  };

  private clearState(): void {
    this.pressedKeys.clear();
    this.justPressedKeys.clear();
    this.pressedButtons.clear();
    this.lookX = 0;
    this.lookY = 0;
  }
}
