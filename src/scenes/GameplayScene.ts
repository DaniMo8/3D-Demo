import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { SpotLight } from "@babylonjs/core/Lights/spotLight";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import type { AppContext } from "../app/AppContext";
import type { QualitySettings } from "../config/quality";
import type { FrameTick } from "../core/FrameClock";
import type { SdfMaterial, SdfPortalBounds, SdfSceneDefinition } from "../sdf/SdfScene";
import { SdfPreviewRenderer } from "../sdf/SdfPreviewRenderer";
import {
  animateSdfPrimitive,
  createQualityScaledPortalBounds,
  createQualityScaledSdfEffects,
  createSdfBox,
  createSdfCapsule,
  createSdfCylinder,
  createSdfPlane,
  createSdfSphere,
  createSdfTorus
} from "../sdf/sdfAuthoring";
import { SDF_DEBUG_VIEWS, type SdfDebugView } from "../sdf/SdfTypes";
import { BaseScene } from "./BaseScene";
import { createGameplayTempleModel, type GameplayVec3 } from "./gameplayModel";

const TEMPLE_SDF_MATERIALS: readonly SdfMaterial[] = [
  { id: 0, label: "spirit sand", color: [0.14, 0.18, 0.24], receivesShadows: true, receivesAmbientOcclusion: true },
  { id: 1, label: "ether stone", color: [0.34, 0.43, 0.56], receivesShadows: true, receivesAmbientOcclusion: true },
  { id: 2, label: "veil glass", color: [0.42, 0.94, 1.0], receivesShadows: true, receivesAmbientOcclusion: true, reflective: true, reflectionStrength: 0.76, refractive: true, refractionStrength: 0.42, indexOfRefraction: 1.08, emissiveStrength: 0.22 },
  { id: 3, label: "sun-forged ring", color: [1.0, 0.78, 0.42], receivesShadows: true, receivesAmbientOcclusion: true, reflective: true, reflectionStrength: 0.72, emissiveStrength: 0.18 },
  { id: 4, label: "guardian plasma", color: [0.88, 0.58, 1.0], receivesShadows: false, receivesAmbientOcclusion: false, emissiveStrength: 0.34 },
  { id: 5, label: "crown orbs", color: [0.62, 1.0, 0.86], receivesShadows: false, receivesAmbientOcclusion: false, reflective: true, reflectionStrength: 0.4, emissiveStrength: 0.42 },
  { id: 6, label: "veil disc", color: [0.34, 0.86, 0.98], receivesShadows: false, receivesAmbientOcclusion: false, emissiveStrength: 0.52 }
] as const;

/**
 * Temple showcase gameplay scene.
 *
 * The mesh world is a stepped ceremonial shrine built to show off mesh
 * materials, lighting, glow, transparency, and authored architecture. The SDF
 * portal reveals a mirrored spirit-world interpretation of that same summit.
 */
export class GameplayScene extends BaseScene {
  private readonly freeCamera: FreeCamera;
  private readonly ambientLight: HemisphericLight;
  private readonly portalLight: SpotLight;
  private readonly backLight: SpotLight;
  private readonly brazierLights: PointLight[] = [];
  private readonly glowLayer: GlowLayer;
  private readonly sandMaterial: StandardMaterial;
  private readonly stoneMaterial: PBRMaterial;
  private readonly obsidianMaterial: PBRMaterial;
  private readonly goldMaterial: PBRMaterial;
  private readonly glyphMaterial: StandardMaterial;
  private readonly portalSurfaceMaterial: StandardMaterial;
  private readonly waterMaterial: PBRMaterial;
  private readonly flameMaterial: StandardMaterial;
  private readonly crystalMaterial: PBRMaterial;
  private readonly skyboxMaterial: StandardMaterial;
  private readonly templeModel = createGameplayTempleModel();
  private readonly animatedMeshes: Array<{
    readonly mesh: Mesh;
    readonly baseY: number;
    readonly rotationSpeed: number;
    readonly bobAmplitude: number;
    readonly bobSpeed: number;
    readonly phaseOffset: number;
  }> = [];
  private readonly animatedLights: Array<{ readonly light: PointLight; readonly baseIntensity: number; readonly phaseOffset: number }> = [];
  private stoneTexture: Texture | null = null;
  private spiritTexture: Texture | null = null;
  private portalSurfaceTexture: DynamicTexture | null = null;
  private skyboxTexture: DynamicTexture | null = null;
  private skyboxMesh: Mesh | null = null;
  private sdfPreview: SdfPreviewRenderer | null = null;
  private sdfDebugViewIndex = Math.max(0, SDF_DEBUG_VIEWS.indexOf("steps"));
  private shadowEffectEnabled = true;
  private ambientOcclusionEffectEnabled = true;
  private reflectionEffectEnabled = true;
  private playerOverlayEnabled = false;
  private templeGlowMesh: Mesh | null = null;
  private isSpiritWorld = false;
  private portalTransportCooldownSeconds = 0;

