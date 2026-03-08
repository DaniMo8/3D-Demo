import "@babylonjs/loaders/glTF";

import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import type { Material } from "@babylonjs/core/Materials/material";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type {
  AssetDefinition,
  AssetPhase,
  MaterialOwnership,
  RuntimeResourceOwnership,
  AssetRecord,
  AssetSnapshot,
  AssetStatus,
  LoadedAsset,
  TextureOwnership
} from "./AssetTypes";

/** Splits an asset URL into Babylon loader root/file segments. */
function splitAssetUrl(url: string): { rootUrl: string; fileName: string } {
  const normalized = url.replace(/\\/g, "/");
  const lastSlashIndex = normalized.lastIndexOf("/");

  if (lastSlashIndex < 0) {
    return {
      rootUrl: "./",
      fileName: normalized
    };
  }

  return {
    rootUrl: normalized.slice(0, lastSlashIndex + 1),
    fileName: normalized.slice(lastSlashIndex + 1)
  };
}

/** Loads a texture from a URL and resolves only after Babylon reports success. */
function textureFromUrl(scene: Scene, url: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    const texture = new Texture(
      url,
      scene,
      false,
      false,
      undefined,
      () => resolve(texture),
      (message, exception) => reject(new Error(`${message} ${String(exception ?? "")}`.trim()))
    );
  });
}

/** Builds the visible boot-phase prototype grid texture. */
function createBootGridTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-procedural`, { width: 256, height: 256 }, scene, false);
  const context = texture.getContext();

  context.fillStyle = "#13233a";
  context.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      context.fillStyle = (x + y) % 2 === 0 ? "#17304b" : "#10253b";
      context.fillRect(x * 32, y * 32, 32, 32);
    }
  }

  context.strokeStyle = "rgba(79, 214, 255, 0.72)";
  context.lineWidth = 2;
  for (let offset = 0; offset <= 256; offset += 32) {
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset, 256);
    context.stroke();

    context.beginPath();
    context.moveTo(0, offset);
    context.lineTo(256, offset);
    context.stroke();
  }

  context.strokeStyle = "rgba(197, 245, 255, 0.32)";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(256, 256);
  context.stroke();

  context.beginPath();
  context.moveTo(256, 0);
  context.lineTo(0, 256);
  context.stroke();

  texture.update(false);
  return texture;
}

/** Builds the visible deferred prototype orb texture. */
function createDeferredOrbTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-procedural`, { width: 256, height: 256 }, scene, false);
  const context = texture.getContext();

  const background = context.createLinearGradient(0, 0, 256, 256);
  background.addColorStop(0, "#120d25");
  background.addColorStop(1, "#24194d");
  context.fillStyle = background;
  context.fillRect(0, 0, 256, 256);

  const orb = context.createRadialGradient(104, 96, 16, 128, 128, 108);
  orb.addColorStop(0, "rgba(255, 250, 255, 1)");
  orb.addColorStop(0.18, "rgba(255, 220, 255, 0.98)");
  orb.addColorStop(0.42, "rgba(193, 116, 255, 0.96)");
  orb.addColorStop(0.72, "rgba(115, 58, 255, 0.95)");
  orb.addColorStop(1, "rgba(34, 17, 77, 1)");
  context.fillStyle = orb;
  context.beginPath();
  context.arc(128, 128, 96, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(255, 255, 255, 0.38)";
  context.beginPath();
  context.arc(92, 94, 24, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(132, 220, 255, 0.45)";
  context.lineWidth = 8;
  context.beginPath();
  context.arc(128, 128, 100, Math.PI * 0.18, Math.PI * 1.28);
  context.stroke();

  texture.update(false);
  return texture;
}

/** Builds a cracked sandstone texture for the temple showcase. */
function createTempleStoneTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-procedural`, { width: 512, height: 512 }, scene, false);
  const context = texture.getContext();

  const background = context.createLinearGradient(0, 0, 512, 512);
  background.addColorStop(0, "#4b3423");
  background.addColorStop(0.45, "#6d4d31");
  background.addColorStop(1, "#2c1d14");
  context.fillStyle = background;
  context.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const shade = 54 + ((x * 13 + y * 17) % 46);
      context.fillStyle = `rgba(${shade + 55}, ${shade + 32}, ${shade + 12}, 0.88)`;
      context.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }

  context.strokeStyle = "rgba(248, 213, 154, 0.22)";
  context.lineWidth = 3;
  for (let offset = 0; offset <= 512; offset += 64) {
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset, 512);
    context.stroke();

    context.beginPath();
    context.moveTo(0, offset);
    context.lineTo(512, offset);
    context.stroke();
  }

  context.strokeStyle = "rgba(32, 18, 10, 0.38)";
  context.lineWidth = 2;
  for (let index = 0; index < 20; index += 1) {
    const startX = (index * 83) % 512;
    const startY = (index * 57) % 512;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(Math.min(512, startX + 20 + (index % 4) * 18), Math.min(512, startY + 34 + (index % 5) * 11));
    context.stroke();
  }

  texture.update(false);
  return texture;
}

/** Builds a ceremonial sun-glyph texture with transparent negative space. */
function createSunGlyphTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-procedural`, { width: 512, height: 512 }, scene, true);
  const context = texture.getContext();

  context.clearRect(0, 0, 512, 512);

  const glow = context.createRadialGradient(256, 256, 18, 256, 256, 180);
  glow.addColorStop(0, "rgba(255, 250, 232, 1)");
  glow.addColorStop(0.35, "rgba(255, 198, 92, 0.9)");
  glow.addColorStop(0.7, "rgba(255, 135, 54, 0.55)");
  glow.addColorStop(1, "rgba(255, 135, 54, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(256, 256, 180, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(255, 231, 177, 0.96)";
  context.lineWidth = 10;
  context.beginPath();
  context.arc(256, 256, 108, 0, Math.PI * 2);
  context.stroke();

  context.lineWidth = 6;
  for (let index = 0; index < 12; index += 1) {
    const angle = (Math.PI * 2 * index) / 12;
    const inner = 132;
    const outer = 212;
    context.beginPath();
    context.moveTo(256 + Math.cos(angle) * inner, 256 + Math.sin(angle) * inner);
    context.lineTo(256 + Math.cos(angle) * outer, 256 + Math.sin(angle) * outer);
    context.stroke();
  }

  context.fillStyle = "rgba(255, 241, 210, 0.98)";
  context.beginPath();
  context.arc(256, 256, 36, 0, Math.PI * 2);
  context.fill();

  texture.update(false);
  return texture;
}

