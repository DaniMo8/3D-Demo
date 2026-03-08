import { App } from "./App";
import { createGameConfig } from "../config/gameConfig";

/** Resolves the application mount point expected by the Vite entry page. */
function ensureRootElement(): HTMLElement {
  const root = document.getElementById("app");

  if (!root) {
    throw new Error("Missing #app root element.");
  }

  return root;
}

/** Renders a lightweight fatal-error panel when startup cannot complete. */
function renderFatalError(root: HTMLElement, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const panel = document.createElement("div");
  panel.style.position = "absolute";
  panel.style.inset = "24px auto auto 24px";
  panel.style.maxWidth = "520px";
  panel.style.padding = "16px 18px";
  panel.style.borderRadius = "14px";
  panel.style.border = "1px solid rgba(255,255,255,0.1)";
  panel.style.background = "rgba(25, 10, 20, 0.88)";
  panel.style.color = "#ffe8f0";
  panel.style.fontFamily = "Inter, Segoe UI, sans-serif";
  panel.innerHTML = `
    <h1 style="margin:0 0 8px;font-size:1rem;">Startup failed</h1>
    <p style="margin:0;line-height:1.6;">${message}</p>
  `;
  root.appendChild(panel);
}

/** Builds the runtime config, creates the app shell, and starts initialization. */
export async function bootstrap(): Promise<void> {
  const root = ensureRootElement();
  const config = createGameConfig();
  const app = new App(root, config);

  try {
    await app.init();
  } catch (error) {
    app.dispose();
    console.error(error);
    renderFatalError(root, error);
  }
}
