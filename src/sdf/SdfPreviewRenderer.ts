import "@babylonjs/core/Rendering/depthRendererSceneComponent";

import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import type { AssetManager } from "../assets/AssetManager";
import {
  SDF_MAX_MATERIALS,
  SDF_MAX_PRIMITIVES,
  SDF_PREVIEW_FRAGMENT_SHADER,
  SDF_PREVIEW_SHADER_NAME
} from "./sdfPreviewShader";
import {
  encodeSdfMaterialsToBuffers,
  encodeSdfSceneToBuffers,
  type SdfDebugView
} from "./SdfTypes";
import {
  DEFAULT_SDF_EFFECTS,
  DEFAULT_SDF_LIGHTING,
  DEFAULT_SDF_MATERIALS,
  DEFAULT_SDF_PORTAL_BOUNDS,
  type SdfSceneDefinition
} from "./SdfScene";

ShaderStore.ShadersStore[`${SDF_PREVIEW_SHADER_NAME}FragmentShader`] = SDF_PREVIEW_FRAGMENT_SHADER;

/** Maps HUD debug modes to shader-friendly numeric ids. */
const DEBUG_VIEW_TO_ID: Record<SdfDebugView, number> = {
  shaded: 0,
  normals: 1,
  distance: 2,
  steps: 3,
  material: 4
};

/**
 * Owns the bounded SDF preview post-process.
 *
 * The renderer uploads encoded primitive/material buffers, binds the optional
 * scene depth texture, and attaches/detaches itself from the active camera.
 */
export class SdfPreviewRenderer {
  private readonly camera: Camera;
  private readonly postProcess: PostProcess;
  private readonly inverseViewProjection = Matrix.Identity();
  private readonly viewProjection = Matrix.Identity();
  private readonly depthTexture: RenderTargetTexture | null;
  private primitiveCount = 0;
  private primitiveMeta = new Array<number>(SDF_MAX_PRIMITIVES * 4).fill(0);
  private primitiveDataA = new Array<number>(SDF_MAX_PRIMITIVES * 4).fill(0);
  private primitiveDataB = new Array<number>(SDF_MAX_PRIMITIVES * 4).fill(0);
  private materialColors = new Array<number>(SDF_MAX_MATERIALS * 4).fill(0);
  private materialParams = new Array<number>(SDF_MAX_MATERIALS * 4).fill(0);
  private materialParamsB = new Array<number>(SDF_MAX_MATERIALS * 4).fill(0);
  private portalCenter: readonly [number, number] = DEFAULT_SDF_PORTAL_BOUNDS.center;
  private portalRadius = DEFAULT_SDF_PORTAL_BOUNDS.radius;
  private portalRadiusX = DEFAULT_SDF_PORTAL_BOUNDS.radiusX ?? DEFAULT_SDF_PORTAL_BOUNDS.radius;
  private portalRadiusY = DEFAULT_SDF_PORTAL_BOUNDS.radiusY ?? DEFAULT_SDF_PORTAL_BOUNDS.radius;
  private portalRingThickness = DEFAULT_SDF_PORTAL_BOUNDS.ringThickness;
  private portalFrameColor = DEFAULT_SDF_PORTAL_BOUNDS.frameColor ?? [0.45, 0.92, 1.0] as const;
  private portalFrameGlow = DEFAULT_SDF_PORTAL_BOUNDS.frameGlow ?? 0.75;
  private compositeMode: "portal" | "fullscreen-window" = DEFAULT_SDF_PORTAL_BOUNDS.mode ?? "portal";
  private windowCenter: readonly [number, number] = DEFAULT_SDF_PORTAL_BOUNDS.windowCenter ?? [0.82, 0.22];
  private windowRadius = DEFAULT_SDF_PORTAL_BOUNDS.windowRadius ?? 0.12;
  private windowRingThickness = DEFAULT_SDF_PORTAL_BOUNDS.windowRingThickness ?? 0.014;
  private windowFrameColor = DEFAULT_SDF_PORTAL_BOUNDS.windowFrameColor ?? [0.98, 0.82, 0.52] as const;
  private windowFrameGlow = DEFAULT_SDF_PORTAL_BOUNDS.windowFrameGlow ?? 0.95;
  private lightDirection = DEFAULT_SDF_LIGHTING.lightDirection;
  private ambientColor = DEFAULT_SDF_LIGHTING.ambientColor;
  private fogColor = DEFAULT_SDF_LIGHTING.fogColor;
  private skyColor = DEFAULT_SDF_LIGHTING.skyColor;
  private traceStepBudget = DEFAULT_SDF_EFFECTS.traceStepBudget;
  private softShadowsEnabled = DEFAULT_SDF_EFFECTS.softShadowsEnabled;
  private shadowStrength = DEFAULT_SDF_EFFECTS.shadowStrength;
  private shadowSoftness = DEFAULT_SDF_EFFECTS.shadowSoftness;
  private shadowDistance = DEFAULT_SDF_EFFECTS.shadowDistance;
  private shadowStepBudget = DEFAULT_SDF_EFFECTS.shadowStepBudget;
  private ambientOcclusionEnabled = DEFAULT_SDF_EFFECTS.ambientOcclusionEnabled;
  private ambientOcclusionStrength = DEFAULT_SDF_EFFECTS.ambientOcclusionStrength;
  private ambientOcclusionStepSize = DEFAULT_SDF_EFFECTS.ambientOcclusionStepSize;
  private ambientOcclusionSampleCount = DEFAULT_SDF_EFFECTS.ambientOcclusionSampleCount;
  private reflectionLiteEnabled = DEFAULT_SDF_EFFECTS.reflectionLiteEnabled;
  private reflectionStrength = DEFAULT_SDF_EFFECTS.reflectionStrength;
  private elapsedSeconds = 0;
  private debugView: SdfDebugView = "shaded";
  private enabled = true;
  private attached = false;
  private status: "initializing" | "ready" | "failed" = "initializing";
  private initializationWarningIssued = false;