/** Builds a spectral rune texture for the spirit-world showcase. */
function createSpiritRuneTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-procedural`, { width: 512, height: 512 }, scene, true);
  const context = texture.getContext();

  const background = context.createLinearGradient(0, 0, 512, 512);
  background.addColorStop(0, "rgba(15, 25, 44, 0.85)");
  background.addColorStop(1, "rgba(6, 11, 24, 0.65)");
  context.fillStyle = background;
  context.fillRect(0, 0, 512, 512);

  for (let column = 0; column < 6; column += 1) {
    const x = 52 + column * 78;
    for (let rune = 0; rune < 6; rune += 1) {
      const y = 40 + rune * 74 + ((column + rune) % 2) * 10;
      context.strokeStyle = `rgba(${96 + column * 18}, ${202 + rune * 6}, 255, 0.78)`;
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 24, y + 20);
      context.lineTo(x - 12, y + 48);
      context.lineTo(x + 28, y + 58);
      context.stroke();
    }
  }

  const veil = context.createRadialGradient(256, 256, 20, 256, 256, 240);
  veil.addColorStop(0, "rgba(112, 255, 244, 0.28)");
  veil.addColorStop(0.6, "rgba(72, 142, 255, 0.16)");
  veil.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = veil;
  context.fillRect(0, 0, 512, 512);

  texture.update(false);
  return texture;
}

/** Resolves special scaffold-only `procedural:` texture URLs. */
function createProceduralTexture(scene: Scene, url: string, label: string): Texture | null {
  switch (url) {
    case "procedural:boot-grid":
      return createBootGridTexture(scene, label);
    case "procedural:deferred-orb":
      return createDeferredOrbTexture(scene, label);
    case "procedural:temple-stone":
      return createTempleStoneTexture(scene, label);
    case "procedural:sun-glyph":
      return createSunGlyphTexture(scene, label);
    case "procedural:spirit-runes":
      return createSpiritRuneTexture(scene, label);
    default:
      return null;
  }
}

/** Generates a fallback checker texture when authored/procedural texture load fails. */
function createFallbackTexture(scene: Scene, label: string): Texture {
  const texture = new DynamicTexture(`${label}-fallback`, { width: 64, height: 64 }, scene, false);
  const context = texture.getContext();

  context.fillStyle = "#10192a";
  context.fillRect(0, 0, 64, 64);

  context.fillStyle = "#43d4ff";
  context.fillRect(0, 0, 32, 32);
  context.fillRect(32, 32, 32, 32);

  context.fillStyle = "#9b5cff";
  context.fillRect(32, 0, 32, 32);
  context.fillRect(0, 32, 32, 32);

  context.strokeStyle = "rgba(236, 251, 255, 0.7)";
  context.lineWidth = 3;
  context.strokeRect(1.5, 1.5, 61, 61);
  texture.update(false);

  return texture;
}

/** Retries a promise-returning operation a small number of times. */
async function retryAsync<T>(operation: () => Promise<T>, attempts = 2): Promise<T> {
  let lastError: unknown;

  for (let index = 0; index < attempts; index += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

/**
 * Centralized asset manager for the current scaffold.
 *
 * It supports manifest registration, phased preloading, texture fallbacks, and
 * scene-scoped caching for container assets.
 */
export class AssetManager {
  private readonly records = new Map<string, AssetRecord>();
  private readonly textureOwners = new WeakMap<BaseTexture, TextureOwnership>();
  private readonly materialOwners = new WeakMap<Material, MaterialOwnership>();
  private readonly runtimeResources = new Map<string, RuntimeResourceOwnership>();
  private readonly definitionsByPhase: Record<AssetPhase, AssetDefinition[]> = {
    boot: [],
    critical: [],
    deferred: []
  };

  /** Registers asset definitions for later loading. */
  register(definitions: AssetDefinition[]): void {
    for (const definition of definitions) {
      if (this.records.has(definition.id)) {
        throw new Error(`Duplicate asset id "${definition.id}".`);
      }

      this.records.set(definition.id, {
        definition,
        status: "registered"
      });
      this.definitionsByPhase[definition.phase].push(definition);
    }
  }

  /** Returns all assets assigned to the supplied preload phase. */
  listPhase(phase: AssetPhase): AssetDefinition[] {
    return [...this.definitionsByPhase[phase]];
  }

  /** Preloads every asset in a phase, capturing warnings instead of hard-failing the app. */
  async preloadPhase(phase: AssetPhase, scene?: Scene): Promise<void> {
    const assets = this.listPhase(phase);
    const failures: string[] = [];

    for (const definition of assets) {
      if (definition.kind === "container" && !scene) {
        continue;
      }

      try {
        await this.load(definition.id, scene);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${definition.id}: ${message}`);
        console.warn(`Asset preload failed for "${definition.id}" during ${phase} phase.`, error);
      }
    }

    if (failures.length > 0) {
      console.warn(`Completed ${phase} preload with ${failures.length} asset failure(s).`, failures);
    }
  }

  /** Loads a single asset by id, with kind-specific handling. */
  async load(id: string, scene?: Scene): Promise<LoadedAsset> {
    const record = this.requireRecord(id);

    if (record.definition.kind === "container") {
      return this.loadContainer(record, scene);
    }

    if (record.definition.kind === "texture" && !scene) {
      throw new Error(`Asset "${record.definition.id}" requires a Babylon scene to load a texture.`);
    }

    if (record.status === "ready" && record.value) {
      return record.value;
    }

    if (record.status === "loading" && record.promise) {
      return record.promise;
    }

    record.status = "loading";
    record.error = undefined;

    record.promise = (async () => {
      try {
        let value: LoadedAsset;

        switch (record.definition.kind) {
          case "texture": {
            try {
              const proceduralTexture = createProceduralTexture(scene!, record.definition.url, record.definition.id);
              value = proceduralTexture ?? (await retryAsync(() => textureFromUrl(scene!, record.definition.url)));
              this.registerTextureOwnership(value, record.definition, proceduralTexture ? "procedural" : "manifest");
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error);
              console.warn(
                `Texture asset "${record.definition.id}" failed to load from ${record.definition.url}; using generated fallback texture.`,
                message
              );
              value = createFallbackTexture(scene!, record.definition.id);
              this.registerTextureOwnership(value, record.definition, "fallback");
            }
            break;
          }
          case "binary": {
            const response = await retryAsync(() => fetch(record.definition.url));
            if (!response.ok) {
              throw new Error(`Failed to fetch asset: ${response.status} ${response.statusText}`);
            }
            value = await response.arrayBuffer();
            break;
          }
          default: {
            throw new Error(`Unsupported asset kind for "${id}".`);
          }
        }

        record.value = value;
        record.status = "ready";
        return value;
      } catch (error) {
        record.status = "failed";
        record.error = error instanceof Error ? error.message : String(error);
        throw error;
      } finally {
        record.promise = undefined;
      }
    })();

    return record.promise;
  }

  /** Loads a scene container using scene-specific caching. */
  private async loadContainer(record: AssetRecord, scene?: Scene): Promise<LoadedAsset> {
    if (!scene) {
      throw new Error(`Asset "${record.definition.id}" requires a Babylon scene to load a container.`);
    }

    const cachedValue = record.sceneValues?.get(scene);
    if (cachedValue) {
      return cachedValue;
    }

    const cachedPromise = record.scenePromises?.get(scene);
    if (cachedPromise) {
      return cachedPromise;
    }

    record.status = "loading";
    record.error = undefined;
    record.scenePromises ??= new WeakMap<Scene, Promise<LoadedAsset>>();
    record.sceneValues ??= new WeakMap<Scene, LoadedAsset>();

    const promise = (async () => {
      try {
        const { rootUrl, fileName } = splitAssetUrl(record.definition.url);
        const value = await retryAsync(() => SceneLoader.LoadAssetContainerAsync(rootUrl, fileName, scene));
        record.sceneValues!.set(scene, value);
        record.status = "ready";
        return value;
      } catch (error) {
        record.status = "failed";
        record.error = error instanceof Error ? error.message : String(error);
        throw error;
      } finally {
        record.scenePromises?.delete(scene);
      }
    })();

    record.scenePromises.set(scene, promise);
    return promise;
  }

  /** Returns a small aggregate snapshot used by the HUD and loading overlay. */
  getSnapshot(): AssetSnapshot {
    let registered = 0;
    let loading = 0;
    let ready = 0;
    let failed = 0;
    let failedContainers = 0;
    const failedContainerIds: string[] = [];

    for (const record of this.records.values()) {
      if (record.status === "registered") registered += 1;
      if (record.status === "loading") loading += 1;
      if (record.status === "ready") ready += 1;
      if (record.status === "failed") {
        failed += 1;

        if (record.definition.kind === "container") {
          failedContainers += 1;
          failedContainerIds.push(record.definition.id);
        }
      }
    }

    return {
      total: this.records.size,
      registered,
      loading,
      ready,
      failed,
      failedContainers,
      failedContainerIds
    };
  }

  /** Returns the current status of a registered asset. */
  getStatus(id: string): AssetStatus | undefined {
    return this.records.get(id)?.status;
  }

  /** Returns ownership metadata for a texture previously loaded by this manager. */
  getTextureOwnership(texture: BaseTexture): TextureOwnership | null {
    return this.textureOwners.get(texture) ?? null;
  }

  /** Returns ownership metadata for a runtime-created material when registered. */
  getMaterialOwnership(material: Material): MaterialOwnership | null {
    return this.materialOwners.get(material) ?? null;
  }

  /** Registers explicit ownership metadata for a runtime-created scene texture. */
  registerRuntimeTextureOwnership(texture: BaseTexture, ownership: TextureOwnership): void {
    this.textureOwners.set(texture, ownership);
  }

  /** Registers explicit ownership metadata for a runtime-created scene material. */
  registerRuntimeMaterialOwnership(material: Material, ownership: MaterialOwnership): void {
    this.materialOwners.set(material, ownership);
  }

  /** Registers explicit ownership metadata for a logical runtime resource. */
  registerRuntimeResourceOwnership(resourceKey: string, ownership: RuntimeResourceOwnership): void {
    this.runtimeResources.set(resourceKey, ownership);
  }

  /** Lists all registered logical runtime resources. */
  listRuntimeResourceOwnership(): RuntimeResourceOwnership[] {
    return [...this.runtimeResources.values()];
  }

  /** Returns an existing record or throws a descriptive error. */
  private requireRecord(id: string): AssetRecord {
    const record = this.records.get(id);
    if (!record) {
      throw new Error(`Asset "${id}" is not registered.`);
    }

    return record;
  }

  /** Associates a Babylon texture instance with the manifest entry that produced it. */
  private registerTextureOwnership(
    texture: BaseTexture,
    definition: AssetDefinition,
    sourceKind: TextureOwnership["sourceKind"]
  ): void {
    this.registerRuntimeTextureOwnership(texture, {
      assetId: definition.id,
      phase: definition.phase,
      owner: definition.owner,
      description: definition.description,
      sourceUrl: definition.url,
      sourceKind
    });
  }
}
