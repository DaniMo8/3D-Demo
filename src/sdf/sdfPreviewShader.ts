// Shared fragment shader used by the bounded SDF preview post-process.
export const SDF_PREVIEW_SHADER_NAME = "sdfPreview";

export const SDF_MAX_PRIMITIVES = 16;
export const SDF_MAX_MATERIALS = 8;

// The shader ray marches the encoded SDF scene inside a bounded portal window.
export const SDF_PREVIEW_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D uSceneDepthSampler;
uniform vec2 uResolution;
uniform float uTime;
uniform float uEnabled;
uniform float uUseSceneDepth;
uniform mat4 uInvViewProjection;
uniform mat4 uViewProjection;
uniform vec3 uCameraPosition;
uniform float uPrimitiveCount;
uniform float uDebugView;
uniform vec4 uPrimitiveMeta[${SDF_MAX_PRIMITIVES}];
uniform vec4 uPrimitiveDataA[${SDF_MAX_PRIMITIVES}];
uniform vec4 uPrimitiveDataB[${SDF_MAX_PRIMITIVES}];
uniform vec4 uMaterialColors[${SDF_MAX_MATERIALS}];
uniform vec4 uMaterialParams[${SDF_MAX_MATERIALS}];
uniform vec4 uMaterialParamsB[${SDF_MAX_MATERIALS}];
uniform vec2 uPortalCenter;
uniform float uPortalRadius;
uniform float uPortalRadiusX;
uniform float uPortalRadiusY;
uniform float uPortalRingThickness;
uniform vec3 uPortalFrameColor;
uniform float uPortalFrameGlow;
uniform float uCompositeMode;
uniform vec2 uWindowCenter;
uniform float uWindowRadius;
uniform float uWindowRingThickness;
uniform vec3 uWindowFrameColor;
uniform float uWindowFrameGlow;
uniform vec3 uLightDirection;
uniform vec3 uAmbientColor;
uniform vec3 uFogColor;
uniform vec3 uSkyColor;
uniform float uTraceStepBudget;
uniform float uSoftShadowsEnabled;
uniform float uShadowStrength;
uniform float uShadowSoftness;
uniform float uShadowDistance;
uniform float uShadowStepBudget;
uniform float uAmbientOcclusionEnabled;
uniform float uAmbientOcclusionStrength;
uniform float uAmbientOcclusionStepSize;
uniform float uAmbientOcclusionSampleCount;
uniform float uReflectionLiteEnabled;
uniform float uReflectionStrength;

const int MAX_STEPS = 84;
const int MAX_SHADOW_STEPS = 24;
const int MAX_AO_SAMPLES = 5;
const float MAX_DIST = 40.0;
const float SURFACE_EPSILON = 0.0015;
const int MAX_PRIMITIVES = ${SDF_MAX_PRIMITIVES};

float sdSphere(vec3 p, float radius) {
  return length(p) - radius;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdPlane(vec3 p, vec3 normal, float offset) {
  return dot(p, normalize(normal)) + offset;
}

float sdVerticalCapsule(vec3 p, float halfHeight, float radius) {
  vec3 q = p;
  q.y -= clamp(q.y, -halfHeight, halfHeight);
  return length(q) - radius;
}

float sdVerticalCylinder(vec3 p, float halfHeight, float radius) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(radius, halfHeight);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

vec3 orientPointToAxis(vec3 p, float axisId) {
  if (axisId < 0.5) {
    return p;
  }

  if (axisId < 1.5) {
    return vec3(p.y, p.x, p.z);
  }

  return vec3(p.x, p.z, p.y);
}

float smoothMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec2 applyBlend(vec2 current, vec2 candidate, float blendMode, float smoothness) {
  if (blendMode > 0.5) {
    float distance = smoothMin(current.x, candidate.x, smoothness);
    return current.x < candidate.x ? vec2(distance, current.y) : vec2(distance, candidate.y);
  }

  return current.x < candidate.x ? current : candidate;
}

vec2 mapScene(vec3 p) {
  vec2 result = vec2(1e5, -1.0);

  for (int i = 0; i < MAX_PRIMITIVES; i++) {
    if (float(i) >= uPrimitiveCount) {
      break;
    }

    vec4 meta = uPrimitiveMeta[i];
    vec4 dataA = uPrimitiveDataA[i];
    vec4 dataB = uPrimitiveDataB[i];
    float primitiveType = meta.x;
    float blendMode = meta.y;
    float material = meta.z;
    float smoothness = meta.w;
    float distance = 1e5;

    if (primitiveType < 0.5) {
      distance = sdSphere(p - dataA.xyz, dataA.w);
    } else if (primitiveType < 1.5) {
      distance = sdBox(p - dataA.xyz, dataB.xyz);
    } else if (primitiveType < 2.5) {
      vec3 torusPoint = orientPointToAxis(p - dataA.xyz, dataB.y);
      distance = sdTorus(torusPoint, vec2(dataB.x, dataB.w));
    } else if (primitiveType < 3.5) {
      distance = sdPlane(p, dataA.xyz, dataA.w);
    } else if (primitiveType < 4.5) {
      distance = sdVerticalCapsule(p - dataA.xyz, max(dataB.x, 0.001), dataA.w);
    } else {
      vec3 cylinderPoint = orientPointToAxis(p - dataA.xyz, dataB.y);
      distance = sdVerticalCylinder(cylinderPoint, max(dataB.x, 0.001), dataA.w);
    }

    result = applyBlend(result, vec2(distance, material), blendMode, smoothness);
  }

  return result;
}

vec3 estimateNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
    mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
    mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
  ));
}