  constructor(camera: Camera, enabled = true, assets?: AssetManager) {
    this.camera = camera;
    this.enabled = enabled;
    this.depthTexture = this.createDepthTexture();
    if (this.depthTexture && assets) {
      assets.registerRuntimeTextureOwnership(this.depthTexture, {
        assetId: "scene:sdf-depth-map",
        owner: "SDF preview depth renderer",
        description: "Depth texture used by the hybrid SDF preview compositor.",
        sourceUrl: "scene:sdf-depth-map",
        sourceKind: "scene-owned"
      });
    }
    encodeSdfMaterialsToBuffers(DEFAULT_SDF_MATERIALS, this.materialColors, this.materialParams, this.materialParamsB, SDF_MAX_MATERIALS);
    this.postProcess = new PostProcess(
      "sdfPreview",
      SDF_PREVIEW_SHADER_NAME,
      [
        "uResolution",
        "uTime",
        "uEnabled",
        "uUseSceneDepth",
        "uInvViewProjection",
        "uViewProjection",
        "uCameraPosition",
        "uPrimitiveCount",
        "uDebugView",
        "uPrimitiveMeta",
        "uPrimitiveDataA",
        "uPrimitiveDataB",
        "uMaterialColors",
        "uMaterialParams",
        "uMaterialParamsB",
        "uPortalCenter",
        "uPortalRadius",
        "uPortalRadiusX",
        "uPortalRadiusY",
        "uPortalRingThickness",
        "uPortalFrameColor",
        "uPortalFrameGlow",
        "uCompositeMode",
        "uWindowCenter",
        "uWindowRadius",
        "uWindowRingThickness",
        "uWindowFrameColor",
        "uWindowFrameGlow",
        "uLightDirection",
        "uAmbientColor",
        "uFogColor",
        "uSkyColor",
        "uTraceStepBudget",
        "uSoftShadowsEnabled",
        "uShadowStrength",
        "uShadowSoftness",
        "uShadowDistance",
        "uShadowStepBudget",
        "uAmbientOcclusionEnabled",
        "uAmbientOcclusionStrength",
        "uAmbientOcclusionStepSize",
        "uAmbientOcclusionSampleCount",
        "uReflectionLiteEnabled",
        "uReflectionStrength"
      ],
      ["uSceneDepthSampler"],
      1,
      null,
      undefined,
      this.camera.getEngine()
    );
    assets?.registerRuntimeResourceOwnership(`scene:sdf-preview-post-process:${this.camera.name}`, {
      assetId: `scene:sdf-preview-post-process:${this.camera.name}`,
      owner: "SDF preview post-process",
      description: "Post-process resource used for the hybrid SDF portal compositor.",
      sourceKind: "scene-owned"
    });

    this.postProcess.onEffectCreatedObservable.add((effect) => {
      effect.onErrorObservable.add(() => {
        this.fail(effect.getCompilationError() || "Unknown SDF shader compilation error.");
      });

      effect.executeWhenCompiled(() => {
        if (this.status !== "failed") {
          this.status = "ready";
          this.syncAttachment();
        }
      });
    });

    this.postProcess.onApply = (effect) => {
      const engine = this.camera.getEngine();
      const scene = this.camera.getScene();

      scene.getTransformMatrix().invertToRef(this.inverseViewProjection);
      this.viewProjection.copyFrom(scene.getTransformMatrix());

      effect.setFloat2("uResolution", engine.getRenderWidth(), engine.getRenderHeight());
      effect.setFloat("uTime", this.elapsedSeconds);
      effect.setFloat("uEnabled", this.enabled ? 1 : 0);
      effect.setFloat("uUseSceneDepth", this.depthTexture ? 1 : 0);
      effect.setMatrix("uInvViewProjection", this.inverseViewProjection);
      effect.setMatrix("uViewProjection", this.viewProjection);
      effect.setVector3("uCameraPosition", this.camera.globalPosition ?? Vector3.ZeroReadOnly);
      effect.setFloat("uPrimitiveCount", this.primitiveCount);
      effect.setFloat("uDebugView", DEBUG_VIEW_TO_ID[this.debugView]);
      effect.setArray4("uPrimitiveMeta", this.primitiveMeta);
      effect.setArray4("uPrimitiveDataA", this.primitiveDataA);
      effect.setArray4("uPrimitiveDataB", this.primitiveDataB);
      effect.setArray4("uMaterialColors", this.materialColors);
      effect.setArray4("uMaterialParams", this.materialParams);
      effect.setArray4("uMaterialParamsB", this.materialParamsB);
      effect.setFloat2("uPortalCenter", this.portalCenter[0], this.portalCenter[1]);
      effect.setFloat("uPortalRadius", this.portalRadius);
      effect.setFloat("uPortalRadiusX", this.portalRadiusX);
      effect.setFloat("uPortalRadiusY", this.portalRadiusY);
      effect.setFloat("uPortalRingThickness", this.portalRingThickness);
      effect.setFloat3("uPortalFrameColor", this.portalFrameColor[0], this.portalFrameColor[1], this.portalFrameColor[2]);
      effect.setFloat("uPortalFrameGlow", this.portalFrameGlow);
      effect.setFloat("uCompositeMode", this.compositeMode === "fullscreen-window" ? 1 : 0);
      effect.setFloat2("uWindowCenter", this.windowCenter[0], this.windowCenter[1]);
      effect.setFloat("uWindowRadius", this.windowRadius);
      effect.setFloat("uWindowRingThickness", this.windowRingThickness);
      effect.setFloat3("uWindowFrameColor", this.windowFrameColor[0], this.windowFrameColor[1], this.windowFrameColor[2]);
      effect.setFloat("uWindowFrameGlow", this.windowFrameGlow);
      effect.setFloat3("uLightDirection", this.lightDirection[0], this.lightDirection[1], this.lightDirection[2]);
      effect.setFloat3("uAmbientColor", this.ambientColor[0], this.ambientColor[1], this.ambientColor[2]);
      effect.setFloat3("uFogColor", this.fogColor[0], this.fogColor[1], this.fogColor[2]);
      effect.setFloat3("uSkyColor", this.skyColor[0], this.skyColor[1], this.skyColor[2]);
      effect.setFloat("uTraceStepBudget", this.traceStepBudget);
      effect.setFloat("uSoftShadowsEnabled", this.softShadowsEnabled ? 1 : 0);
      effect.setFloat("uShadowStrength", this.shadowStrength);
      effect.setFloat("uShadowSoftness", this.shadowSoftness);
      effect.setFloat("uShadowDistance", this.shadowDistance);
      effect.setFloat("uShadowStepBudget", this.shadowStepBudget);
      effect.setFloat("uAmbientOcclusionEnabled", this.ambientOcclusionEnabled ? 1 : 0);
      effect.setFloat("uAmbientOcclusionStrength", this.ambientOcclusionStrength);
      effect.setFloat("uAmbientOcclusionStepSize", this.ambientOcclusionStepSize);
      effect.setFloat("uAmbientOcclusionSampleCount", this.ambientOcclusionSampleCount);
      effect.setFloat("uReflectionLiteEnabled", this.reflectionLiteEnabled ? 1 : 0);
      effect.setFloat("uReflectionStrength", this.reflectionStrength);
      if (this.depthTexture) {
        effect.setTexture("uSceneDepthSampler", this.depthTexture);
      }
    };
  }

