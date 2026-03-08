import type { AssetManager } from "../assets/AssetManager";
import type { GameConfig } from "../config/gameConfig";
import type { InputManager } from "../input/InputManager";
import type { RendererFacade } from "../render/RendererFacade";

/** Shared runtime services passed to scenes and systems. */
export interface AppContext {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly config: GameConfig;
  readonly renderer: RendererFacade;
  readonly input: InputManager;
  readonly assets: AssetManager;
}
