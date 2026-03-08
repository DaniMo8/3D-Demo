/** Small tuple helper used by the gameplay temple showcase model. */
export type GameplayVec3 = readonly [number, number, number];

/** Authored stepped terrace used by both mesh and SDF temple layouts. */
export interface TempleTerraceSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly size: GameplayVec3;
}

/** Authored stair step used for the summit climb. */
export interface TempleStepSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly size: GameplayVec3;
}

/** Column placement shared between both worlds. */
export interface TempleColumnSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly height: number;
  readonly diameter: number;
}

/** Brazier anchors used for mesh lights and mirrored spirit accents. */
export interface TempleBrazierSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly flameHeight: number;
}

/** Hanging banner or veil surface. */
export interface TempleBannerSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly size: readonly [number, number];
  readonly rotationY: number;
}

/** Floating crystal placement used to show off glow, transparency, and animation. */
export interface TempleCrystalSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly size: number;
  readonly rotationSpeed: number;
  readonly bobAmplitude: number;
  readonly bobSpeed: number;
  readonly phaseOffset: number;
}

/** Animated spirit orb authored for the mirrored SDF world. */
export interface TempleSpiritOrbSpec {
  readonly id: string;
  readonly position: GameplayVec3;
  readonly radius: number;
  readonly orbitRadius: number;
  readonly orbitSpeed: number;
  readonly bobAmplitude: number;
  readonly bobSpeed: number;
  readonly phaseOffset: number;
}

/** Hero portal platform and mirrored spirit-world anchors. */
export interface TemplePortalModel {
  readonly daisPosition: GameplayVec3;
  readonly daisSize: GameplayVec3;
  readonly altarPosition: GameplayVec3;
  readonly altarSize: GameplayVec3;
  readonly archPosition: GameplayVec3;
  readonly archRadius: number;
  readonly archMinorRadius: number;
  readonly spiritColumns: readonly GameplayVec3[];
  readonly sentinels: readonly GameplayVec3[];
  readonly spiritOrbs: readonly TempleSpiritOrbSpec[];
}

/** Pure authored data for the rebuilt temple gameplay slice. */
export interface GameplayTempleModel {
  readonly terraces: readonly TempleTerraceSpec[];
  readonly steps: readonly TempleStepSpec[];
  readonly columns: readonly TempleColumnSpec[];
  readonly braziers: readonly TempleBrazierSpec[];
  readonly banners: readonly TempleBannerSpec[];
  readonly crystals: readonly TempleCrystalSpec[];
  readonly portal: TemplePortalModel;
}