  constructor(context: AppContext) {
    super(context, "gameplay-scene");

    this.freeCamera = new FreeCamera("templeCamera", new Vector3(0, 0.82, -15.8), this.scene);
    this.freeCamera.minZ = 0.05;
    this.freeCamera.speed = 0;
    this.freeCamera.setTarget(new Vector3(0, 2.2, 10.6));

    this.scene.skipPointerMovePicking = true;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor = new Color3(0.76, 0.54, 0.34);
    this.scene.fogDensity = 0.012;

    this.ambientLight = new HemisphericLight("templeAmbient", new Vector3(0.05, 1, -0.18), this.scene);
    this.ambientLight.groundColor = new Color3(0.22, 0.14, 0.08);
    this.ambientLight.diffuse = new Color3(1.0, 0.92, 0.82);
    this.ambientLight.intensity = 0.62;

    this.portalLight = new SpotLight("portalSun", new Vector3(0, 11.5, 7.2), new Vector3(0, -1, 0.18), Math.PI / 3.8, 18, this.scene);
    this.portalLight.diffuse = new Color3(1, 0.91, 0.76);
    this.portalLight.intensity = 26;

    this.backLight = new SpotLight("spiritBackLight", new Vector3(0, 7.4, 14.8), new Vector3(0, -0.45, -1), Math.PI / 3.6, 16, this.scene);
    this.backLight.diffuse = new Color3(0.34, 0.76, 1.0);
    this.backLight.intensity = 8;

    this.glowLayer = new GlowLayer("templeGlow", this.scene, {
      blurKernelSize: 32,
      mainTextureFixedSize: 512
    });
    this.glowLayer.intensity = 0.42;
    this.context.assets.registerRuntimeResourceOwnership("scene:gameplay-glow-layer", {
      assetId: "scene:gameplay-glow-layer",
      owner: "temple glow layer",
      description: "Gameplay-scene glow layer used to accent emissive temple and spirit-world showcase elements.",
      sourceKind: "scene-owned"
    });

    this.sandMaterial = new StandardMaterial("templeSandMaterial", this.scene);
    this.sandMaterial.diffuseColor = new Color3(0.44, 0.31, 0.18);
    this.sandMaterial.emissiveColor = new Color3(0.016, 0.01, 0.006);
    this.sandMaterial.specularColor = new Color3(0.03, 0.02, 0.01);

    this.stoneMaterial = new PBRMaterial("templeStoneMaterial", this.scene);
    this.stoneMaterial.albedoColor = new Color3(0.64, 0.5, 0.34);
    this.stoneMaterial.metallic = 0.02;
    this.stoneMaterial.roughness = 0.82;

    this.obsidianMaterial = new PBRMaterial("templeObsidianMaterial", this.scene);
    this.obsidianMaterial.albedoColor = new Color3(0.06, 0.07, 0.09);
    this.obsidianMaterial.metallic = 0.32;
    this.obsidianMaterial.roughness = 0.16;
    this.obsidianMaterial.emissiveColor = new Color3(0.04, 0.025, 0.01);

    this.goldMaterial = new PBRMaterial("templeGoldMaterial", this.scene);
    this.goldMaterial.albedoColor = new Color3(0.86, 0.64, 0.2);
    this.goldMaterial.metallic = 0.96;
    this.goldMaterial.roughness = 0.18;
    this.goldMaterial.emissiveColor = new Color3(0.04, 0.022, 0.008);

    this.glyphMaterial = new StandardMaterial("templeGlyphMaterial", this.scene);
    this.glyphMaterial.diffuseColor = new Color3(0.92, 0.72, 0.38);
    this.glyphMaterial.emissiveColor = new Color3(0.34, 0.2, 0.06);
    this.glyphMaterial.specularColor = new Color3(0.02, 0.02, 0.02);
    this.glyphMaterial.backFaceCulling = false;
    this.glyphMaterial.alpha = 0.92;

    this.portalSurfaceMaterial = new StandardMaterial("templePortalSurfaceMaterial", this.scene);
    this.portalSurfaceMaterial.diffuseColor = new Color3(0.22, 0.56, 0.7);
    this.portalSurfaceMaterial.emissiveColor = new Color3(0.14, 0.42, 0.52);
    this.portalSurfaceMaterial.specularColor = new Color3(0, 0, 0);
    this.portalSurfaceMaterial.alpha = 0.76;
    this.portalSurfaceMaterial.backFaceCulling = false;
    this.portalSurfaceMaterial.disableLighting = true;
    this.portalSurfaceMaterial.disableDepthWrite = true;

    this.waterMaterial = new PBRMaterial("templeWaterMaterial", this.scene);
    this.waterMaterial.albedoColor = new Color3(0.12, 0.34, 0.42);
    this.waterMaterial.metallic = 0.08;
    this.waterMaterial.roughness = 0.18;
    this.waterMaterial.alpha = 0.78;
    this.waterMaterial.emissiveColor = new Color3(0.04, 0.12, 0.14);

    this.flameMaterial = new StandardMaterial("templeFlameMaterial", this.scene);
    this.flameMaterial.diffuseColor = new Color3(1, 0.66, 0.3);
    this.flameMaterial.emissiveColor = new Color3(0.72, 0.34, 0.08);
    this.flameMaterial.specularColor = new Color3(0, 0, 0);

    this.crystalMaterial = new PBRMaterial("templeCrystalMaterial", this.scene);
    this.crystalMaterial.albedoColor = new Color3(0.36, 0.92, 1.0);
    this.crystalMaterial.metallic = 0.08;
    this.crystalMaterial.roughness = 0.08;
    this.crystalMaterial.alpha = 0.74;
    this.crystalMaterial.emissiveColor = new Color3(0.08, 0.22, 0.26);

    this.skyboxMaterial = new StandardMaterial("meshRealmSkyboxMaterial", this.scene);
    this.skyboxMaterial.backFaceCulling = false;
    this.skyboxMaterial.disableLighting = true;
    this.skyboxMaterial.diffuseColor = Color3.White();
    this.skyboxMaterial.emissiveColor = Color3.White();
    this.skyboxMaterial.specularColor = Color3.Black();
    this.skyboxMaterial.fogEnabled = false;

    this.registerMaterialOwnership(this.sandMaterial, "scene:gameplay-sand-material", "temple sand material", "Gameplay-scene desert floor material.");
    this.registerMaterialOwnership(this.stoneMaterial, "scene:gameplay-stone-material", "temple stone material", "Gameplay-scene stepped temple stone material.");
    this.registerMaterialOwnership(this.obsidianMaterial, "scene:gameplay-obsidian-material", "temple obsidian material", "Gameplay-scene altar and path obsidian material.");
    this.registerMaterialOwnership(this.goldMaterial, "scene:gameplay-gold-material", "temple gold material", "Gameplay-scene gilded trim and portal frame material.");
    this.registerMaterialOwnership(this.glyphMaterial, "scene:gameplay-glyph-material", "temple glyph material", "Gameplay-scene emissive glyph banner material.");
    this.registerMaterialOwnership(this.portalSurfaceMaterial, "scene:gameplay-portal-surface-material", "temple portal surface material", "Gameplay-scene flat circular gate surface used to visually match the spirit-world gate.");
    this.registerMaterialOwnership(this.waterMaterial, "scene:gameplay-water-material", "temple water material", "Gameplay-scene reflective spirit-channel material.");
    this.registerMaterialOwnership(this.flameMaterial, "scene:gameplay-flame-material", "temple flame material", "Gameplay-scene brazier flame material.");
    this.registerMaterialOwnership(this.crystalMaterial, "scene:gameplay-crystal-material", "temple crystal material", "Gameplay-scene floating crystal accent material.");
    this.registerMaterialOwnership(this.skyboxMaterial, "scene:gameplay-skybox-material", "mesh realm skybox material", "Gameplay-scene skydome material used for the material-world backdrop.");

    this.buildMeshRealmSkybox();
    this.buildTempleTerrain();
    this.buildTempleGroundScenery();
    this.buildTempleColumns();
    this.buildTempleBraziers();
    this.buildTempleBanners();
    this.buildTempleCrystals();
    this.buildTemplePortalDais();
  }

  get camera() {
    return this.freeCamera;
  }

  protected onInit(): void {
    this.scene.activeCamera = this.freeCamera;
    this.scene.collisionsEnabled = true;
    this.applyQualityVisuals(this.context.config.quality);
    this.applyWorldVisualState();
    this.applyEffectDefaults(this.context.config.quality);
    this.syncSdfPreview(this.context.config.quality);
    void this.applyShowcaseTextures();
  }

  protected onUpdate(frame: FrameTick): void {
    this.handleRuntimeShortcuts();
    this.updatePortalTransport(frame);

    for (const entry of this.animatedMeshes) {
      entry.mesh.rotation.y += frame.deltaSeconds * entry.rotationSpeed;
      entry.mesh.position.y = entry.baseY + Math.sin(frame.elapsedSeconds * entry.bobSpeed + entry.phaseOffset) * entry.bobAmplitude;
    }

    for (const entry of this.animatedLights) {
      entry.light.intensity = entry.baseIntensity * (0.88 + Math.sin(frame.elapsedSeconds * 3.2 + entry.phaseOffset) * 0.12);
    }

    if (this.templeGlowMesh) {
      this.templeGlowMesh.rotation.z += frame.deltaSeconds * 0.18;
    }

    this.sdfPreview?.update(frame.elapsedSeconds);
    this.sdfPreview?.setScene(this.createSpiritTempleScene(frame.elapsedSeconds));
  }

