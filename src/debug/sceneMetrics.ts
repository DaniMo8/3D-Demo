import type { Scene } from "@babylonjs/core/scene";

/** Small render-scene inventory snapshot for live diagnostics. */
export interface SceneMetricsSnapshot {
  readonly meshes: number;
  readonly activeMeshes: number;
  readonly materials: number;
  readonly textures: number;
  readonly totalVertices: number;
  readonly postProcesses: number;
}

/** Collects a compact set of mesh/material/texture counts for the active scene. */
export function collectSceneMetrics(scene: Scene): SceneMetricsSnapshot {
  return {
    meshes: scene.meshes.length,
    activeMeshes: scene.getActiveMeshes().length,
    materials: scene.materials.length,
    textures: scene.textures.length,
    totalVertices: scene.getTotalVertices(),
    postProcesses: scene.postProcesses.length
  };
}

/** Formats the metrics snapshot for the debug HUD. */
export function formatSceneMetrics(snapshot: SceneMetricsSnapshot): string {
  return `${snapshot.meshes} meshes • ${snapshot.activeMeshes} active • ${snapshot.materials} mats • ${snapshot.textures} tex • ${snapshot.totalVertices} verts • ${snapshot.postProcesses} post`;
}
