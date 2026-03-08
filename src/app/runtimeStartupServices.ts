import { DEFAULT_ASSET_MANIFEST } from "../assets/AssetManifest";
import { AssetManager } from "../assets/AssetManager";
import { CameraController } from "../camera/CameraController";
import type { GameConfig } from "../config/gameConfig";
import { InputManager } from "../input/InputManager";
import { DynamicResolutionController } from "../render/DynamicResolutionController";
import { createRenderingEngine, type EngineBootstrapResult } from "../render/createEngine";
import { RendererFacade } from "../render/RendererFacade";
import { GameplayScene } from "../scenes/GameplayScene";
import { SceneManager } from "../scenes/SceneManager";
import { TestScene } from "../scenes/TestScene";
import { LoadingOverlay } from "../ui/LoadingOverlay";
import type { AppContext } from "./AppContext";

/** Materialized runtime services needed by `App` after startup bootstrap. */
export interface RuntimeStartupServices {
  readonly runtime: EngineBootstrapResult;
  readonly renderer: RendererFacade;
  readonly dynamicResolutionController: DynamicResolutionController;
  readonly input: InputManager;
  readonly assets: AssetManager;
  readonly loadingOverlay: LoadingOverlay;
  readonly sceneManager: SceneManager;
  readonly cameraController: CameraController;
}

/** Inputs required to bootstrap core runtime services before scene lifecycle starts. */
export interface CreateRuntimeStartupServicesOptions {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly config: GameConfig;
  readonly computeBackendAdjustedRenderScale: (multiplier: number) => number;
  readonly computeAdaptiveResolutionFloor: (baseScale: number, backendFloor: number) => number;
}

/** Creates renderer/input/assets/scene services used by the top-level runtime shell. */
export async function createRuntimeStartupServices(
  options: CreateRuntimeStartupServicesOptions
): Promise<RuntimeStartupServices> {
  const runtime = await createRenderingEngine(options.canvas, options.config);
  const initialRenderScale = options.computeBackendAdjustedRenderScale(runtime.capabilities.featureMatrix.renderScaleMultiplier);
  const renderer = new RendererFacade(runtime, initialRenderScale);
  const dynamicResolutionController = new DynamicResolutionController(
    renderer,
    initialRenderScale,
    options.computeAdaptiveResolutionFloor(initialRenderScale, runtime.capabilities.featureMatrix.adaptiveResolutionFloor),
    initialRenderScale
  );
  const input = new InputManager(options.canvas);
  const assets = new AssetManager();
  assets.register(DEFAULT_ASSET_MANIFEST);
  const loadingOverlay = new LoadingOverlay(options.root);
  loadingOverlay.show();
  loadingOverlay.update({
    title: "Loading boot content",
    message: "Initializing scene shell",
    detail: "0/0 blocking assets processed • backend pending",
    progress: 0
  });

  const context: AppContext = {
    root: options.root,
    canvas: options.canvas,
    config: options.config,
    renderer,
    input,
    assets
  };

  const sceneManager = new SceneManager(context);
  sceneManager.register("gameplay", (sceneContext) => new GameplayScene(sceneContext));
  sceneManager.register("test", (sceneContext) => new TestScene(sceneContext));

  return {
    runtime,
    renderer,
    dynamicResolutionController,
    input,
    assets,
    loadingOverlay,
    sceneManager,
    cameraController: new CameraController(input)
  };
}