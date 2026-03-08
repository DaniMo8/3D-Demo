import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe";
import type { AppContext } from "../app/AppContext";
import type { QualitySettings } from "../config/quality";
import type { FrameTick } from "../core/FrameClock";
import {
  DEFAULT_SDF_MATERIALS,
  type SdfSceneDefinition
} from "../sdf/SdfScene";
import { SdfPreviewRenderer } from "../sdf/SdfPreviewRenderer";
import { SDF_DEBUG_VIEWS, type SdfDebugView, type SdfPrimitive } from "../sdf/SdfTypes";
import { BaseScene } from "./BaseScene";

/**
 * Main framework validation scene.
 *
 * It combines basic mesh content, phased asset loading, visible quality-tier
 * changes, and the bounded SDF hybrid portal on the supported backend path.
 */
export class TestScene extends BaseScene {
  private static readonly SHADOW_ELIGIBLE_COUNT = DEFAULT_SDF_MATERIALS.filter((material) => material.receivesShadows !== false).length;
  private readonly freeCamera: FreeCamera;
  private readonly light: HemisphericLight;
  private readonly leftColumnMaterial: StandardMaterial;
  private readonly rightColumnMaterial: StandardMaterial;
  private readonly backWallMaterial: StandardMaterial;
  private readonly boxMaterial: PBRMaterial;
  private readonly groundMaterial: StandardMaterial;
  private readonly boxProbe: ReflectionProbe;
  private readonly rotatingBox;
  private readonly sphereMaterial: StandardMaterial;
  private readonly floatingSphere;
  private sdfPreview: SdfPreviewRenderer | null = null;
  private sdfDebugViewIndex = Math.max(0, SDF_DEBUG_VIEWS.indexOf("steps"));
  private sdfHotkeyEnabled = true;
  private shadowEffectEnabled = true;
  private ambientOcclusionEffectEnabled = true;
  private reflectionEffectEnabled = false;
  private groundTextureScale = 5;

