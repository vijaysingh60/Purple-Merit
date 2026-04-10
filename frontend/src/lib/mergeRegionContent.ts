import type { RegionContentMap } from "../types";

export function mergeRegionContent(base: RegionContentMap, patch: RegionContentMap): RegionContentMap {
  return { ...base, ...patch };
}