  protected override onDispose(): void {
    this.sdfPreview?.dispose();
    this.sdfPreview = null;
    this.portalSurfaceTexture?.dispose();
    this.portalSurfaceTexture = null;
    this.skyboxTexture?.dispose();
    this.skyboxTexture = null;
    this.skyboxMesh = null;
    this.glowLayer.dispose();
  }

  protected override onQualityChanged(settings: QualitySettings): void {
    this.applyQualityVisuals(settings);
    this.applyWorldVisualState();
    this.applyEffectDefaults(settings);
    this.syncSdfPreview(settings);
  }

  protected override onCycleSdfDebugView(): void {
    this.sdfDebugViewIndex = (this.sdfDebugViewIndex + 1) % SDF_DEBUG_VIEWS.length;
    this.sdfPreview?.setDebugView(SDF_DEBUG_VIEWS[this.sdfDebugViewIndex]);
  }

  protected override onGetSdfDebugView(): SdfDebugView {
    return SDF_DEBUG_VIEWS[this.sdfDebugViewIndex];
  }

  protected override onGetSdfSummary(): string {
    if (!this.context.config.quality.sdfEnabled) {
      return "disabled";
    }

    if (!this.context.renderer.capabilities.featureMatrix.sdfPreview) {
      return `disabled on ${this.context.renderer.backend}`;
    }

    const status = this.sdfPreview?.getStatus();
    if (status === "failed") {
      return "fallback to mesh-only";
    }

    if (status === "initializing") {
      return "initializing";
    }

    const overlayLabel = this.playerOverlayEnabled ? "overlay on" : "overlay off";

    return this.isSpiritWorld
      ? `spirit world • ${overlayLabel}`
      : this.context.config.quality.tier === "high"
        ? `stargate active • ${overlayLabel} • mirrored spirit temple`
        : `stargate active • ${overlayLabel} • spirit temple`;
  }

  protected override onIsSdfDebugAvailable(): boolean {
    return this.context.config.quality.sdfEnabled
      && this.context.renderer.capabilities.featureMatrix.sdfPreview
      && this.sdfPreview?.getStatus() !== "failed";
  }

  protected override onGetSdfEffectsSummary(): string {
    if (!this.onIsSdfDebugAvailable()) {
      return "inactive";
    }

    if (this.context.config.quality.tier === "low") {
      return "spirit mirror active";
    }

    if (this.context.config.quality.tier === "medium") {
      return `${this.shadowEffectEnabled ? "shadow on" : "shadow off"} • ${this.ambientOcclusionEffectEnabled ? "ao on" : "ao off"}`;
    }

    return `${this.shadowEffectEnabled ? "shadow on" : "shadow off"} • ${this.ambientOcclusionEffectEnabled ? "ao on" : "ao off"} • ${this.reflectionEffectEnabled ? "refl/refr on" : "refl/refr off"}`;
  }

  protected override onGetSdfMaterialLegend(): string {
    return TEMPLE_SDF_MATERIALS.map((material) => material.label ?? `mat ${material.id}`).join(" • ");
  }

  protected override onGetSdfEffectToggleState(): {
    readonly shadows: boolean;
    readonly ambientOcclusion: boolean;
    readonly reflections: boolean;
    readonly shadowInteractive: boolean;
    readonly ambientOcclusionInteractive: boolean;
    readonly reflectionInteractive: boolean;
  } {
    const featureMatrix = this.context.renderer.capabilities.featureMatrix;
    const interactive = this.context.config.quality.sdfEnabled
      && featureMatrix.sdfPreview;

    return {
      shadows: this.shadowEffectEnabled,
      ambientOcclusion: this.ambientOcclusionEffectEnabled,
      reflections: this.reflectionEffectEnabled,
      shadowInteractive: interactive,
      ambientOcclusionInteractive: interactive,
      reflectionInteractive: interactive && this.context.config.quality.tier === "high" && featureMatrix.reflectionLite
    };
  }

  protected override onToggleSdfShadows(): void {
    if (!this.onIsSdfDebugAvailable()) {
      return;
    }

    this.shadowEffectEnabled = !this.shadowEffectEnabled;
  }

  protected override onToggleSdfAmbientOcclusion(): void {
    if (!this.onIsSdfDebugAvailable()) {
      return;
    }

    this.ambientOcclusionEffectEnabled = !this.ambientOcclusionEffectEnabled;
  }

  protected override onToggleSdfReflections(): void {
    if (!this.onIsSdfDebugAvailable()) {
      return;
    }

    if (this.context.config.quality.tier !== "high" || !this.context.renderer.capabilities.featureMatrix.reflectionLite) {
      return;
    }

    this.reflectionEffectEnabled = !this.reflectionEffectEnabled;
  }

  private buildTempleTerrain(): void {
    const duneField = MeshBuilder.CreateGround("templeDuneField", { width: 42, height: 48 }, this.scene);
    duneField.position.y = -2.55;
    duneField.material = this.sandMaterial;
    this.enableWalkableSurface(duneField);
    this.enableCollision(duneField);

    const centralCauseway = MeshBuilder.CreateBox("templeCauseway", { width: 2.85, height: 0.05, depth: 19.8 }, this.scene);
    centralCauseway.position.set(0, -2.605, 1.5);
    centralCauseway.material = this.obsidianMaterial;
    this.enableWalkableSurface(centralCauseway);
    this.enableCollision(centralCauseway);

    const causewayLanding = MeshBuilder.CreateBox("templeCausewayLanding", { width: 4.4, height: 0.08, depth: 3.4 }, this.scene);
    causewayLanding.position.set(0, -2.585, -6.2);
    causewayLanding.material = this.obsidianMaterial;
    this.enableWalkableSurface(causewayLanding);
    this.enableCollision(causewayLanding);

    const spiritChannel = MeshBuilder.CreateBox("templeSpiritChannel", { width: 0.9, height: 0.03, depth: 16.8 }, this.scene);
    spiritChannel.position.set(0, -2.575, 2.9);
    spiritChannel.material = this.waterMaterial;

    for (const terrace of this.templeModel.terraces) {
      const mesh = MeshBuilder.CreateBox(`terrace-${terrace.id}`, {
        width: terrace.size[0] * 2,
        height: terrace.size[1] * 2,
        depth: terrace.size[2] * 2
      }, this.scene);
      mesh.position = this.toVector3(terrace.position);
      mesh.material = this.stoneMaterial;
      this.enableWalkableSurface(mesh);
      this.enableCollision(mesh);
    }

    for (const step of this.templeModel.steps) {
      const mesh = MeshBuilder.CreateBox(`summit-${step.id}`, {
        width: step.size[0] * 2,
        height: step.size[1] * 2,
        depth: step.size[2] * 2
      }, this.scene);
      mesh.position = this.toVector3(step.position);
      mesh.material = this.goldMaterial;
      this.enableWalkableSurface(mesh);
      this.enableCollision(mesh);
    }

    const faceRamps = [
      {
        name: "templeFrontFaceRamp",
        dimensions: { width: 4.4, height: 0.36, depth: 10.8 },
        position: new Vector3(0, 0.18, 6.05),
        rotationX: -0.31,
        rotationZ: 0
      },
      {
        name: "templeRearFaceRamp",
        dimensions: { width: 4.4, height: 0.36, depth: 10.8 },
        position: new Vector3(0, 0.18, 15.65),
        rotationX: 0.31,
        rotationZ: 0
      },
      {
        name: "templeLeftFaceRamp",
        dimensions: { width: 10.8, height: 0.36, depth: 4.4 },
        position: new Vector3(-4.8, 0.18, 10.85),
        rotationX: 0,
        rotationZ: 0.31
      },
      {
        name: "templeRightFaceRamp",
        dimensions: { width: 10.8, height: 0.36, depth: 4.4 },
        position: new Vector3(4.8, 0.18, 10.85),
        rotationX: 0,
        rotationZ: -0.31
      }
    ] as const;

    for (const ramp of faceRamps) {
      const mesh = MeshBuilder.CreateBox(ramp.name, ramp.dimensions, this.scene);
      mesh.position = ramp.position;
      mesh.rotation.x = ramp.rotationX;
      mesh.rotation.z = ramp.rotationZ;
      mesh.isVisible = false;
      this.enableWalkableSurface(mesh);
      this.enableCollision(mesh);
    }

    const rearSteps = this.createRearStepSpecs();
    for (const step of rearSteps) {
      const mesh = MeshBuilder.CreateBox(`rear-${step.id}`, {
        width: step.size[0] * 2,
        height: step.size[1] * 2,
        depth: step.size[2] * 2
      }, this.scene);
      mesh.position = this.toVector3(step.position);
      mesh.material = this.goldMaterial;
      this.enableWalkableSurface(mesh);
      this.enableCollision(mesh);
    }

    const rearRamp = MeshBuilder.CreateBox("templeRearRamp", {
      width: 2.55,
      height: 0.3,
      depth: 4.6
    }, this.scene);
    rearRamp.position.set(0, 1.46, 12.52);
    rearRamp.rotation.x = 0.22;
    rearRamp.isVisible = false;
    this.enableWalkableSurface(rearRamp);
    this.enableCollision(rearRamp);

  }

