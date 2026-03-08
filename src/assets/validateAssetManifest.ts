import type { AssetDefinition } from "./AssetTypes";

/** Validates the scaffold's asset-manifest rules and returns human-readable errors. */
export function validateAssetManifest(definitions: AssetDefinition[]): string[] {
  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (const definition of definitions) {
    if (!definition.id.trim()) {
      errors.push("Asset definition contains an empty id.");
    }

    if (seenIds.has(definition.id)) {
      errors.push(`Duplicate asset id: ${definition.id}`);
    }

    seenIds.add(definition.id);

    if (!definition.url.trim()) {
      errors.push(`Asset "${definition.id}" has an empty url.`);
    }

    if (definition.kind === "container" && !/\.(gltf|glb)$/i.test(definition.url)) {
      errors.push(`Container asset "${definition.id}" should point to a .gltf or .glb file.`);
    }

    if (
      definition.kind !== "container"
      && definition.url.startsWith("/assets/") === false
      && definition.url.startsWith("data:") === false
      && definition.url.startsWith("procedural:") === false
    ) {
      errors.push(`Asset "${definition.id}" should use /assets/..., data:, or procedural: URLs in the current scaffold.`);
    }
  }

  return errors;
}
