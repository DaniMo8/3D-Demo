import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { Material } from "@babylonjs/core/Materials/material";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

/** Asset classes currently supported by the prototype asset pipeline. */
export type AssetKind = "container" | "texture" | "binary";

/** Preload phases used to control startup-vs-background loading. */
export type AssetPhase = "boot" | "critical" | "deferred";

/** Runtime lifecycle state for a registered asset. */
export type AssetStatus = "registered" | "loading" | "ready" | "failed";

/** Asset-manifest entry consumed by `AssetManager.register()`. */
export interface AssetDefinition {
  readonly id: string;
  readonly kind: AssetKind;
  readonly url: string;
  readonly phase: AssetPhase;
  readonly owner?: string;
  readonly description?: string;
}

/** Ownership metadata attached to textures loaded through the asset manager. */
export interface TextureOwnership {
  readonly assetId: string;
  readonly phase?: AssetPhase;
  readonly owner?: string;
  readonly description?: string;
  readonly sourceUrl: string;
  readonly sourceKind: "manifest" | "procedural" | "fallback" | "scene-owned";
}

/** Ownership metadata attached to runtime-created Babylon materials. */
export interface MaterialOwnership {
  readonly assetId: string;
  readonly owner?: string;
  readonly description?: string;
  readonly sourceKind: "scene-owned";
}

/** Ownership metadata attached to logical runtime resources such as effects or probes. */
export interface RuntimeResourceOwnership {
  readonly assetId: string;
  readonly owner?: string;
  readonly description?: string;
  readonly sourceKind: "scene-owned";
}

/** Union of asset payloads returned by the current asset manager. */
export type LoadedAsset = AssetContainer | Texture | ArrayBuffer;

/** Internal mutable record stored for each registered asset. */
export interface AssetRecord {
  readonly definition: AssetDefinition;
  status: AssetStatus;
  promise?: Promise<LoadedAsset>;
  value?: LoadedAsset;
  scenePromises?: WeakMap<Scene, Promise<LoadedAsset>>;
  sceneValues?: WeakMap<Scene, LoadedAsset>;
  error?: string;
}

/** Lightweight aggregate asset snapshot shown in the debug HUD. */
export interface AssetSnapshot {
  readonly total: number;
  readonly registered: number;
  readonly loading: number;
  readonly ready: number;
  readonly failed: number;
  readonly failedContainers: number;
  readonly failedContainerIds: readonly string[];
}

/** Narrowing helper for values that may be Babylon textures. */
export type LoadedTexture = Texture | BaseTexture;

/** Narrowing helper for values that may be Babylon materials. */
export type LoadedMaterial = Material;