  constructor(context: AppContext) {
    super(context, "test-scene");

    this.freeCamera = new FreeCamera("devCamera", new Vector3(0, 0.45, -6), this.scene);
    this.freeCamera.minZ = 0.05;
    this.freeCamera.speed = 0;
    this.freeCamera.setTarget(new Vector3(0, 0.45, 0));

    this.light = new HemisphericLight("light", new Vector3(0.3, 1, 0.2), this.scene);
    this.light.intensity = 1.15;
    this.scene.skipPointerMovePicking = true;

    const ground = MeshBuilder.CreateGround("ground", { width: 12, height: 12 }, this.scene);
    this.groundMaterial = new StandardMaterial("groundMaterial", this.scene);
    this.groundMaterial.diffuseColor = Color3.White();
    this.groundMaterial.emissiveColor = new Color3(0.05, 0.08, 0.12);
    this.groundMaterial.specularColor = new Color3(0.05, 0.05, 0.05);
    ground.material = this.groundMaterial;
    ground.position.y = -1.25;
    ground.freezeWorldMatrix();

    const backWall = MeshBuilder.CreateBox("backWall", { width: 7.5, height: 2.8, depth: 0.35 }, this.scene);
    this.backWallMaterial = new StandardMaterial("backWallMaterial", this.scene);
    this.backWallMaterial.diffuseColor = new Color3(0.11, 0.16, 0.24);
    this.backWallMaterial.emissiveColor = new Color3(0.02, 0.05, 0.09);
    backWall.material = this.backWallMaterial;
    backWall.position = new Vector3(0, 0.15, 3.65);
    backWall.freezeWorldMatrix();

    const leftColumn = MeshBuilder.CreateCylinder("leftColumn", { height: 2.5, diameter: 0.7 }, this.scene);
    this.leftColumnMaterial = new StandardMaterial("leftColumnMaterial", this.scene);
    this.leftColumnMaterial.diffuseColor = new Color3(0.17, 0.26, 0.38);
    this.leftColumnMaterial.emissiveColor = new Color3(0.03, 0.08, 0.14);
    leftColumn.material = this.leftColumnMaterial;
    leftColumn.position = new Vector3(-1.7, -0.02, 1.65);
    leftColumn.freezeWorldMatrix();

    const rightColumn = MeshBuilder.CreateCylinder("rightColumn", { height: 2.5, diameter: 0.7 }, this.scene);
    this.rightColumnMaterial = new StandardMaterial("rightColumnMaterial", this.scene);
    this.rightColumnMaterial.diffuseColor = new Color3(0.29, 0.2, 0.38);
    this.rightColumnMaterial.emissiveColor = new Color3(0.08, 0.03, 0.1);
    rightColumn.material = this.rightColumnMaterial;
    rightColumn.position = new Vector3(1.7, -0.02, 1.65);
    rightColumn.freezeWorldMatrix();

    const centerPedestal = MeshBuilder.CreateCylinder("centerPedestal", { height: 0.55, diameterTop: 1.35, diameterBottom: 1.6, tessellation: 24 }, this.scene);
    const pedestalMaterial = new StandardMaterial("pedestalMaterial", this.scene);
    pedestalMaterial.diffuseColor = new Color3(0.13, 0.18, 0.26);
    pedestalMaterial.emissiveColor = new Color3(0.02, 0.04, 0.06);
    centerPedestal.material = pedestalMaterial;
    centerPedestal.position = new Vector3(1.9, -0.98, -0.35);
    centerPedestal.freezeWorldMatrix();

    this.rotatingBox = MeshBuilder.CreateBox("heroBox", { size: 1.75 }, this.scene);
    this.boxMaterial = new PBRMaterial("boxMaterial", this.scene);
    this.boxMaterial.albedoColor = new Color3(0.3, 0.7, 0.96);
    this.boxMaterial.metallic = 0.9;
    this.boxMaterial.roughness = 0.08;
    this.boxMaterial.reflectivityColor = new Color3(0.95, 0.98, 1.0);
    this.boxMaterial.microSurface = 0.95;
    this.rotatingBox.material = this.boxMaterial;
    this.rotatingBox.position = new Vector3(-3.4, 0.15, -2.1);

    this.floatingSphere = MeshBuilder.CreateSphere("accentSphere", { diameter: 1.2 }, this.scene);
    this.sphereMaterial = new StandardMaterial("sphereMaterial", this.scene);
    this.sphereMaterial.diffuseColor = new Color3(0.78, 0.45, 1.0);
    this.sphereMaterial.emissiveColor = new Color3(0.08, 0.03, 0.1);
    this.floatingSphere.material = this.sphereMaterial;
    this.floatingSphere.position = new Vector3(2.2, 0.1, -0.6);

    this.boxProbe = new ReflectionProbe("heroBoxProbe", 256, this.scene);
    this.boxProbe.renderList = [ground, backWall, leftColumn, rightColumn, this.floatingSphere];
    this.boxProbe.attachToMesh(this.rotatingBox);
    this.boxMaterial.reflectionTexture = this.boxProbe.cubeTexture;
    this.context.assets.registerRuntimeTextureOwnership(this.boxProbe.cubeTexture, {
      assetId: "scene:hero-reflection-probe",
      owner: "hero reflection probe",
      description: "Validation-scene reflection probe bound to the rotating hero box.",
      sourceUrl: "scene:hero-reflection-probe",
      sourceKind: "scene-owned"
    });
    this.context.assets.registerRuntimeResourceOwnership("scene:hero-reflection-probe", {
      assetId: "scene:hero-reflection-probe",
      owner: "hero reflection probe",
      description: "Validation-scene reflection probe resource attached to the hero box.",
      sourceKind: "scene-owned"
    });
    this.registerMaterialOwnership(this.groundMaterial, "scene:test-ground-material", "ground material", "Validation-scene floor surface.");
    this.registerMaterialOwnership(this.backWallMaterial, "scene:test-back-wall-material", "back wall material", "Validation-scene rear wall surface.");
    this.registerMaterialOwnership(this.leftColumnMaterial, "scene:test-left-column-material", "left column material", "Validation-scene left column surface.");
    this.registerMaterialOwnership(this.rightColumnMaterial, "scene:test-right-column-material", "right column material", "Validation-scene right column surface.");
    this.registerMaterialOwnership(pedestalMaterial, "scene:test-pedestal-material", "pedestal material", "Validation-scene pedestal surface.");
    this.registerMaterialOwnership(this.boxMaterial, "scene:test-hero-box-material", "hero box material", "Validation-scene reflective hero box surface.");
    this.registerMaterialOwnership(this.sphereMaterial, "scene:test-accent-sphere-material", "accent sphere material", "Validation-scene floating accent sphere surface.");
  }

