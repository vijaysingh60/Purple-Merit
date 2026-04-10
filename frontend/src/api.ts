import type { DetectedRegion, LockedRef, RegionContentMap, RegionLayoutMap, TokenBundle } from "./types";

const base = "/api/sites";

export async function scrapeUrl(url: string): Promise<{
  siteId: string;
  sourceUrl?: string;
  previewScreenshot: string | null;
  detectedRegions: DetectedRegion[];
  status: string;
  message: string | null;
  tokens: TokenBundle | null;
}> {
  const res = await fetch(`${base}/scrape`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function fetchSite(id: string): Promise<{
  id: string;
  url: string;
  extractionStatus: string;
  errorMessage: string | null;
  previewScreenshot: string | null;
  detectedRegions: unknown;
  tokens: TokenBundle | null;
}> {
  const res = await fetch(`${base}/${id}`);
  if (!res.ok) throw new Error("Failed to load site");
  return res.json();
}

export async function patchTokens(
  siteId: string,
  patch: Partial<{
    colors: object;
    typography: object;
    spacing: object;
    shape: object;
    regionOverrides: Record<string, Record<string, string>>;
    regionLayout: RegionLayoutMap;
    regionContent: RegionContentMap;
  }>
): Promise<{ tokens: TokenBundle }> {
  const res = await fetch(`${base}/${siteId}/tokens`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Save failed");
  return res.json();
}

export async function setLock(
  siteId: string,
  category: string,
  path: string,
  locked: boolean
): Promise<{ locked: LockedRef[] }> {
  const res = await fetch(`${base}/${siteId}/lock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category, path, locked }),
  });
  if (!res.ok) throw new Error("Lock failed");
  return res.json();
}

export async function fetchVersions(siteId: string): Promise<{
  versions: { id: string; createdAt: string; changeSummary: string | null; snapshotAfter: unknown }[];
}> {
  const res = await fetch(`${base}/${siteId}/versions`);
  if (!res.ok) throw new Error("Versions failed");
  return res.json();
}

export async function restoreVersion(siteId: string, versionId: string): Promise<{ tokens: TokenBundle }> {
  const res = await fetch(`${base}/${siteId}/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ versionId }),
  });
  if (!res.ok) throw new Error("Restore failed");
  return res.json();
}

export function exportUrl(siteId: string, format: "css" | "json" | "tailwind"): string {
  return `${base}/${siteId}/export?format=${format}`;
}
