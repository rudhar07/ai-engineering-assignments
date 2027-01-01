import { createStatelessMemory } from "./statelessMemory.js";
import { arrayMemory } from "./arrayMemory.js";
import { createMapMemory } from "./mapMemory.js";

export function createMemory(mode = "map") {
  if (mode === "stateless") return createStatelessMemory();
  if (mode === "array") return arrayMemory;
  if (mode === "map") return createMapMemory();
  throw new Error(`Unknown MEMORY_MODE "${mode}". Use stateless, array or map.`);
}