  private buildTempleGroundScenery(): void {
    const obeliskPositions: readonly GameplayVec3[] = [
      [-8.1, -1.2, -7.6],
      [8.1, -1.2, -7.6],
      [-8.1, -1.0, 6.2],
      [8.1, -1.0, 6.2]
    ];

    for (const [index, position] of obeliskPositions.entries()) {
      const shaft = MeshBuilder.CreateBox(`ground-obelisk-${index}`, {
        width: 0.95,
        height: 3.1,
        depth: 0.95
      }, this.scene);
      shaft.position = this.toVector3(position);
      shaft.material = this.stoneMaterial;

      const cap = MeshBuilder.CreatePolyhedron(`ground-obelisk-cap-${index}`, {
        type: 0,
        size: 0.82,
        sizeY: 1.25
      }, this.scene);
      cap.position = new Vector3(position[0], position[1] + 2.05, position[2]);
      cap.material = this.goldMaterial;
    }

    const markerPositions: readonly GameplayVec3[] = [
      [-10.4, -1.95, -2.2],
      [10.4, -1.95, -2.2],
      [-10.2, -1.85, 2.8],
      [10.2, -1.85, 2.8]
    ];

    for (const [index, position] of markerPositions.entries()) {
      const stone = MeshBuilder.CreateCylinder(`ground-marker-${index}`, {
        height: 1.1,
        diameterTop: 0.78,
        diameterBottom: 1.05,
        tessellation: 12
      }, this.scene);
      stone.position = this.toVector3(position);
      stone.material = this.obsidianMaterial;
    }
  }

  private buildTempleColumns(): void {
    for (const column of this.templeModel.columns) {
      if (column.id.startsWith("summit-")) {
        continue;
      }

      const shaft = MeshBuilder.CreateCylinder(`column-${column.id}`, {
        height: column.height,
        diameter: column.diameter,
        tessellation: 20
      }, this.scene);
      shaft.position = this.toVector3(column.position);
      shaft.material = this.stoneMaterial;
      this.enableCollision(shaft);

      const base = MeshBuilder.CreateCylinder(`column-base-${column.id}`, {
        height: 0.24,
        diameterTop: column.diameter * 1.22,
        diameterBottom: column.diameter * 1.32,
        tessellation: 20
      }, this.scene);
      base.position = new Vector3(column.position[0], column.position[1] - column.height * 0.5 - 0.12, column.position[2]);
      base.material = this.goldMaterial;
      this.enableCollision(base);

      const capital = MeshBuilder.CreateCylinder(`column-capital-${column.id}`, {
        height: 0.24,
        diameterTop: column.diameter * 1.3,
        diameterBottom: column.diameter * 1.2,
        tessellation: 20
      }, this.scene);
      capital.position = new Vector3(column.position[0], column.position[1] + column.height * 0.5 + 0.12, column.position[2]);
      capital.material = this.goldMaterial;
      this.enableCollision(capital);
    }
  }

  private buildTempleBraziers(): void {
    for (const brazier of this.templeModel.braziers) {
      const base = MeshBuilder.CreateCylinder(`brazier-base-${brazier.id}`, {
        height: 0.7,
        diameterTop: 0.5,
        diameterBottom: 0.72,
        tessellation: 16
      }, this.scene);
      base.position = this.toVector3(brazier.position);
      base.material = this.obsidianMaterial;

      const bowl = MeshBuilder.CreateCylinder(`brazier-bowl-${brazier.id}`, {
        height: 0.22,
        diameterTop: 0.9,
        diameterBottom: 0.65,
        tessellation: 20
      }, this.scene);
      bowl.position = new Vector3(brazier.position[0], brazier.position[1] + 0.34, brazier.position[2]);
      bowl.material = this.goldMaterial;

      const flame = MeshBuilder.CreateSphere(`brazier-flame-${brazier.id}`, { diameter: brazier.flameHeight, segments: 18 }, this.scene);
      flame.position = new Vector3(brazier.position[0], brazier.position[1] + 0.76, brazier.position[2]);
      flame.scaling.y = 1.4;
      flame.material = this.flameMaterial;
      this.animatedMeshes.push({
        mesh: flame,
        baseY: flame.position.y,
        rotationSpeed: 0.4,
        bobAmplitude: 0.08,
        bobSpeed: 2.8,
        phaseOffset: brazier.position[0]
      });

      const light = new PointLight(`brazier-light-${brazier.id}`, flame.position.clone(), this.scene);
      light.diffuse = new Color3(1, 0.72, 0.4);
      light.range = 9;
      light.intensity = brazier.position[1] > 1 ? 14 : 11;
      this.brazierLights.push(light);
      this.animatedLights.push({ light, baseIntensity: light.intensity, phaseOffset: brazier.position[2] * 0.3 });
    }
  }

  private buildTempleBanners(): void {
    for (const banner of this.templeModel.banners) {
      const plane = MeshBuilder.CreatePlane(`banner-${banner.id}`, {
        width: banner.size[0],
        height: banner.size[1]
      }, this.scene);
      plane.position = this.toVector3(banner.position);
      plane.rotation.y = banner.rotationY;
      plane.rotation.z = banner.position[0] < 0 ? 0.04 : -0.04;
      plane.material = this.glyphMaterial;
    }
  }

