import type { AssetDefinition } from "./AssetTypes";

/** Default manifest used by the prototype scene. */
export const DEFAULT_ASSET_MANIFEST: AssetDefinition[] = [
  {
    id: "boot-grid",
    kind: "texture",
    url: "procedural:boot-grid",
    phase: "boot",
    owner: "ground material",
    description: "Startup-ready prototype texture for boot-phase validation"
  },
  {
    id: "prototype-marker",
    kind: "container",
    url: "/assets/models/prototype-marker.gltf",
    phase: "critical",
    owner: "scene validation container",
    description: "Minimal embedded glTF marker used to validate scene-container loading"
  },
  {
    id: "deferred-orb",
    kind: "texture",
    url: "procedural:deferred-orb",
    phase: "deferred",
    owner: "accent sphere material",
    description: "Deferred accent texture to verify non-blocking background loads"
  },
  {
    id: "temple-stone",
    kind: "texture",
    url: "procedural:temple-stone",
    phase: "boot",
    owner: "temple stone material",
    description: "Cracked sandstone texture used by the rebuilt temple showcase"
  },
  {
    id: "sun-glyph",
    kind: "texture",
    url: "procedural:sun-glyph",
    phase: "critical",
    owner: "temple glyph material",
    description: "Warm ceremonial glyph texture used on temple banners and altar accents"
  },
  {
    id: "spirit-runes",
    kind: "texture",
    url: "procedural:spirit-runes",
    phase: "deferred",
    owner: "spirit rune material",
    description: "Cool spectral rune texture used for mirrored spirit-world accents"
  }
];