  get camera() {
    return this.freeCamera;
  }

  protected onInit(): void {
    this.scene.activeCamera = this.freeCamera;
    this.applyQualityVisuals(this.context.config.quality);
    this.applyEffectDefaults(this.context.config.quality);
    this.syncSdfPreview(this.context.config.quality);
    void this.applyBootTexture();
    void this.applyDeferredTexture();
  }

  /** Applies mesh animation and keeps the SDF payload current. */
  protected onUpdate(frame: FrameTick): void {
    this.handleRuntimeShortcuts();
    this.sdfPreview?.update(frame.elapsedSeconds);
    this.sdfPreview?.setScene(this.createSdfScene(frame.elapsedSeconds));
    this.rotatingBox.rotation.y += frame.deltaSeconds * 0.8;
    this.rotatingBox.rotation.x += frame.deltaSeconds * 0.35;
    this.floatingSphere.position.y = 0.1 + Math.sin(frame.elapsedSeconds * 1.9) * 0.35;
    this.floatingSphere.rotation.y -= frame.deltaSeconds * 0.5;

  }

  /** Applies the boot-phase ground texture once it becomes available. */
  private async applyBootTexture(): Promise<void> {
    let asset;

    try {
      asset = await this.context.assets.load("boot-grid", this.scene);
    } catch (error) {
      console.warn("Failed to apply boot texture.", error);
      return;
    }

    if (!(asset instanceof Texture)) {
      return;
    }

    asset.uScale = this.groundTextureScale;
    asset.vScale = this.groundTextureScale;
    asset.uOffset = 0.5;
    asset.vOffset = 0.5;
    asset.wrapU = Texture.WRAP_ADDRESSMODE;
    asset.wrapV = Texture.WRAP_ADDRESSMODE;
    this.groundMaterial.diffuseTexture = asset;
  }

  /** Applies the deferred prototype texture to the accent sphere. */
  private async applyDeferredTexture(): Promise<void> {
    let asset;

    try {
      asset = await this.context.assets.load("deferred-orb", this.scene);
    } catch (error) {
      console.warn("Failed to apply deferred texture.", error);
      return;
    }

    if (!(asset instanceof Texture)) {
      return;
    }

    this.sphereMaterial.diffuseTexture = asset;
  }

  protected override onDispose(): void {
    this.sdfPreview?.dispose();
    this.sdfPreview = null;
  }

  /** Reacts to quality changes coming from the runtime HUD. */
  protected override onQualityChanged(settings: QualitySettings): void {
    this.applyQualityVisuals(settings);
    this.applyEffectDefaults(settings);
    this.syncSdfPreview(settings);
  }

  /** Cycles the current SDF debug mode. */
  protected override onCycleSdfDebugView(): void {
    this.sdfDebugViewIndex = (this.sdfDebugViewIndex + 1) % SDF_DEBUG_VIEWS.length;
    this.sdfPreview?.setDebugView(SDF_DEBUG_VIEWS[this.sdfDebugViewIndex]);
  }

  protected override onGetSdfDebugView(): SdfDebugView {
    return SDF_DEBUG_VIEWS[this.sdfDebugViewIndex];
  }

  /** Returns a compact SDF-status string for the HUD. */
  protected override onGetSdfSummary(): string {
    if (!this.context.config.quality.sdfEnabled) {
      return "disabled";
    }

    if (!this.context.renderer.capabilities.featureMatrix.sdfPreview) {
      return `disabled on ${this.context.renderer.backend}`;
    }

    if (!this.sdfHotkeyEnabled) {
      return "disabled by hotkey";
    }

    const status = this.sdfPreview?.getStatus();

    if (status === "failed") {
      return "fallback to mesh-only";
    }

    if (status === "initializing") {
      return "initializing";
    }

    if (this.context.config.quality.tier === "high") {
      return "portal world + shadows + ao + refl/refr";
    }

    if (this.context.config.quality.tier === "medium") {
      return "portal world + soft shadows";
    }

    return "portal world active";
  }