  private buildTempleCrystals(): void {
    for (const crystal of this.templeModel.crystals) {
      const mesh = MeshBuilder.CreatePolyhedron(`crystal-${crystal.id}`, {
        type: 1,
        size: crystal.size,
        sizeX: 0.72,
        sizeY: 1.42,
        sizeZ: 0.72
      }, this.scene);
      mesh.position = this.toVector3(crystal.position);
      mesh.material = this.crystalMaterial;
      this.animatedMeshes.push({
        mesh,
        baseY: mesh.position.y,
        rotationSpeed: crystal.rotationSpeed,
        bobAmplitude: crystal.bobAmplitude,
        bobSpeed: crystal.bobSpeed,
        phaseOffset: crystal.phaseOffset
      });

      const halo = MeshBuilder.CreateTorus(`crystal-halo-${crystal.id}`, {
        diameter: crystal.size * 1.85,
        thickness: crystal.size * 0.09,
        tessellation: 34
      }, this.scene);
      halo.position = new Vector3(crystal.position[0], crystal.position[1] - 0.35, crystal.position[2]);
      halo.rotation.x = Math.PI / 2;
      halo.material = this.goldMaterial;
      this.animatedMeshes.push({
        mesh: halo,
        baseY: halo.position.y,
        rotationSpeed: -crystal.rotationSpeed * 0.65,
        bobAmplitude: crystal.bobAmplitude * 0.6,
        bobSpeed: crystal.bobSpeed,
        phaseOffset: crystal.phaseOffset + 0.7
      });
    }
  }