vec3 materialColor(float materialId) {
  int index = int(clamp(materialId, 0.0, 7.0));
  return uMaterialColors[index].rgb;
}

vec4 materialParams(float materialId) {
  int index = int(clamp(materialId, 0.0, 7.0));
  return uMaterialParams[index];
}

vec4 materialParamsB(float materialId) {
  int index = int(clamp(materialId, 0.0, 7.0));
  return uMaterialParamsB[index];
}

vec3 sampleEnvironment(vec3 dir) {
  float sky = clamp(0.5 + dir.y * 0.5, 0.0, 1.0);
  vec3 horizon = mix(uFogColor * 0.9, uSkyColor, sky);
  vec3 zenith = mix(horizon, uSkyColor * 1.25, pow(sky, 1.6));
  return mix(horizon, zenith, sky);
}

vec3 reconstructDirection(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  vec4 clip = vec4(ndc, 1.0, 1.0);
  vec4 world = uInvViewProjection * clip;
  world /= max(world.w, 0.0001);
  return normalize(world.xyz - uCameraPosition);
}

float softShadow(vec3 ro, vec3 rd, float softness, float maxDistance, float stepBudget) {
  float shadow = 1.0;
  float travel = 0.025;

  for (int i = 0; i < MAX_SHADOW_STEPS; i++) {
    if (float(i) >= stepBudget || travel > maxDistance) {
      break;
    }

    float distance = mapScene(ro + rd * travel).x;

    if (distance < SURFACE_EPSILON) {
      return 0.0;
    }

    shadow = min(shadow, softness * distance / max(travel, 0.0001));
    travel += clamp(distance, 0.035, 0.32);
  }

  return clamp(shadow, 0.0, 1.0);
}

float ambientOcclusion(vec3 p, vec3 normal, float sampleCount, float stepSize) {
  float occlusion = 0.0;
  float weight = 1.0;

  for (int i = 0; i < MAX_AO_SAMPLES; i++) {
    if (float(i) >= sampleCount) {
      break;
    }

    float distanceAlongNormal = stepSize * (float(i) + 1.0);
    float sceneDistance = mapScene(p + normal * distanceAlongNormal).x;
    occlusion += max(distanceAlongNormal - sceneDistance, 0.0) * weight;
    weight *= 0.7;
  }

  return clamp(1.0 - occlusion, 0.0, 1.0);
}