  /** Enables or disables the post-process attachment. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled && this.status !== "failed";
    this.syncAttachment();
  }

  /** Uploads the current SDF scene definition to the shader buffers. */
  setScene(scene: SdfSceneDefinition): void {
    this.primitiveCount = encodeSdfSceneToBuffers(
      scene.primitives,
      this.primitiveMeta,
      this.primitiveDataA,
      this.primitiveDataB,
      SDF_MAX_PRIMITIVES
    );
    encodeSdfMaterialsToBuffers(
      scene.materials,
      this.materialColors,
      this.materialParams,
      this.materialParamsB,
      SDF_MAX_MATERIALS
    );
    this.portalCenter = scene.bounds?.center ?? DEFAULT_SDF_PORTAL_BOUNDS.center;
    this.portalRadius = scene.bounds?.radius ?? DEFAULT_SDF_PORTAL_BOUNDS.radius;
    this.portalRadiusX = scene.bounds?.radiusX ?? scene.bounds?.radius ?? DEFAULT_SDF_PORTAL_BOUNDS.radiusX ?? DEFAULT_SDF_PORTAL_BOUNDS.radius;
    this.portalRadiusY = scene.bounds?.radiusY ?? scene.bounds?.radius ?? DEFAULT_SDF_PORTAL_BOUNDS.radiusY ?? DEFAULT_SDF_PORTAL_BOUNDS.radius;
    this.portalRingThickness = scene.bounds?.ringThickness ?? DEFAULT_SDF_PORTAL_BOUNDS.ringThickness;
    this.portalFrameColor = scene.bounds?.frameColor ?? DEFAULT_SDF_PORTAL_BOUNDS.frameColor ?? [0.45, 0.92, 1.0];
    this.portalFrameGlow = scene.bounds?.frameGlow ?? DEFAULT_SDF_PORTAL_BOUNDS.frameGlow ?? 0.75;
    this.compositeMode = scene.bounds?.mode ?? DEFAULT_SDF_PORTAL_BOUNDS.mode ?? "portal";
    this.windowCenter = scene.bounds?.windowCenter ?? DEFAULT_SDF_PORTAL_BOUNDS.windowCenter ?? [0.82, 0.22];
    this.windowRadius = scene.bounds?.windowRadius ?? DEFAULT_SDF_PORTAL_BOUNDS.windowRadius ?? 0.12;
    this.windowRingThickness = scene.bounds?.windowRingThickness ?? DEFAULT_SDF_PORTAL_BOUNDS.windowRingThickness ?? 0.014;
    this.windowFrameColor = scene.bounds?.windowFrameColor ?? DEFAULT_SDF_PORTAL_BOUNDS.windowFrameColor ?? [0.98, 0.82, 0.52];
    this.windowFrameGlow = scene.bounds?.windowFrameGlow ?? DEFAULT_SDF_PORTAL_BOUNDS.windowFrameGlow ?? 0.95;
    this.lightDirection = scene.lighting?.lightDirection ?? DEFAULT_SDF_LIGHTING.lightDirection;
    this.ambientColor = scene.lighting?.ambientColor ?? DEFAULT_SDF_LIGHTING.ambientColor;
    this.fogColor = scene.lighting?.fogColor ?? DEFAULT_SDF_LIGHTING.fogColor;
    this.skyColor = scene.lighting?.skyColor ?? DEFAULT_SDF_LIGHTING.skyColor;
    this.traceStepBudget = scene.effects?.traceStepBudget ?? DEFAULT_SDF_EFFECTS.traceStepBudget;
    this.softShadowsEnabled = scene.effects?.softShadowsEnabled ?? DEFAULT_SDF_EFFECTS.softShadowsEnabled;
    this.shadowStrength = scene.effects?.shadowStrength ?? DEFAULT_SDF_EFFECTS.shadowStrength;
    this.shadowSoftness = scene.effects?.shadowSoftness ?? DEFAULT_SDF_EFFECTS.shadowSoftness;
    this.shadowDistance = scene.effects?.shadowDistance ?? DEFAULT_SDF_EFFECTS.shadowDistance;
    this.shadowStepBudget = scene.effects?.shadowStepBudget ?? DEFAULT_SDF_EFFECTS.shadowStepBudget;
    this.ambientOcclusionEnabled = scene.effects?.ambientOcclusionEnabled ?? DEFAULT_SDF_EFFECTS.ambientOcclusionEnabled;
    this.ambientOcclusionStrength = scene.effects?.ambientOcclusionStrength ?? DEFAULT_SDF_EFFECTS.ambientOcclusionStrength;
    this.ambientOcclusionStepSize = scene.effects?.ambientOcclusionStepSize ?? DEFAULT_SDF_EFFECTS.ambientOcclusionStepSize;
    this.ambientOcclusionSampleCount = scene.effects?.ambientOcclusionSampleCount ?? DEFAULT_SDF_EFFECTS.ambientOcclusionSampleCount;
    this.reflectionLiteEnabled = scene.effects?.reflectionLiteEnabled ?? DEFAULT_SDF_EFFECTS.reflectionLiteEnabled;
    this.reflectionStrength = scene.effects?.reflectionStrength ?? DEFAULT_SDF_EFFECTS.reflectionStrength;
  }