  private buildTemplePortalDais(): void {
    const portal = this.templeModel.portal;

    const dais = MeshBuilder.CreateBox("portalDais", {
      width: portal.daisSize[0] * 2,
      height: portal.daisSize[1] * 2,
      depth: portal.daisSize[2] * 2
    }, this.scene);
    dais.position = this.toVector3(portal.daisPosition);
    dais.material = this.obsidianMaterial;
    this.enableWalkableSurface(dais);
    this.enableCollision(dais);

    const archOuter = MeshBuilder.CreateTorus("portalArchOuter", {
      diameter: portal.archRadius * 2.16,
      thickness: portal.archMinorRadius * 2.55,
      tessellation: 72
    }, this.scene);
    archOuter.position = this.toVector3(portal.archPosition);
    archOuter.rotation.x = Math.PI / 2;
    archOuter.material = this.obsidianMaterial;

    const arch = MeshBuilder.CreateTorus("portalArch", {
      diameter: portal.archRadius * 2,
      thickness: portal.archMinorRadius * 2.15,
      tessellation: 72
    }, this.scene);
    arch.position = this.toVector3(portal.archPosition);
    arch.rotation.x = Math.PI / 2;
    arch.material = this.goldMaterial;

    const portalSurface = MeshBuilder.CreateDisc("portalSurface", {
      radius: Math.max(0.5, portal.archRadius - portal.archMinorRadius * 1.52),
      tessellation: 72
    }, this.scene);
    portalSurface.position = new Vector3(portal.archPosition[0], portal.archPosition[1], portal.archPosition[2] - 0.02);
    portalSurface.material = this.portalSurfaceMaterial;

    const portalTexture = new DynamicTexture("templePortalSurfaceTexture", { width: 512, height: 512 }, this.scene, true);
    const context = portalTexture.getContext();
    context.clearRect(0, 0, 512, 512);

    const field = context.createRadialGradient(256, 256, 36, 256, 256, 228);
    field.addColorStop(0, "rgba(118, 220, 252, 0.9)");
    field.addColorStop(0.68, "rgba(76, 184, 226, 0.84)");
    field.addColorStop(0.94, "rgba(34, 110, 154, 0.38)");
    field.addColorStop(1, "rgba(10, 34, 52, 0.02)");
    context.fillStyle = field;
    context.beginPath();
    context.arc(256, 256, 226, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(226, 248, 255, 0.34)";
    context.lineWidth = 2.4;
    for (let radius = 64; radius <= 204; radius += 52) {
      context.beginPath();
      context.arc(256, 256, radius, 0, Math.PI * 2);
      context.stroke();
    }

    context.strokeStyle = "rgba(176, 234, 255, 0.14)";
    context.lineWidth = 1.1;
    for (let angle = 0; angle < 8; angle += 1) {
      const theta = (Math.PI * 2 * angle) / 8;
      context.beginPath();
      context.moveTo(256 + Math.cos(theta) * 54, 256 + Math.sin(theta) * 54);
      context.lineTo(256 + Math.cos(theta) * 210, 256 + Math.sin(theta) * 210);
      context.stroke();
    }

    context.strokeStyle = "rgba(242, 252, 255, 0.5)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(256, 256, 224, 0, Math.PI * 2);
    context.stroke();

    portalTexture.update(false);
    this.portalSurfaceMaterial.diffuseTexture = portalTexture;
    this.portalSurfaceMaterial.emissiveTexture = portalTexture;
    this.portalSurfaceTexture = portalTexture;
    this.context.assets.registerRuntimeTextureOwnership(portalTexture, {
      assetId: "scene:gameplay-portal-surface-texture",
      owner: "mesh gate surface texture",
      description: "Gameplay-scene flat circular gate texture used as a non-occluding fallback behind the hybrid portal compositor.",
      sourceUrl: "scene:gameplay-portal-surface-texture",
      sourceKind: "scene-owned"
    });

    this.templeGlowMesh = arch;
  }

  private buildMeshRealmSkybox(): void {
    const skybox = MeshBuilder.CreateSphere("meshRealmSkybox", {
      diameter: 260,
      segments: 32
    }, this.scene);
    skybox.infiniteDistance = true;
    skybox.isPickable = false;
    skybox.material = this.skyboxMaterial;
    this.skyboxMesh = skybox;

    const skyTexture = new DynamicTexture("meshRealmSkyboxTexture", { width: 1024, height: 1024 }, this.scene, false);
    const context = skyTexture.getContext();
    const gradient = context.createLinearGradient(0, 0, 0, 1024);
    gradient.addColorStop(0, "#8fd0ff");
    gradient.addColorStop(0.45, "#4f86c8");
    gradient.addColorStop(0.72, "#203b67");
    gradient.addColorStop(1, "#0a1424");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1024, 1024);

    const haze = context.createRadialGradient(512, 290, 40, 512, 290, 420);
    haze.addColorStop(0, "rgba(255, 235, 188, 0.95)");
    haze.addColorStop(0.2, "rgba(255, 209, 132, 0.44)");
    haze.addColorStop(0.65, "rgba(255, 180, 110, 0.08)");
    haze.addColorStop(1, "rgba(255, 180, 110, 0)");
    context.fillStyle = haze;
    context.fillRect(0, 0, 1024, 1024);

    for (let index = 0; index < 42; index += 1) {
      const x = (index * 173) % 1024;
      const y = 72 + ((index * 97) % 380);
      const radius = 1.4 + (index % 3) * 0.8;
      context.fillStyle = index % 5 === 0 ? "rgba(255, 225, 190, 0.6)" : "rgba(255, 255, 255, 0.45)";
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    context.fillStyle = "rgba(18, 28, 44, 0.42)";
    context.fillRect(0, 770, 1024, 254);

    skyTexture.update(false);
    this.skyboxMaterial.diffuseTexture = skyTexture;
    this.skyboxMaterial.emissiveTexture = skyTexture;
    this.skyboxTexture = skyTexture;
    this.context.assets.registerRuntimeTextureOwnership(skyTexture, {
      assetId: "scene:gameplay-skybox-texture",
      owner: "mesh realm skybox texture",
      description: "Gameplay-scene generated sky texture for the material-world backdrop.",
      sourceUrl: "scene:gameplay-skybox-texture",
      sourceKind: "scene-owned"
    });
  }

  /** Registers explicit ownership for scene-created materials used by audits. */
  private registerMaterialOwnership(material: StandardMaterial | PBRMaterial, assetId: string, owner: string, description: string): void {
    this.context.assets.registerRuntimeMaterialOwnership(material, {
      assetId,
      owner,
      description,
      sourceKind: "scene-owned"
    });
  }

  private async applyShowcaseTextures(): Promise<void> {
    const [stoneAsset, glyphAsset, spiritAsset] = await Promise.allSettled([
      this.context.assets.load("temple-stone", this.scene),
      this.context.assets.load("sun-glyph", this.scene),
      this.context.assets.load("spirit-runes", this.scene)
    ]);

    if (stoneAsset.status === "fulfilled" && stoneAsset.value instanceof Texture) {
      const stoneTexture = stoneAsset.value;
      stoneTexture.wrapU = Texture.WRAP_ADDRESSMODE;
      stoneTexture.wrapV = Texture.WRAP_ADDRESSMODE;
      stoneTexture.uScale = 5.5;
      stoneTexture.vScale = 5.5;
      stoneTexture.level = 0.76;
      this.stoneMaterial.albedoTexture = stoneTexture;
      this.sandMaterial.diffuseTexture = stoneTexture;
      this.stoneTexture = stoneTexture;
    } else if (stoneAsset.status === "rejected") {
      console.warn("Failed to apply temple stone texture.", stoneAsset.reason);
    }

    if (glyphAsset.status === "fulfilled" && glyphAsset.value instanceof Texture) {
      const glyphTexture = glyphAsset.value;
      glyphTexture.wrapU = Texture.CLAMP_ADDRESSMODE;
      glyphTexture.wrapV = Texture.CLAMP_ADDRESSMODE;
      glyphTexture.hasAlpha = true;
      glyphTexture.level = 0.92;
      this.glyphMaterial.diffuseTexture = glyphTexture;
      this.glyphMaterial.emissiveTexture = glyphTexture;
      this.glyphMaterial.opacityTexture = glyphTexture;
      this.obsidianMaterial.emissiveTexture = glyphTexture;
    } else if (glyphAsset.status === "rejected") {
      console.warn("Failed to apply temple glyph texture.", glyphAsset.reason);
    }

    if (spiritAsset.status === "fulfilled" && spiritAsset.value instanceof Texture) {
      const spiritTexture = spiritAsset.value;
      spiritTexture.wrapU = Texture.WRAP_ADDRESSMODE;
      spiritTexture.wrapV = Texture.WRAP_ADDRESSMODE;
      spiritTexture.uScale = 3.2;
      spiritTexture.vScale = 6.4;
      spiritTexture.level = 0.66;
      spiritTexture.hasAlpha = true;
      this.waterMaterial.albedoTexture = spiritTexture;
      this.waterMaterial.emissiveTexture = spiritTexture;
      this.crystalMaterial.albedoTexture = spiritTexture;
      this.crystalMaterial.emissiveTexture = spiritTexture;
      this.spiritTexture = spiritTexture;
    } else if (spiritAsset.status === "rejected") {
      console.warn("Failed to apply spirit rune texture.", spiritAsset.reason);
    }
  }

  private handleRuntimeShortcuts(): void {
    if (this.context.input.consumeKeyPress("KeyQ")) {
      this.playerOverlayEnabled = !this.playerOverlayEnabled;
      this.syncSdfPreview(this.context.config.quality);
    }

    if (this.context.input.consumeKeyPress("KeyE")) {
      this.onCycleSdfDebugView();
    }
  }

  private syncSdfPreview(settings: QualitySettings): void {
    const sdfSupported = settings.sdfEnabled
      && this.context.renderer.capabilities.featureMatrix.sdfPreview;

    if (sdfSupported) {
      if (!this.sdfPreview) {
        this.sdfPreview = new SdfPreviewRenderer(this.freeCamera, true, this.context.assets);
      }

      this.sdfPreview.setEnabled(true);
      this.sdfPreview.setDebugView(SDF_DEBUG_VIEWS[this.sdfDebugViewIndex]);
      this.sdfPreview.setScene(this.createSpiritTempleScene(0));
      return;
    }

    this.sdfPreview?.dispose();
    this.sdfPreview = null;
  }

  private applyQualityVisuals(settings: QualitySettings): void {
    this.scene.fogDensity = settings.tier === "low" ? 0.018 : settings.tier === "medium" ? 0.014 : 0.011;
    this.ambientLight.intensity = settings.tier === "low" ? 0.46 : settings.tier === "medium" ? 0.58 : 0.68;
    this.portalLight.intensity = settings.tier === "low" ? 18 : settings.tier === "medium" ? 24 : 30;
    this.backLight.intensity = settings.tier === "low" ? 5 : settings.tier === "medium" ? 7 : 9.5;
    this.glowLayer.intensity = settings.tier === "low" ? 0.22 : settings.tier === "medium" ? 0.34 : 0.46;
    this.goldMaterial.roughness = settings.tier === "low" ? 0.26 : settings.tier === "medium" ? 0.18 : 0.12;
    this.obsidianMaterial.roughness = settings.tier === "low" ? 0.24 : settings.tier === "medium" ? 0.16 : 0.1;
    this.waterMaterial.alpha = settings.tier === "low" ? 0.64 : settings.tier === "medium" ? 0.72 : 0.82;
    this.crystalMaterial.alpha = settings.tier === "low" ? 0.62 : settings.tier === "medium" ? 0.7 : 0.78;

    for (const light of this.brazierLights) {
      light.range = settings.tier === "low" ? 7 : settings.tier === "medium" ? 8.5 : 10;
    }

    if (this.stoneTexture) {
      this.stoneTexture.uScale = settings.tier === "low" ? 4 : settings.tier === "medium" ? 5 : 6;
      this.stoneTexture.vScale = this.stoneTexture.uScale;
      this.stoneTexture.level = settings.tier === "high" ? 0.82 : settings.tier === "medium" ? 0.76 : 0.68;
    }

    if (this.spiritTexture) {
      this.spiritTexture.level = settings.tier === "high" ? 0.78 : settings.tier === "medium" ? 0.66 : 0.52;
    }
  }

  private applyEffectDefaults(settings: QualitySettings): void {
    this.shadowEffectEnabled = settings.tier !== "low";
    this.ambientOcclusionEffectEnabled = settings.tier === "high";
    this.reflectionEffectEnabled = settings.tier !== "low";
  }

  private updatePortalTransport(frame: FrameTick): void {
    if (this.portalTransportCooldownSeconds > 0) {
      this.portalTransportCooldownSeconds = Math.max(0, this.portalTransportCooldownSeconds - frame.deltaSeconds);
    }

    if (this.portalTransportCooldownSeconds > 0) {
      return;
    }

    const portal = this.templeModel.portal;
    const localX = this.freeCamera.position.x - portal.archPosition[0];
    const localY = this.freeCamera.position.y - portal.archPosition[1];
    const localZ = this.freeCamera.position.z - portal.archPosition[2];
    const gateRadius = portal.archRadius - portal.archMinorRadius * 1.45;

    if ((localX * localX + localY * localY) > gateRadius * gateRadius) {
      return;
    }

    if (Math.abs(localZ) > 0.22) {
      return;
    }

    this.isSpiritWorld = !this.isSpiritWorld;
    this.portalTransportCooldownSeconds = 0.85;
    this.freeCamera.position.z = portal.archPosition[2] + (this.isSpiritWorld ? 0.92 : -0.92);
    this.freeCamera.position.y = Math.max(this.freeCamera.position.y, portal.archPosition[1] - 0.48);
    this.applyWorldVisualState();
  }

  private applyWorldVisualState(): void {
    if (this.skyboxMesh) {
      this.skyboxMesh.setEnabled(!this.isSpiritWorld);
    }

    if (this.isSpiritWorld) {
      this.scene.fogColor = new Color3(0.08, 0.12, 0.18);
      this.portalLight.diffuse = new Color3(0.52, 0.9, 1.0);
      this.portalSurfaceMaterial.diffuseColor = new Color3(0.92, 0.74, 0.42);
      this.portalSurfaceMaterial.emissiveColor = new Color3(0.46, 0.32, 0.12);
      this.portalSurfaceMaterial.alpha = 0.7;
      this.backLight.intensity = this.context.config.quality.tier === "low" ? 7 : this.context.config.quality.tier === "medium" ? 10 : 13;
      return;
    }

    this.scene.fogColor = new Color3(0.76, 0.54, 0.34);
    this.portalLight.diffuse = new Color3(1, 0.91, 0.76);
    this.portalSurfaceMaterial.diffuseColor = new Color3(0.22, 0.56, 0.7);
    this.portalSurfaceMaterial.emissiveColor = new Color3(0.14, 0.42, 0.52);
    this.portalSurfaceMaterial.alpha = 0.76;
    this.backLight.intensity = this.context.config.quality.tier === "low" ? 5 : this.context.config.quality.tier === "medium" ? 7 : 9.5;
  }

  private createSpiritWorldWindowBounds(): SdfPortalBounds {
    return createQualityScaledPortalBounds(this.context.config.quality, {
      mode: "fullscreen-window",
      center: [0.5, 0.5],
      radius: 1.85,
      ringThickness: 0,
      frameGlow: 0,
      ...this.createPlayerOverlayWindowSettings()
    });
  }

  private createSpiritTempleScene(elapsedSeconds: number): SdfSceneDefinition {
    const featureMatrix = this.context.renderer.capabilities.featureMatrix;
    const portal = this.templeModel.portal;
    const terracePrimitives = this.templeModel.terraces.map((terrace) => createSdfBox({
      material: 1,
      position: terrace.position,
      size: terrace.size
    }));
    const rearStepPrimitives = this.createRearStepSpecs().map((step) => createSdfBox({
      material: 3,
      position: step.position,
      size: step.size
    }));
    const spiritColumnPrimitives = portal.spiritColumns.flatMap((position, index) => [
      createSdfCylinder({
        material: 1,
        position: [position[0], position[1] + 1.1, position[2]],
        radius: 0.16,
        height: 2.2
      }),
      createSdfCylinder({
        material: index === 0 ? 3 : 5,
        position: [position[0], position[1] + 2.22, position[2]],
        radius: 0.26,
        height: 0.14
      })
    ]);
    const sentinelPrimitives = portal.sentinels.flatMap((position) => [
      createSdfBox({
        material: 1,
        position,
        size: [0.21, 0.59, 0.21]
      }),
      createSdfCapsule({
        material: 3,
        position: [position[0], position[1] + 0.78, position[2]],
        radius: 0.12,
        height: 0.24
      })
    ]);
    const portalOrbPrimitives = portal.spiritOrbs.map((orb, index) => animateSdfPrimitive(createSdfSphere({
      material: index === 2 ? 5 : 2,
      position: orb.position,
      radius: orb.radius
    }), elapsedSeconds, {
      bob: { amplitude: orb.bobAmplitude, speed: orb.bobSpeed, phaseOffset: orb.phaseOffset }
    }));

    const spiritGroundMonoliths = [
      [-8.1, -1.2, -7.6],
      [8.1, -1.2, -7.6],
      [-8.1, -1.0, 6.2],
      [8.1, -1.0, 6.2]
    ] as const satisfies readonly GameplayVec3[];

    const spiritGroundMonolithPrimitives = spiritGroundMonoliths.map((position, index) => createSdfCapsule({
      material: index < 2 ? 1 : 4,
      position,
      radius: 0.52,
      height: index < 2 ? 1.25 : 1.42
    }));

    const spiritGroundOrbs = [
      { position: [-10.2, -0.55, -2.6] as GameplayVec3, radius: 0.34, phaseOffset: 0 },
      { position: [10.2, -0.55, -2.6] as GameplayVec3, radius: 0.34, phaseOffset: 1.4 },
      { position: [0, -0.2, 5.4] as GameplayVec3, radius: 0.42, phaseOffset: 2.3 }
    ].map((orb, index) => animateSdfPrimitive(createSdfSphere({
      material: index === 2 ? 5 : 2,
      position: orb.position,
      radius: orb.radius
    }), elapsedSeconds, {
      bob: { amplitude: 0.14 + index * 0.02, speed: 0.82 + index * 0.12, phaseOffset: orb.phaseOffset }
    }));

    const baseEffects = createQualityScaledSdfEffects({
      quality: this.context.config.quality,
      featureMatrix,
      shadowEnabled: this.shadowEffectEnabled,
      ambientOcclusionEnabled: this.ambientOcclusionEffectEnabled,
      reflectionEnabled: this.reflectionEffectEnabled
    });

    return {
      primitives: [
        createSdfPlane({ material: 0, normal: [0, 1, 0], offset: 2.3 }),
        ...terracePrimitives,
        ...rearStepPrimitives,
        createSdfBox({ material: 3, position: portal.daisPosition, size: portal.daisSize }),
        createSdfBox({ material: 1, position: portal.altarPosition, size: portal.altarSize }),
        createSdfBox({ material: 3, position: [portal.altarPosition[0], portal.altarPosition[1] + portal.altarSize[1] + 0.05, portal.altarPosition[2]], size: [portal.altarSize[0] * 0.85, 0.05, portal.altarSize[2] * 0.85] }),
        createSdfTorus({ material: 3, position: portal.archPosition, radius: portal.archRadius, minorRadius: portal.archMinorRadius, axis: "z" }),
        createSdfCylinder({
          material: 6,
          position: [portal.archPosition[0], portal.archPosition[1], portal.archPosition[2]],
          radius: Math.max(0.28, portal.archRadius - portal.archMinorRadius * 1.5),
          height: 0.045,
          axis: "z"
        }),
        ...spiritColumnPrimitives,
        ...sentinelPrimitives,
        ...portalOrbPrimitives,
        ...spiritGroundMonolithPrimitives,
        ...spiritGroundOrbs
      ],
      materials: TEMPLE_SDF_MATERIALS,
      bounds: this.isSpiritWorld ? this.createSpiritWorldWindowBounds() : this.computeStargatePortalBounds(),
      lighting: {
        lightDirection: [0.14, 1.0, -0.12],
        ambientColor: this.context.config.quality.tier === "high" ? [0.14, 0.18, 0.28] : [0.12, 0.16, 0.24],
        fogColor: this.context.config.quality.tier === "high" ? [0.03, 0.05, 0.1] : [0.04, 0.06, 0.1],
        skyColor: this.context.config.quality.tier === "high" ? [0.18, 0.3, 0.42] : [0.14, 0.24, 0.34]
      },
      effects: {
        ...baseEffects,
        traceStepBudget: this.context.config.quality.tier === "high"
          ? Math.min(64, featureMatrix.sdfTraceStepBudget)
          : this.context.config.quality.tier === "medium"
            ? Math.min(52, featureMatrix.sdfTraceStepBudget)
            : Math.min(40, featureMatrix.sdfTraceStepBudget),
        shadowStepBudget: this.context.config.quality.tier === "high"
          ? Math.min(12, featureMatrix.shadowStepBudget)
          : Math.min(7, featureMatrix.shadowStepBudget),
        ambientOcclusionSampleCount: this.context.config.quality.tier === "high"
          ? Math.min(3, featureMatrix.ambientOcclusionSampleCount)
          : Math.min(1, featureMatrix.ambientOcclusionSampleCount),
        ambientOcclusionStrength: this.context.config.quality.tier === "high" ? 0.5 : 0.28,
        shadowStrength: this.context.config.quality.tier === "high" ? 0.7 : 0.44,
        reflectionStrength: this.context.config.quality.tier === "high" ? 0.76 : 0.48
      }
    };
  }

  private toVector3(value: GameplayVec3): Vector3 {
    return Vector3.FromArray(value);
  }

  private createRearStepSpecs(): ReadonlyArray<{ readonly id: string; readonly position: GameplayVec3; readonly size: GameplayVec3 }> {
    const summitCenterZ = this.templeModel.terraces[this.templeModel.terraces.length - 1]?.position[2] ?? 10.85;
    return this.templeModel.steps.map((step) => ({
      id: `${step.id}-rear`,
      position: [step.position[0], step.position[1], summitCenterZ + (summitCenterZ - step.position[2])] as GameplayVec3,
      size: step.size
    }));
  }

  private computeStargatePortalBounds(): SdfPortalBounds {
    const fallback = createQualityScaledPortalBounds(this.context.config.quality, {
      center: [0.5, 0.24],
      radius: this.context.config.quality.tier === "high" ? 0.23 : this.context.config.quality.tier === "medium" ? 0.21 : 0.18,
      ringThickness: this.context.config.quality.tier === "high" ? 0.018 : 0.015,
      frameColor: this.context.config.quality.tier === "high" ? [1.0, 0.78, 0.42] : [0.66, 0.88, 1.0],
      frameGlow: this.context.config.quality.tier === "high" ? 1.15 : 0.88,
      ...this.createPlayerOverlayWindowSettings()
    });

    const engine = this.scene.getEngine();
    const renderWidth = engine.getRenderWidth();
    const renderHeight = engine.getRenderHeight();

    if (renderWidth <= 0 || renderHeight <= 0) {
      return fallback;
    }

    const portal = this.templeModel.portal;
    const viewport = this.freeCamera.viewport.toGlobal(renderWidth, renderHeight);
    const transform = this.scene.getTransformMatrix();
    const center = Vector3.Project(this.toVector3(portal.archPosition), Matrix.IdentityReadOnly, transform, viewport);
    if (center.z < 0 || center.z > 1) {
      return this.createHiddenGatePortalBounds();
    }

    const centerUvX = center.x / renderWidth;
    const centerUvY = 1 - center.y / renderHeight;

    if (centerUvX < -0.15 || centerUvX > 1.15 || centerUvY < -0.15 || centerUvY > 1.15) {
      return this.createHiddenGatePortalBounds();
    }

    const top = Vector3.Project(
      new Vector3(portal.archPosition[0], portal.archPosition[1] + portal.archRadius - portal.archMinorRadius * 0.9, portal.archPosition[2]),
      Matrix.IdentityReadOnly,
      transform,
      viewport
    );
    const right = Vector3.Project(
      new Vector3(portal.archPosition[0] + portal.archRadius - portal.archMinorRadius * 0.9, portal.archPosition[1], portal.archPosition[2]),
      Matrix.IdentityReadOnly,
      transform,
      viewport
    );

    let radius = fallback.radius;
    const aspect = renderWidth / Math.max(renderHeight, 1);
    let radiusX = fallback.radiusX ?? fallback.radius;
    let radiusY = fallback.radiusY ?? fallback.radius;
    if (Number.isFinite(top.x) && Number.isFinite(top.y) && Number.isFinite(right.x) && Number.isFinite(right.y)) {
      const topUvY = 1 - top.y / renderHeight;
      const rightUvX = right.x / renderWidth;
      radiusX = Math.max(0.02, Math.abs(rightUvX - centerUvX) * aspect);
      radiusY = Math.max(0.02, Math.abs(centerUvY - topUvY));
      const projectedRadius = Math.max(radiusY, radiusX);
      if (Number.isFinite(projectedRadius) && projectedRadius > 0.02) {
        radius = projectedRadius;
      }
    }

    return {
      mode: "portal",
      center: [centerUvX, centerUvY],
      radius,
      radiusX,
      radiusY,
      ringThickness: Math.max(0.01, radius * 0.09),
      frameColor: this.context.config.quality.tier === "high" ? [1.0, 0.82, 0.48] : [0.72, 0.9, 1.0],
      frameGlow: this.context.config.quality.tier === "high" ? 1.18 : 0.94,
      ...this.createPlayerOverlayWindowSettings()
    };
  }

  private createHiddenGatePortalBounds(): SdfPortalBounds {
    return {
      mode: "portal",
      center: [-2, -2],
      radius: 0,
      radiusX: 0,
      radiusY: 0,
      ringThickness: 0,
      frameColor: [1.0, 0.82, 0.48],
      frameGlow: 0,
      ...this.createPlayerOverlayWindowSettings()
    };
  }

  private createPlayerOverlayWindowSettings(): Pick<SdfPortalBounds, "windowCenter" | "windowRadius" | "windowRingThickness" | "windowFrameColor" | "windowFrameGlow"> {
    if (!this.playerOverlayEnabled) {
      return {
        windowCenter: [0.5, 0.5],
        windowRadius: 0,
        windowRingThickness: 0,
        windowFrameColor: [1.0, 0.82, 0.48],
        windowFrameGlow: 0
      };
    }

    return {
      windowCenter: [0.5, 0.5],
      windowRadius: this.context.config.quality.tier === "high" ? 0.42 : this.context.config.quality.tier === "medium" ? 0.4 : 0.37,
      windowRingThickness: this.context.config.quality.tier === "high" ? 0.032 : this.context.config.quality.tier === "medium" ? 0.028 : 0.024,
      windowFrameColor: this.isSpiritWorld ? [1.0, 0.84, 0.54] : [0.72, 0.9, 1.0],
      windowFrameGlow: this.context.config.quality.tier === "high" ? 1.28 : 1.06
    };
  }

  private enableCollision(mesh: Mesh): void {
    mesh.checkCollisions = true;
  }

  private enableWalkableSurface(mesh: Mesh): void {
    mesh.metadata = {
      ...(mesh.metadata ?? {}),
      walkable: true
    };
  }
}