vec3 shadeSurface(vec3 ro, vec3 rd, vec3 hitPos, float materialId, float travel, float steps) {
  vec3 normal = estimateNormal(hitPos);
  vec3 lightDir = normalize(uLightDirection);
  float diffuse = max(dot(normal, lightDir), 0.0);
  float hemi = normal.y * 0.5 + 0.5;
  vec3 halfVector = normalize(lightDir - rd);
  float specular = pow(max(dot(normal, halfVector), 0.0), 48.0);
  float fresnel = pow(1.0 - max(dot(normal, -rd), 0.0), 5.0);
  vec3 base = materialColor(materialId);
  vec4 params = materialParams(materialId);
  vec4 paramsB = materialParamsB(materialId);

  if (uDebugView > 0.5 && uDebugView < 1.5) {
    return normal * 0.5 + 0.5;
  }

  if (uDebugView > 1.5 && uDebugView < 2.5) {
    float normalizedDistance = clamp(travel / MAX_DIST, 0.0, 1.0);
    return mix(vec3(0.03, 0.06, 0.12), vec3(1.0, 0.66, 0.22), normalizedDistance);
  }

  if (uDebugView > 2.5 && uDebugView < 3.5) {
    float normalizedSteps = clamp(steps / max(uTraceStepBudget, 1.0), 0.0, 1.0);
    return mix(vec3(0.08, 0.15, 0.22), vec3(1.0, 0.2, 0.45), normalizedSteps);
  }

  if (uDebugView > 3.5) {
    return base;
  }

  float shadow = 1.0;
  if (uSoftShadowsEnabled > 0.5 && params.x > 0.5) {
    shadow = mix(1.0, softShadow(hitPos + normal * 0.03, lightDir, uShadowSoftness, uShadowDistance, uShadowStepBudget), uShadowStrength);
  }

  float ao = 1.0;
  if (uAmbientOcclusionEnabled > 0.5 && params.y > 0.5) {
    ao = mix(1.0, ambientOcclusion(hitPos, normal, uAmbientOcclusionSampleCount, uAmbientOcclusionStepSize), uAmbientOcclusionStrength);
  }

  vec3 lit = base * ((uAmbientColor * ao) + diffuse * shadow * 0.95 + hemi * 0.22 * ao);
  lit += specular * shadow * mix(vec3(0.1), vec3(1.0), fresnel) * 0.45;

  if (uReflectionLiteEnabled > 0.5 && params.z > 0.5) {
    vec3 reflectionDir = reflect(rd, normal);
    vec3 reflected = sampleEnvironment(reflectionDir);
    float materialReflection = params.w * uReflectionStrength;
    lit = mix(lit, reflected, clamp(materialReflection * (0.35 + fresnel * 0.65), 0.0, 0.95));
  }

  if (uReflectionLiteEnabled > 0.5 && paramsB.x > 0.5) {
    float eta = 1.0 / max(paramsB.z, 1.0001);
    vec3 refractionDir = refract(rd, normal, eta);
    if (length(refractionDir) < 0.001) {
      refractionDir = reflect(rd, normal);
    }

    vec3 transmitted = sampleEnvironment(normalize(refractionDir));
    float materialRefraction = clamp(paramsB.y * uReflectionStrength, 0.0, 1.0);
    vec3 refractedColor = mix(transmitted, base, 0.38);
    lit = mix(lit, refractedColor, materialRefraction * (0.3 + (1.0 - fresnel) * 0.55));
  }

  if (paramsB.w > 0.001) {
    float pulse = 0.55 + 0.45 * sin(uTime * (1.2 + materialId * 0.27) + hitPos.y * 2.8);
    lit += base * paramsB.w * (0.3 + pulse * 0.7) * (0.45 + fresnel * 0.55);
  }

  float fog = exp(-travel * 0.06);
  return mix(uFogColor, lit, fog);
}

vec3 marchScene(vec3 ro, vec3 rd, out float hitMask, out float stepCount) {
  float travel = 0.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    if (float(i) >= uTraceStepBudget) {
      break;
    }

    vec3 p = ro + rd * travel;
    vec2 sceneHit = mapScene(p);

    if (sceneHit.x < SURFACE_EPSILON) {
      hitMask = 1.0;
      stepCount = float(i);
      return shadeSurface(ro, rd, p, sceneHit.y, travel, float(i));
    }

    travel += sceneHit.x;

    if (travel > MAX_DIST) {
      break;
    }
  }

  hitMask = 0.0;
  stepCount = uTraceStepBudget;
  float sky = clamp(0.5 + rd.y * 0.5, 0.0, 1.0);
  return mix(uFogColor * 0.5, uSkyColor, sky);
}

float computeSceneDepth01(vec3 worldPosition) {
  vec4 clip = uViewProjection * vec4(worldPosition, 1.0);
  float ndcDepth = clip.z / max(clip.w, 0.0001);
  return ndcDepth * 0.5 + 0.5;
}

