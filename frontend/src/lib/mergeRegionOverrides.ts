import type { RegionOverridesMap } from "../types";

export function mergeRegionOverrides(base: RegionOverridesMap, patch: RegionOverridesMap): RegionOverridesMap {
  const out: RegionOverridesMap = { ...base };
  for (const [regionId, props] of Object.entries(patch)) {
    out[regionId] = { ...(base[regionId] || {}), ...props };
  }
  return out;
}
