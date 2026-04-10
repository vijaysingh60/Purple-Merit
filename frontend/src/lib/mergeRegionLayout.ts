import type { RegionLayoutMap } from "../types";

export function mergeRegionLayout(base: RegionLayoutMap, patch: RegionLayoutMap): RegionLayoutMap {
  const out: RegionLayoutMap = { ...base };
  for (const [regionId, entry] of Object.entries(patch)) {
    out[regionId] = { ...(base[regionId] || {}), ...entry };
  }
  return out;
}
