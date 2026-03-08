import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Scene } from "@babylonjs/core/scene";
import type { RuntimeEngine } from "../core/types";

/** Small disposable scene contract used by the standalone startup scene helper. */
export interface StartupSceneController {
  readonly scene: Scene;
  update(deltaSeconds: number): void;
  dispose(): void;
}

/** Converts a hex color string into Babylon's `Color4` format. */
function hexToColor4(hex: string): Color4 {
  const normalized = hex.replace("#", "");
  const safeHex = normalized.length === 6 ? normalized : "10192a";
  const r = Number.parseInt(safeHex.slice(0, 2), 16) / 255;
  const g = Number.parseInt(safeHex.slice(2, 4), 16) / 255;
  const b = Number.parseInt(safeHex.slice(4, 6), 16) / 255;
  return new Color4(r, g, b, 1);
}

/**
 * Builds a lightweight standalone validation scene.
 *
 * This helper is currently kept as a reusable fallback/prototyping utility even
 * though the main runtime now activates scenes through `SceneManager`.
 */
export function createStartupScene(
  engine: RuntimeEngine,
  clearColorHex: string
): StartupSceneController {
  const scene = new Scene(engine);
  scene.clearColor = hexToColor4(clearColorHex);

  const camera = new ArcRotateCamera(
    "camera",
    Math.PI / 3,
    Math.PI / 3,
    8,
    Vector3.Zero(),
    scene
  );
  camera.attachControl(true);
  camera.lowerRadiusLimit = 4;
  camera.upperRadiusLimit = 14;

  const light = new HemisphericLight("light", new Vector3(0.25, 1, 0.15), scene);
  light.intensity = 1.2;

  const ground = MeshBuilder.CreateGround("ground", { width: 10, height: 10 }, scene);
  const groundMaterial = new StandardMaterial("groundMaterial", scene);
  groundMaterial.diffuseColor = new Color3(0.14, 0.16, 0.22);
  groundMaterial.specularColor = new Color3(0.08, 0.08, 0.08);
  ground.material = groundMaterial;
  ground.position.y = -1.25;

  const box = MeshBuilder.CreateBox("heroBox", { size: 1.75 }, scene);
  const boxMaterial = new StandardMaterial("boxMaterial", scene);
  boxMaterial.diffuseColor = new Color3(0.32, 0.72, 1.0);
  boxMaterial.emissiveColor = new Color3(0.03, 0.08, 0.14);
  box.material = boxMaterial;
  box.position.y = 0.15;

  const sphere = MeshBuilder.CreateSphere("accentSphere", { diameter: 1.2 }, scene);
  const sphereMaterial = new StandardMaterial("sphereMaterial", scene);
  sphereMaterial.diffuseColor = new Color3(0.78, 0.45, 1.0);
  sphere.material = sphereMaterial;
  sphere.position = new Vector3(2.2, 0.1, -0.6);

  return {
    scene,
    update(deltaSeconds: number) {
      box.rotation.y += deltaSeconds * 0.8;
      box.rotation.x += deltaSeconds * 0.35;
      sphere.position.y = 0.1 + Math.sin(performance.now() * 0.002) * 0.3;
      sphere.rotation.y -= deltaSeconds * 0.5;
    },
    dispose() {
      scene.dispose();
    }
  };
}