  /** Returns whether the current runtime state supports SDF debug cycling. */
  protected override onIsSdfDebugAvailable(): boolean {
    return this.context.config.quality.sdfEnabled
      && this.context.renderer.capabilities.featureMatrix.sdfPreview
      && this.sdfHotkeyEnabled
      && this.sdfPreview?.getStatus() !== "failed";
  }

  /** Returns a compact effect eligibility and activation summary for the HUD. */
  protected override onGetSdfEffectsSummary(): string {
    if (!this.context.config.quality.sdfEnabled || !this.context.renderer.capabilities.featureMatrix.sdfPreview || !this.sdfHotkeyEnabled) {
      return "inactive";
    }

    if (this.context.config.quality.tier === "low") {
      return `mat shadow ${TestScene.SHADOW_ELIGIBLE_COUNT}/${DEFAULT_SDF_MATERIALS.length}`;
    }

    if (this.context.config.quality.tier === "medium") {
      return `${this.shadowEffectEnabled ? "shadow on" : "shadow off"} • ${this.ambientOcclusionEffectEnabled ? "ao on" : "ao off"}`;
    }

    return `${this.shadowEffectEnabled ? "shadow on" : "shadow off"} • ${this.ambientOcclusionEffectEnabled ? "ao on" : "ao off"} • ${this.reflectionEffectEnabled ? "refl/refr on" : "refl/refr off"}`;
  }

  /** Returns a compact material legend for faster portal-world readback. */
  protected override onGetSdfMaterialLegend(): string {
    return DEFAULT_SDF_MATERIALS.map((material) => material.label ?? `mat ${material.id}`).join(" • ");
  }

  /** Returns current button state for the HUD effect toggles. */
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
      && featureMatrix.sdfPreview
      && this.sdfHotkeyEnabled;