  /** Sets the currently active debug shading mode. */
  setDebugView(debugView: SdfDebugView): void {
    this.debugView = debugView;
  }

  /** Returns post-process readiness state for the HUD and fail-open logic. */
  getStatus(): "initializing" | "ready" | "failed" {
    return this.status;
  }

  /** Updates the internal time uniform and initialization timeout guard. */
  update(elapsedSeconds: number): void {
    this.elapsedSeconds = elapsedSeconds;

    if (this.status === "initializing" && !this.initializationWarningIssued && performance.now() > 10000) {
      this.initializationWarningIssued = true;
      console.warn("SDF preview is still compiling after 10 seconds; continuing to wait instead of failing open.");
    }
  }

  /** Disposes the post-process and detaches it from the camera. */
  dispose(): void {
    this.detach();
    this.postProcess.dispose(this.camera);
  }

  /** Puts the preview into fail-open mode so mesh rendering can continue safely. */
  private fail(message: string): void {
    if (this.status === "failed") {
      return;
    }

    this.status = "failed";
    this.enabled = false;
    console.warn("SDF preview disabled and falling back to mesh-only rendering.", message);
    this.detach();
    this.postProcess.dispose(this.camera);
  }

  /** Attempts to create a scene depth texture for hybrid compositing. */
  private createDepthTexture(): RenderTargetTexture | null {
    try {
      return this.camera.getScene().enableDepthRenderer(this.camera, true).getDepthMap();
    } catch (error) {
      console.warn("SDF preview depth-aware composition is unavailable; continuing without scene-depth compositing.", error);
      return null;
    }
  }

  /** Attaches or detaches the post-process based on current state. */
  private syncAttachment(): void {
    if (this.status === "ready" && this.enabled) {
      if (!this.attached) {
        this.camera.attachPostProcess(this.postProcess);
        this.attached = true;
      }
      return;
    }

    this.detach();
  }

  /** Detaches the post-process if it is currently attached. */
  private detach(): void {
    if (!this.attached) {
      return;
    }

    this.camera.detachPostProcess(this.postProcess);
    this.attached = false;
  }
}