/** Builds the fresh temple showcase model used by the gameplay slice. */
export function createGameplayTempleModel(): GameplayTempleModel {
  return {
    terraces: [
      { id: "approach", position: [0, -1.86, 10.85], size: [10.45, 0.62, 10.45] },
      { id: "lower-terrace", position: [0, -1.18, 10.85], size: [8.55, 0.5, 8.55] },
      { id: "mid-terrace", position: [0, -0.58, 10.85], size: [6.85, 0.46, 6.85] },
      { id: "upper-terrace", position: [0, 0.04, 10.85], size: [5.35, 0.42, 5.35] },
      { id: "summit-stair-base", position: [0, 0.72, 10.85], size: [4.25, 0.46, 4.25] },
      { id: "summit", position: [0, 1.36, 10.85], size: [3.4, 0.58, 3.4] }
    ],
    steps: [
      { id: "step-1", position: [0, 0.72, 7.08], size: [2.55, 0.1, 0.55] },
      { id: "step-2", position: [0, 0.84, 7.84], size: [2.32, 0.1, 0.5] },
      { id: "step-3", position: [0, 0.96, 8.6], size: [2.08, 0.1, 0.46] },
      { id: "step-4", position: [0, 1.08, 9.36], size: [1.84, 0.1, 0.42] },
      { id: "step-5", position: [0, 1.2, 10.1], size: [1.62, 0.1, 0.38] }
    ],
    columns: [
      { id: "approach-left-front", position: [-5.9, -0.02, 5.1], height: 3.35, diameter: 0.52 },
      { id: "approach-right-front", position: [5.9, -0.02, 5.1], height: 3.35, diameter: 0.52 },
      { id: "approach-left-back", position: [-5.9, -0.02, 16.6], height: 3.35, diameter: 0.52 },
      { id: "approach-right-back", position: [5.9, -0.02, 16.6], height: 3.35, diameter: 0.52 },
      { id: "summit-left-front", position: [-2.95, 1.95, 8.08], height: 3.6, diameter: 0.46 },
      { id: "summit-right-front", position: [2.95, 1.95, 8.08], height: 3.6, diameter: 0.46 },
      { id: "summit-left-back", position: [-2.95, 1.95, 13.62], height: 3.6, diameter: 0.46 },
      { id: "summit-right-back", position: [2.95, 1.95, 13.62], height: 3.6, diameter: 0.46 }
    ],
    braziers: [
      { id: "approach-left", position: [-3.8, -1.5, -4.25], flameHeight: 0.58 },
      { id: "approach-right", position: [3.8, -1.5, -4.25], flameHeight: 0.58 },
      { id: "mid-left", position: [-3.4, -0.95, 1.85], flameHeight: 0.64 },
      { id: "mid-right", position: [3.4, -0.95, 1.85], flameHeight: 0.64 }
    ],
    banners: [
      { id: "left-approach-banner", position: [-5.0, 0.28, -0.95], size: [1.0, 2.85], rotationY: Math.PI / 2 },
      { id: "right-approach-banner", position: [5.0, 0.28, -0.95], size: [1.0, 2.85], rotationY: -Math.PI / 2 },
      { id: "left-rear-banner", position: [-4.9, 0.5, 4.05], size: [0.92, 2.55], rotationY: Math.PI / 2 },
      { id: "right-rear-banner", position: [4.9, 0.5, 4.05], size: [0.92, 2.55], rotationY: -Math.PI / 2 }
    ],
    crystals: [
      { id: "front-left-crystal", position: [-8.4, -1.12, -7.9], size: 0.7, rotationSpeed: 0.3, bobAmplitude: 0.14, bobSpeed: 0.82, phaseOffset: 0 },
      { id: "front-right-crystal", position: [8.4, -1.12, -7.9], size: 0.7, rotationSpeed: -0.3, bobAmplitude: 0.14, bobSpeed: 0.82, phaseOffset: 1.4 },
      { id: "rear-left-crystal", position: [-8.1, -1.0, 7.2], size: 0.78, rotationSpeed: 0.24, bobAmplitude: 0.16, bobSpeed: 0.7, phaseOffset: 2.1 },
      { id: "rear-right-crystal", position: [8.1, -1.0, 7.2], size: 0.78, rotationSpeed: -0.24, bobAmplitude: 0.16, bobSpeed: 0.7, phaseOffset: 3.4 }
    ],
    portal: {
      daisPosition: [0, 1.92, 10.85],
      daisSize: [2.05, 0.24, 2.05],
      altarPosition: [0, 2.38, 10.85],
      altarSize: [0.86, 0.34, 0.86],
      archPosition: [0, 3.82, 11.02],
      archRadius: 1.86,
      archMinorRadius: 0.2,
      spiritColumns: [
        [-1.85, 0.38, 9.12],
        [1.85, 0.38, 9.12]
      ],
      sentinels: [
        [-1.08, 1.52, 10.48],
        [1.08, 1.52, 10.48]
      ],
      spiritOrbs: [
        { id: "left-orb", position: [-1.24, 3.28, 10.66], radius: 0.3, orbitRadius: 0.2, orbitSpeed: 0.9, bobAmplitude: 0.14, bobSpeed: 1.2, phaseOffset: 0 },
        { id: "right-orb", position: [1.24, 3.18, 10.9], radius: 0.26, orbitRadius: 0.24, orbitSpeed: -1.05, bobAmplitude: 0.12, bobSpeed: 0.92, phaseOffset: 1.7 },
        { id: "crown-orb", position: [0, 4.18, 11.02], radius: 0.22, orbitRadius: 0.18, orbitSpeed: 1.28, bobAmplitude: 0.1, bobSpeed: 1.45, phaseOffset: 2.8 }
      ]
    }
  };
}

/** Formats a compact temple showcase summary for diagnostics and tests. */
export function formatGameplayTempleModelSummary(model: GameplayTempleModel): string {
  return `${model.terraces.length} terraces • ${model.columns.length} columns • ${model.braziers.length} braziers • ${model.banners.length} banners • ${model.crystals.length} crystals`;
}