    return {
      shadows: this.shadowEffectEnabled,
      ambientOcclusion: this.ambientOcclusionEffectEnabled,
      reflections: this.reflectionEffectEnabled,
      shadowInteractive: interactive,
      ambientOcclusionInteractive: interactive,
      reflectionInteractive: interactive && this.context.config.quality.tier === "high" && featureMatrix.reflectionLite
    };
  }

  /** Toggles soft shadows for live A/B comparison. */
  protected override onToggleSdfShadows(): void {
    if (!this.context.config.quality.sdfEnabled || !this.context.renderer.capabilities.featureMatrix.sdfPreview || !this.sdfHotkeyEnabled) {
      return;
    }

    this.shadowEffectEnabled = !this.shadowEffectEnabled;
  }

  /** Toggles ambient occlusion for live A/B comparison. */
  protected override onToggleSdfAmbientOcclusion(): void {
    if (!this.context.config.quality.sdfEnabled || !this.context.renderer.capabilities.featureMatrix.sdfPreview || !this.sdfHotkeyEnabled) {
      return;
    }

    this.ambientOcclusionEffectEnabled = !this.ambientOcclusionEffectEnabled;
  }

  /** Toggles the reflection/refraction experiment for live A/B comparison. */
  protected override onToggleSdfReflections(): void {
    if (!this.context.config.quality.sdfEnabled || !this.context.renderer.capabilities.featureMatrix.sdfPreview || !this.sdfHotkeyEnabled) {
      return;
    }

    if (this.context.config.quality.tier !== "high" || !this.context.renderer.capabilities.featureMatrix.reflectionLite) {
      return;
    }

    this.reflectionEffectEnabled = !this.reflectionEffectEnabled;
  }

  /** Handles scene-level keyboard shortcuts for the SDF preview window. */
  private handleRuntimeShortcuts(): void {
    if (this.context.input.consumeKeyPress("KeyQ")) {
      this.toggleSdfPreview();
    }

    if (this.context.input.consumeKeyPress("KeyE")) {
      this.onCycleSdfDebugView();
    }
  }

  /** Toggles the bounded SDF preview on supported quality/backend combinations. */
  private toggleSdfPreview(): void {
    if (!this.context.config.quality.sdfEnabled || !this.context.renderer.capabilities.featureMatrix.sdfPreview) {
      return;
    }

    this.sdfHotkeyEnabled = !this.sdfHotkeyEnabled;
    this.syncSdfPreview(this.context.config.quality);
  }

  /** Creates or disposes the SDF preview based on active quality/backend policy. */
  private syncSdfPreview(settings: QualitySettings): void {
    const sdfSupported = settings.sdfEnabled
      && this.context.renderer.capabilities.featureMatrix.sdfPreview
      && this.sdfHotkeyEnabled;

    if (sdfSupported) {
      if (!this.sdfPreview) {
        this.sdfPreview = new SdfPreviewRenderer(this.freeCamera, true, this.context.assets);
      }
      this.sdfPreview.setEnabled(true);
      this.sdfPreview.setDebugView(SDF_DEBUG_VIEWS[this.sdfDebugViewIndex]);
      this.sdfPreview.setScene(this.createSdfScene(0));
      return;
    }

    this.sdfPreview?.dispose();
    this.sdfPreview = null;
  }

  /** Applies intentionally visible differences across low/medium/high presets. */
  private applyQualityVisuals(settings: QualitySettings): void {
    if (settings.tier === "low") {
      this.light.intensity = 0.9;
      this.boxProbe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      this.backWallMaterial.emissiveColor = new Color3(0.01, 0.03, 0.05);
      this.leftColumnMaterial.emissiveColor = new Color3(0.02, 0.05, 0.09);
      this.rightColumnMaterial.emissiveColor = new Color3(0.05, 0.02, 0.07);
      this.boxMaterial.albedoColor = new Color3(0.26, 0.63, 0.86);
      this.boxMaterial.roughness = 0.16;
      this.sphereMaterial.emissiveColor = new Color3(0.03, 0.01, 0.04);
      this.floatingSphere.scaling.setAll(0.82);
      this.groundTextureScale = 3;
    } else if (settings.tier === "medium") {
      this.light.intensity = 1.15;
      this.boxProbe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      this.backWallMaterial.emissiveColor = new Color3(0.02, 0.05, 0.09);
      this.leftColumnMaterial.emissiveColor = new Color3(0.03, 0.08, 0.14);
      this.rightColumnMaterial.emissiveColor = new Color3(0.08, 0.03, 0.1);
      this.boxMaterial.albedoColor = new Color3(0.3, 0.7, 0.96);
      this.boxMaterial.roughness = 0.08;
      this.sphereMaterial.emissiveColor = new Color3(0.08, 0.03, 0.1);
      this.floatingSphere.scaling.setAll(1);
      this.groundTextureScale = 5;
    } else {
      this.light.intensity = 1.35;
      this.boxProbe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYTWOFRAMES;
      this.backWallMaterial.emissiveColor = new Color3(0.04, 0.08, 0.12);
      this.leftColumnMaterial.emissiveColor = new Color3(0.05, 0.12, 0.18);
      this.rightColumnMaterial.emissiveColor = new Color3(0.12, 0.05, 0.15);
      this.boxMaterial.albedoColor = new Color3(0.36, 0.78, 1.0);
      this.boxMaterial.roughness = 0.04;
      this.sphereMaterial.emissiveColor = new Color3(0.14, 0.05, 0.18);
      this.floatingSphere.scaling.setAll(1.18);
      this.groundTextureScale = 7;
    }

    const texture = this.groundMaterial.diffuseTexture;
    if (texture instanceof Texture) {
      texture.uScale = this.groundTextureScale;
      texture.vScale = this.groundTextureScale;
      texture.uOffset = 0.5;
      texture.vOffset = 0.5;
    }
  }

  /** Resets effect toggles to the intended defaults for the current quality tier. */
  private applyEffectDefaults(settings: QualitySettings): void {
    this.shadowEffectEnabled = settings.tier !== "low";
    this.ambientOcclusionEffectEnabled = settings.tier !== "low";
    this.reflectionEffectEnabled = settings.tier === "high";
  }

  /** Builds the animated SDF content shown inside the hybrid portal. */
  private createSdfScene(elapsedSeconds: number): SdfSceneDefinition {
    const featureMatrix = this.context.renderer.capabilities.featureMatrix;
    const primitives: SdfPrimitive[] = [
      {
        kind: "sphere",
        blend: "smoothUnion",
        material: 1,
        smoothness: 0.2,
        position: [-1.55, 0.35 + Math.sin(elapsedSeconds * 1.3) * 0.16, 1.25],
        radius: 0.78
      },
      {
        kind: "box",
        blend: "union",
        material: 2,
        position: [-2.65, -0.2, 1.85],
        size: [0.42, 0.42, 0.42]
      },
      {
        kind: "torus",
        blend: "union",
        material: 3,
        position: [-3.25, 0.5 + Math.cos(elapsedSeconds * 0.9) * 0.08, 2.55],
        size: [0.82, 0, 0],
        minorRadius: 0.16
      },
      {
        kind: "sphere",
        blend: "union",
        material: 4,
        position: [-1.05, -0.18 + Math.sin(elapsedSeconds * 0.7) * 0.05, 2.55],
        radius: 0.46
      },
      {
        kind: "box",
        blend: "union",
        material: 2,
        position: [-0.15, -0.35, 3.1],
        size: [0.28, 0.9, 0.28]
      },
      {
        kind: "plane",
        blend: "union",
        material: 0,
        normal: [0, 1, 0],
        offset: 1.25
      }
    ];

    return {
      primitives,
      materials: DEFAULT_SDF_MATERIALS,
      bounds: {
        center: [0.5, 0.5],
        radius: 0.35,
        ringThickness: this.context.config.quality.tier === "high" ? 0.015 : 0.012,
        frameColor: this.context.config.quality.tier === "high"
          ? [0.75, 0.54, 1.0]
          : this.context.config.quality.tier === "medium"
            ? [0.45, 0.88, 1.0]
            : [0.38, 0.78, 0.9],
        frameGlow: this.context.config.quality.tier === "high" ? 0.92 : 0.75
      },
      lighting: {
        lightDirection: [0.3, 1.0, 0.2],
        ambientColor: this.context.config.quality.tier === "high" ? [0.2, 0.2, 0.3] : [0.18, 0.22, 0.3],
        fogColor: this.context.config.quality.tier === "high" ? [0.08, 0.05, 0.12] : [0.05, 0.07, 0.1],
        skyColor: this.context.config.quality.tier === "high" ? [0.16, 0.12, 0.3] : [0.08, 0.15, 0.22]
      },
      effects: {
        traceStepBudget: this.context.config.quality.tier === "high"
          ? featureMatrix.sdfTraceStepBudget
          : Math.min(72, featureMatrix.sdfTraceStepBudget),
        softShadowsEnabled: this.shadowEffectEnabled,
        shadowStrength: this.context.config.quality.tier === "high" ? 0.72 : 0.45,
        shadowSoftness: this.context.config.quality.tier === "high" ? 14 : 9,
        shadowDistance: this.context.config.quality.tier === "high" ? 14 : 9,
        shadowStepBudget: this.context.config.quality.tier === "high"
          ? featureMatrix.shadowStepBudget
          : Math.min(14, featureMatrix.shadowStepBudget),
        ambientOcclusionEnabled: this.ambientOcclusionEffectEnabled,
        ambientOcclusionStrength: this.context.config.quality.tier === "high" ? 0.62 : 0.35,
        ambientOcclusionStepSize: this.context.config.quality.tier === "high" ? 0.16 : 0.22,
        ambientOcclusionSampleCount: this.context.config.quality.tier === "high"
          ? featureMatrix.ambientOcclusionSampleCount
          : Math.min(3, featureMatrix.ambientOcclusionSampleCount),
        reflectionLiteEnabled: this.reflectionEffectEnabled && featureMatrix.reflectionLite,
        reflectionStrength: this.context.config.quality.tier === "high" ? 0.85 : 0
      }
    };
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
}