void main(void) {
  vec4 source = texture2D(textureSampler, vUV);

  if (uEnabled < 0.5 || uPrimitiveCount < 0.5) {
    gl_FragColor = source;
    return;
  }

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 portalCenter = uPortalCenter;
  float portalRadius = uPortalRadius;
  float portalRadiusX = max(uPortalRadiusX, 0.0001);
  float portalRadiusY = max(uPortalRadiusY, 0.0001);
  float portalOuterRadiusX = portalRadiusX + max(uPortalRingThickness, 0.0) + 0.012;
  float portalOuterRadiusY = portalRadiusY + max(uPortalRingThickness, 0.0) + 0.012;
  vec2 portalDelta = (vUV - portalCenter) * vec2(aspect, 1.0);
  float portalDistance = length(vec2(portalDelta.x / portalRadiusX, portalDelta.y / portalRadiusY));
  float portalOuterDistance = length(vec2(portalDelta.x / portalOuterRadiusX, portalDelta.y / portalOuterRadiusY));
  bool windowEnabled = uWindowRadius > 0.001;
  vec2 windowDelta = (vUV - uWindowCenter) * vec2(aspect, 1.0);
  float windowDistance = length(windowDelta);
  float windowOuterRadius = uWindowRadius + max(uWindowRingThickness, 0.0) + 0.012;
  float windowMask = windowEnabled
    ? 1.0 - smoothstep(uWindowRadius - 0.008, uWindowRadius + 0.008, windowDistance)
    : 0.0;
  float windowOuterMask = windowEnabled
    ? 1.0 - smoothstep(windowOuterRadius - 0.01, windowOuterRadius + 0.01, windowDistance)
    : 0.0;
  float windowRingMask = windowEnabled
    ? clamp(windowOuterMask - windowMask, 0.0, 1.0)
    : 0.0;
  float windowBlend = clamp(windowMask + windowRingMask, 0.0, 1.0);
  float windowInnerGlow = windowEnabled
    ? 1.0 - smoothstep(uWindowRadius - 0.06, uWindowRadius - 0.006, windowDistance)
    : 0.0;

  if (uCompositeMode > 0.5) {
    vec3 fullscreenRayDirection = reconstructDirection(vUV);
    float fullscreenHitMask = 0.0;
    float fullscreenStepCount = 0.0;
    vec3 fullscreenSdfColor = marchScene(uCameraPosition, fullscreenRayDirection, fullscreenHitMask, fullscreenStepCount);

    if (windowEnabled && windowDistance <= windowOuterRadius) {
      vec3 meshWindow = texture2D(textureSampler, vUV).rgb;
      vec3 enhancedMeshWindow = mix(meshWindow, meshWindow * 1.05 + uWindowFrameColor * 0.03, 0.2);
      vec3 framedWindow = mix(enhancedMeshWindow, uWindowFrameColor, clamp(windowRingMask * uWindowFrameGlow + windowInnerGlow * 0.1, 0.0, 1.0));
      vec3 composite = mix(fullscreenSdfColor, framedWindow, windowBlend);
      gl_FragColor = vec4(composite, source.a);
      return;
    }

    gl_FragColor = vec4(fullscreenSdfColor, source.a);
    return;
  }

  if (windowEnabled && windowDistance <= windowOuterRadius) {
    vec3 rayDirection = reconstructDirection(vUV);
    float hitMask = 0.0;
    float stepCount = 0.0;
    vec3 sdfColor = marchScene(uCameraPosition, rayDirection, hitMask, stepCount);
    vec3 enhancedWindow = mix(sdfColor, sdfColor * vec3(0.84, 1.04, 1.16) + uWindowFrameColor * 0.08, 0.4);
    vec3 framedWindow = mix(enhancedWindow, uWindowFrameColor, clamp(windowRingMask * uWindowFrameGlow + windowInnerGlow * 0.08, 0.0, 1.0));
    vec3 underlay = mix(source.rgb, source.rgb * 0.18 + uWindowFrameColor * 0.06, windowOuterMask * 0.9);
    vec3 windowColor = mix(underlay, framedWindow, windowBlend);
    gl_FragColor = vec4(windowColor, source.a);
    return;
  }

  if (portalOuterDistance > 1.0) {
    gl_FragColor = source;
    return;
  }

  float portalMask = 1.0 - smoothstep(0.984, 1.016, portalDistance);
  float portalOuterMask = 1.0 - smoothstep(0.988, 1.012, portalOuterDistance);
  float ringMask = clamp(portalOuterMask - portalMask, 0.0, 1.0);

  if (portalMask <= 0.001) {
    vec3 ringColor = mix(source.rgb, uPortalFrameColor, clamp(ringMask * uPortalFrameGlow, 0.0, 1.0));
    gl_FragColor = vec4(ringColor, source.a);
    return;
  }

  vec3 rayDirection = reconstructDirection(vUV);
  float hitMask = 0.0;
  float stepCount = 0.0;
  vec3 sdfColor = marchScene(uCameraPosition, rayDirection, hitMask, stepCount);
  vec3 portalColor = sdfColor;
  vec3 framedPortal = mix(portalColor, uPortalFrameColor, clamp(ringMask * uPortalFrameGlow, 0.0, 1.0));

  vec3 color = mix(source.rgb, framedPortal, clamp(portalMask + ringMask, 0.0, 1.0));
  gl_FragColor = vec4(color, source.a);
}
`;
