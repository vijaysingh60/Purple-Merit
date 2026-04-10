import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  exportUrl,
  fetchSite,
  fetchVersions,
  patchTokens,
  restoreVersion,
  scrapeUrl,
  setLock,
} from "./api";
import { tokensToPreviewStyle } from "./lib/cssVars";
import { hexToRgbString } from "./lib/colorUtils";
import { mergeRegionContent } from "./lib/mergeRegionContent";
import { mergeRegionLayout } from "./lib/mergeRegionLayout";
import { mergeRegionOverrides } from "./lib/mergeRegionOverrides";
import type {
  ColorTokens,
  DetectedRegion,
  LockedRef,
  RegionLayoutEntry,
  ShapeTokens,
  SpacingTokens,
  TokenBundle,
  TypographyTokens,
} from "./types";
import { PreviewGrid } from "./components/PreviewGrid";
import { RegionArtboard } from "./components/RegionArtboard";
import { SourceSiteFrame } from "./components/SourceSiteFrame";
import { ComponentInspector } from "./components/ComponentInspector";
import { DestructuredComponentsPanel } from "./components/DestructuredComponentsPanel";
import { LockToggle } from "./components/LockToggle";
import { ParsingSkeleton } from "./components/ParsingSkeleton";

const STORAGE_KEY = "stylesync_site_id";

function hostFromUrl(u: string): string {
  try {
    return new URL(u).hostname;
  } catch {
    return u;
  }
}

function normalizeTokens(raw: TokenBundle | null | undefined): TokenBundle {
  const d = defaultBundle();
  if (!raw) return d;
  return {
    ...d,
    ...raw,
    shape: { ...d.shape, ...(raw.shape || {}) },
    regionOverrides: { ...d.regionOverrides, ...(raw.regionOverrides || {}) },
    regionLayout: { ...d.regionLayout, ...(raw.regionLayout || {}) },
    regionContent: { ...d.regionContent, ...(raw.regionContent || {}) },
    locked: raw.locked ?? [],
  };
}

function defaultBundle(): TokenBundle {
  return {
    colors: {
      primary: "#8b5cf6",
      secondary: "#6366f1",
      accent: "#22d3ee",
      background: "#0c0c0f",
      surface: "#14141a",
      text: "#f4f4f5",
      muted: "#a1a1aa",
      border: "#27272a",
      palette: ["#8b5cf6", "#6366f1", "#22d3ee", "#0f172a", "#f8fafc"],
    },
    typography: {
      headingFont: '"Inter", system-ui, sans-serif',
      bodyFont: '"Inter", system-ui, sans-serif',
      monoFont: '"JetBrains Mono", ui-monospace, monospace',
      baseSize: "16px",
      scale: {
        h1: "2.25rem",
        h2: "1.75rem",
        h3: "1.25rem",
        body: "1rem",
        small: "0.875rem",
        caption: "0.75rem",
      },
      weights: { regular: 400, medium: 500, semibold: 600, bold: 700 },
      lineHeights: { tight: 1.2, normal: 1.5, relaxed: 1.65 },
    },
    spacing: { unit: 4, scale: [0, 1, 2, 3, 4, 6, 8, 12, 16] },
    shape: {
      radiusSm: "6px",
      radiusMd: "12px",
      radiusLg: "16px",
      buttonRadius: "12px",
      inputRadius: "10px",
      cardShadow: "0 12px 40px rgba(0,0,0,0.22)",
      sectionGapScale: 1,
      headingLetterSpacing: "normal",
      buttonTextTransform: "none",
      previewBorderWidth: "1px",
    },
    regionOverrides: {},
    regionLayout: {},
    regionContent: {},
    locked: [],
  };
}

export function App() {
  const [url, setUrl] = useState("https://vercel.com");
  const [siteId, setSiteId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [bundle, setBundle] = useState<TokenBundle>(defaultBundle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<{ id: string; createdAt: string; changeSummary: string | null }[]>([]);
  const [sourceHost, setSourceHost] = useState<string | null>(null);
  const [sourcePageUrl, setSourcePageUrl] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const [detectedRegions, setDetectedRegions] = useState<DetectedRegion[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [artboardMode, setArtboardMode] = useState<"capture" | "edit">("edit");

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const previewStyle = useMemo(
    () => tokensToPreviewStyle(bundle.colors, bundle.typography, bundle.spacing, bundle.shape),
    [bundle.colors, bundle.typography, bundle.spacing, bundle.shape]
  );

  const loadSite = useCallback(async (id: string) => {
    const data = await fetchSite(id);
    if (data.tokens) setBundle(normalizeTokens(data.tokens));
    setSourceHost(hostFromUrl(data.url));
    setSourcePageUrl(data.url);
    setPreviewScreenshot(data.previewScreenshot ?? null);
    setDetectedRegions(Array.isArray(data.detectedRegions) ? (data.detectedRegions as DetectedRegion[]) : []);
    setSelectedRegionId(null);
    setStatusMsg(data.errorMessage);
  }, []);

  useEffect(() => {
    if (!siteId) return;
    loadSite(siteId).catch(() => setError("Could not restore session"));
  }, [siteId, loadSite]);

  useEffect(() => {
    if (selectedRegionId && !detectedRegions.some((r) => r.id === selectedRegionId)) {
      setSelectedRegionId(null);
    }
  }, [detectedRegions, selectedRegionId]);

  const scheduleSave = useCallback(
    (partial: Partial<{
      colors: object;
      typography: object;
      spacing: object;
      shape: object;
      regionOverrides: Record<string, Record<string, string>>;
      regionLayout: Record<string, RegionLayoutEntry>;
      regionContent: Record<string, string>;
    }>) => {
      if (!siteId) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        patchTokens(siteId, partial).catch(() => setError("Autosave failed"));
      }, 450);
    },
    [siteId]
  );

  const updateColor = (key: keyof ColorTokens, value: string) => {
    setBundle((b) => ({ ...b, colors: { ...b.colors, [key]: value } }));
    scheduleSave({ colors: { [key]: value } as object });
  };

  const updateTypo = (patch: Partial<TypographyTokens>) => {
    setBundle((b) => ({
      ...b,
      typography: {
        ...b.typography,
        ...patch,
        scale: { ...b.typography.scale, ...(patch.scale || {}) },
        weights: { ...b.typography.weights, ...(patch.weights || {}) },
        lineHeights: { ...b.typography.lineHeights, ...(patch.lineHeights || {}) },
      },
    }));
    scheduleSave({ typography: patch as object });
  };

  const updateScaleKey = (key: keyof TypographyTokens["scale"], value: string) => {
    setBundle((b) => ({
      ...b,
      typography: { ...b.typography, scale: { ...b.typography.scale, [key]: value } },
    }));
    scheduleSave({ typography: { scale: { [key]: value } } as object });
  };

  const updateSpacingUnit = (unit: number) => {
    setBundle((b) => ({ ...b, spacing: { ...b.spacing, unit } }));
    scheduleSave({ spacing: { unit } as object });
  };

  const updateSpacingStep = (index: number, value: number) => {
    setBundle((b) => {
      const scale = [...b.spacing.scale];
      scale[index] = value;
      scheduleSave({ spacing: { scale } as object });
      return { ...b, spacing: { ...b.spacing, scale } };
    });
  };

  const updateShape = (patch: Partial<ShapeTokens>) => {
    setBundle((b) => ({ ...b, shape: { ...b.shape, ...patch } }));
    scheduleSave({ shape: patch as object });
  };

  const updateRegionStyle = (regionId: string, prop: string, value: string) => {
    setBundle((b) => ({
      ...b,
      regionOverrides: mergeRegionOverrides(b.regionOverrides, { [regionId]: { [prop]: value } }),
    }));
    scheduleSave({ regionOverrides: { [regionId]: { [prop]: value } } });
  };

  const updateRegionLayout = (regionId: string, patch: RegionLayoutEntry) => {
    setBundle((b) => ({
      ...b,
      regionLayout: mergeRegionLayout(b.regionLayout, { [regionId]: patch }),
    }));
    scheduleSave({ regionLayout: { [regionId]: patch } });
  };

  const updateRegionContent = (regionId: string, text: string) => {
    setBundle((b) => ({
      ...b,
      regionContent: mergeRegionContent(b.regionContent, { [regionId]: text }),
    }));
    scheduleSave({ regionContent: { [regionId]: text } });
  };

  const handleScrape = async () => {
    setError(null);
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await scrapeUrl(url);
      setSiteId(res.siteId);
      localStorage.setItem(STORAGE_KEY, res.siteId);
      if (res.tokens) setBundle(normalizeTokens(res.tokens));
      setSourceHost(hostFromUrl(res.sourceUrl || url));
      setSourcePageUrl(res.sourceUrl || url);
      setPreviewScreenshot(res.previewScreenshot ?? null);
      setDetectedRegions(Array.isArray(res.detectedRegions) ? res.detectedRegions : []);
      setSelectedRegionId(null);
      setStatusMsg(res.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleLock = async (category: string, path: string, locked: boolean) => {
    if (!siteId) return;
    const r = await setLock(siteId, category, path, locked);
    setBundle((b) => ({ ...b, locked: r.locked }));
  };

  const openVersions = async () => {
    if (!siteId) return;
    const v = await fetchVersions(siteId);
    setVersions(v.versions);
    setVersionsOpen(true);
  };

  const handleRestore = async (versionId: string) => {
    if (!siteId) return;
    const r = await restoreVersion(siteId, versionId);
    setBundle(normalizeTokens(r.tokens));
    setSelectedRegionId(null);
    setVersionsOpen(false);
  };

  return (
    <div className="min-h-full bg-canvas bg-[radial-gradient(ellipse_at_top,_rgba(139,92,246,0.12),_transparent_55%)]">
      <header className="border-b border-line/80 bg-panel/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 md:flex-row md:items-end md:justify-between md:px-8">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-muted">StyleSync</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-fg md:text-4xl">
              Living design systems from any URL
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              Scrape, normalize, and tune tokens — then preview them on a live component kit. Lock what matters;
              history keeps every iteration.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openVersions}
              disabled={!siteId}
              className="rounded-xl border border-line/80 bg-panel px-4 py-2 text-sm font-medium text-fg transition hover:border-line disabled:opacity-40"
            >
              Version history
            </button>
            <div className="relative">
              <select
                className="appearance-none rounded-xl border border-line/80 bg-panel py-2 pl-4 pr-10 text-sm font-medium text-fg"
                defaultValue=""
                onChange={(e) => {
                  const fmt = e.target.value as "css" | "json" | "tailwind";
                  if (!fmt || !siteId) return;
                  window.open(exportUrl(siteId, fmt), "_blank");
                  e.target.value = "";
                }}
              >
                <option value="">Export…</option>
                <option value="css">CSS variables</option>
                <option value="json">Design tokens (JSON)</option>
                <option value="tailwind">Tailwind theme</option>
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">▾</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <section className="mb-10 rounded-2xl border border-line/80 bg-panel/30 p-4 md:p-6">
          <label className="block text-sm font-medium text-fg">Source URL</label>
          <div className="mt-3 flex flex-col gap-3 md:flex-row">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="flex-1 rounded-xl border border-line/80 bg-canvas px-4 py-3 text-sm text-fg outline-none ring-accent/30 focus:ring-2"
            />
            <button
              type="button"
              onClick={handleScrape}
              disabled={loading}
              className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? "Analyzing…" : "Ingest & extract"}
            </button>
          </div>
          {statusMsg && (
            <p className="mt-3 text-sm text-amber-200/90">
              {statusMsg}
            </p>
          )}
        </section>

        {loading && <ParsingSkeleton />}

        {error && (
          <div className="mb-10 overflow-hidden rounded-2xl border border-red-500/30 bg-gradient-to-br from-red-950/40 to-panel/80 p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-fg">We couldn&apos;t fully reach that page</h2>
                <p className="mt-1 text-sm text-muted">{error}</p>
                <p className="mt-3 text-sm text-muted">
                  Some sites block scanners or require authentication. You can still craft tokens manually in the
                  editors — exports stay fully usable.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="shrink-0 rounded-xl border border-line/80 px-4 py-2 text-sm text-fg hover:bg-panel"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {!loading && (
          <>
            <section className="mb-12 space-y-5">
              <div className="max-w-2xl">
                <h2 className="font-display text-xl font-semibold tracking-tight text-fg md:text-2xl">
                  Homepage → components
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Use the artboard to move, resize, and rotate layers like a mini design tool, or switch to capture view
                  for simple purple overlays. List + inspector stay the same — everything saves with this site.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setArtboardMode("edit")}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                    artboardMode === "edit"
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-line/80 bg-panel/50 text-muted hover:text-fg"
                  }`}
                >
                  Artboard
                </button>
                <button
                  type="button"
                  onClick={() => setArtboardMode("capture")}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                    artboardMode === "capture"
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-line/80 bg-panel/50 text-muted hover:text-fg"
                  }`}
                >
                  Capture overlays
                </button>
              </div>
              {artboardMode === "edit" ? (
                <RegionArtboard
                  dataUrl={previewScreenshot}
                  hostname={sourceHost}
                  pageUrl={sourcePageUrl ?? undefined}
                  regions={detectedRegions}
                  regionOverrides={bundle.regionOverrides}
                  regionLayout={bundle.regionLayout}
                  regionContent={bundle.regionContent}
                  selectedId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                  onRegionLayoutChange={updateRegionLayout}
                  onRegionContentChange={updateRegionContent}
                />
              ) : (
                <SourceSiteFrame
                  dataUrl={previewScreenshot}
                  hostname={sourceHost}
                  pageUrl={sourcePageUrl ?? undefined}
                  regions={detectedRegions}
                  regionOverrides={bundle.regionOverrides}
                  selectedId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                />
              )}
              <div
                className={
                  detectedRegions.length > 0
                    ? "grid gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]"
                    : "grid gap-6"
                }
              >
                {detectedRegions.length > 0 && (
                  <DestructuredComponentsPanel
                    regions={detectedRegions}
                    selectedId={selectedRegionId}
                    onSelectRegion={setSelectedRegionId}
                  />
                )}
                <ComponentInspector
                  regions={detectedRegions}
                  regionOverrides={bundle.regionOverrides}
                  regionLayout={bundle.regionLayout}
                  regionContent={bundle.regionContent}
                  selectedId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                  onRegionStyleChange={updateRegionStyle}
                  onRegionLayoutChange={updateRegionLayout}
                  onRegionContentChange={updateRegionContent}
                />
              </div>
            </section>

            <div className="mb-6 max-w-2xl">
              <h2 className="font-display text-lg font-semibold text-fg">Design tokens &amp; kit preview</h2>
              <p className="mt-1 text-sm text-muted">
                Global colors, type, spacing, and shape feed the playground on the right — stack with per-component
                tweaks above.
              </p>
            </div>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-6">
              <Panel title="Colors" subtitle="Extracted palette + semantic roles">
                <div className="grid gap-4 sm:grid-cols-2">
                  {(Object.keys(bundle.colors).filter((k) => k !== "palette") as (keyof ColorTokens)[]).map(
                    (key) => (
                      <ColorField
                        key={key}
                        label={key}
                        value={bundle.colors[key] as string}
                        locked={bundle.locked}
                        onChange={(v) => updateColor(key, v)}
                        onLock={(locked) => handleLock("colors", key, locked)}
                      />
                    )
                  )}
                </div>
              </Panel>

              <Panel title="Typography" subtitle="Fonts, scale, and rhythm">
                <div className="space-y-4">
                  <FieldRow
                    label="Heading font"
                    locked={bundle.locked}
                    lockPath="headingFont"
                    onLock={(l) => handleLock("typography", "headingFont", l)}
                  >
                    <input
                      value={bundle.typography.headingFont}
                      onChange={(e) => updateTypo({ headingFont: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 text-sm"
                    />
                  </FieldRow>
                  <FieldRow
                    label="Body font"
                    lockPath="bodyFont"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("typography", "bodyFont", l)}
                  >
                    <input
                      value={bundle.typography.bodyFont}
                      onChange={(e) => updateTypo({ bodyFont: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 text-sm"
                    />
                  </FieldRow>
                  <FieldRow
                    label="Mono font"
                    lockPath="monoFont"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("typography", "monoFont", l)}
                  >
                    <input
                      value={bundle.typography.monoFont}
                      onChange={(e) => updateTypo({ monoFont: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </FieldRow>
                  <FieldRow
                    label="Base size"
                    lockPath="baseSize"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("typography", "baseSize", l)}
                  >
                    <input
                      value={bundle.typography.baseSize}
                      onChange={(e) => updateTypo({ baseSize: e.target.value })}
                      placeholder="16px"
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </FieldRow>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ["regular", "Weight · regular"],
                        ["medium", "Weight · medium"],
                        ["semibold", "Weight · semibold"],
                        ["bold", "Weight · bold"],
                      ] as const
                    ).map(([key, label]) => (
                      <FieldRow
                        key={key}
                        label={label}
                        lockPath={`weights.${key}`}
                        locked={bundle.locked}
                        onLock={(l) => handleLock("typography", `weights.${key}`, l)}
                      >
                        <input
                          type="number"
                          min={100}
                          max={900}
                          step={100}
                          value={bundle.typography.weights[key]}
                          onChange={(e) =>
                            updateTypo({ weights: { [key]: Number(e.target.value) } as TypographyTokens["weights"] })
                          }
                          className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                        />
                      </FieldRow>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["tight", "Line · tight"],
                        ["normal", "Line · normal"],
                        ["relaxed", "Line · relaxed"],
                      ] as const
                    ).map(([key, label]) => (
                      <FieldRow
                        key={key}
                        label={label}
                        lockPath={`lineHeights.${key}`}
                        locked={bundle.locked}
                        onLock={(l) => handleLock("typography", `lineHeights.${key}`, l)}
                      >
                        <input
                          type="number"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={bundle.typography.lineHeights[key]}
                          onChange={(e) =>
                            updateTypo({
                              lineHeights: { [key]: Number(e.target.value) } as TypographyTokens["lineHeights"],
                            })
                          }
                          className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                        />
                      </FieldRow>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(Object.keys(bundle.typography.scale) as (keyof TypographyTokens["scale"])[]).map((k) => (
                      <FieldRow
                        key={k}
                        label={`Scale · ${k}`}
                        lockPath={`scale.${k}`}
                        locked={bundle.locked}
                        onLock={(l) => handleLock("typography", `scale.${k}`, l)}
                      >
                        <input
                          value={bundle.typography.scale[k]}
                          onChange={(e) => updateScaleKey(k, e.target.value)}
                          className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 text-sm"
                        />
                      </FieldRow>
                    ))}
                  </div>
                </div>
              </Panel>

              <Panel
                title="Layout & surface"
                subtitle="Radii, shadows, and rhythm inferred from the page (not the dashboard chrome)"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <ShapeField
                    label="Button radius"
                    lockPath="buttonRadius"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "buttonRadius", l)}
                  >
                    <input
                      value={bundle.shape.buttonRadius}
                      onChange={(e) => updateShape({ buttonRadius: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </ShapeField>
                  <ShapeField
                    label="Card / panel radius"
                    lockPath="radiusMd"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "radiusMd", l)}
                  >
                    <input
                      value={bundle.shape.radiusMd}
                      onChange={(e) => updateShape({ radiusMd: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </ShapeField>
                  <ShapeField
                    label="Preview shell radius"
                    lockPath="radiusLg"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "radiusLg", l)}
                  >
                    <input
                      value={bundle.shape.radiusLg}
                      onChange={(e) => updateShape({ radiusLg: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </ShapeField>
                  <ShapeField
                    label="Input radius"
                    lockPath="inputRadius"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "inputRadius", l)}
                  >
                    <input
                      value={bundle.shape.inputRadius}
                      onChange={(e) => updateShape({ inputRadius: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </ShapeField>
                </div>
                <div className="mt-4">
                  <ShapeField
                    label="Card shadow (CSS)"
                    lockPath="cardShadow"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "cardShadow", l)}
                  >
                    <textarea
                      value={bundle.shape.cardShadow}
                      onChange={(e) => updateShape({ cardShadow: e.target.value })}
                      rows={2}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-xs"
                    />
                  </ShapeField>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <ShapeField
                    label="Section density"
                    lockPath="sectionGapScale"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "sectionGapScale", l)}
                  >
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={bundle.shape.sectionGapScale}
                      onChange={(e) => updateShape({ sectionGapScale: Number(e.target.value) })}
                      className="spacing-range w-full"
                      style={previewStyle}
                    />
                    <p className="mt-1 text-xs text-muted">{bundle.shape.sectionGapScale.toFixed(2)}× vertical rhythm</p>
                  </ShapeField>
                  <ShapeField
                    label="Button text"
                    lockPath="buttonTextTransform"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "buttonTextTransform", l)}
                  >
                    <select
                      value={bundle.shape.buttonTextTransform}
                      onChange={(e) => updateShape({ buttonTextTransform: e.target.value })}
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 text-sm"
                    >
                      <option value="none">Sentence case</option>
                      <option value="uppercase">UPPERCASE</option>
                    </select>
                  </ShapeField>
                  <ShapeField
                    label="Heading letter-spacing"
                    lockPath="headingLetterSpacing"
                    locked={bundle.locked}
                    onLock={(l) => handleLock("shape", "headingLetterSpacing", l)}
                  >
                    <input
                      value={bundle.shape.headingLetterSpacing}
                      onChange={(e) => updateShape({ headingLetterSpacing: e.target.value })}
                      placeholder="normal, 0.02em, …"
                      className="w-full rounded-lg border border-line/80 bg-canvas px-3 py-2 font-mono text-sm"
                    />
                  </ShapeField>
                </div>
              </Panel>

              <Panel title="Spacing" subtitle="Base unit + modular scale (drag handles)">
                <div className="mb-4 rounded-xl border border-line/60 bg-canvas/30 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted">Base unit (px)</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted">{bundle.spacing.unit}px</span>
                      <LockToggle
                        locked={bundle.locked}
                        category="spacing"
                        path="unit"
                        onToggle={(l) => handleLock("spacing", "unit", l)}
                      />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    value={bundle.spacing.unit}
                    onChange={(e) => updateSpacingUnit(Number(e.target.value))}
                    className="spacing-range w-full"
                    style={previewStyle}
                  />
                </div>
                <div className="space-y-3">
                  {bundle.spacing.scale.map((step, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-xl border border-line/60 bg-canvas/30 p-2">
                      <LockToggle
                        locked={bundle.locked}
                        category="spacing"
                        path={`scale.${i}`}
                        onToggle={(l) => handleLock("spacing", `scale.${i}`, l)}
                      />
                      <span className="w-6 shrink-0 font-mono text-xs text-muted">{i}</span>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={step}
                        onChange={(e) => updateSpacingStep(i, Number(e.target.value))}
                        className="spacing-range min-w-0 flex-1"
                        style={previewStyle}
                      />
                      <span className="w-7 shrink-0 text-right font-mono text-xs text-muted">{step}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>

            <div className="lg:sticky lg:top-8 lg:self-start">
              <PreviewGrid style={previewStyle} sourceLabel={sourceHost} />
            </div>
          </div>
          </>
        )}
      </main>

      {versionsOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm md:items-center">
          <div className="max-h-[80vh] w-full max-w-lg overflow-hidden rounded-2xl border border-line/80 bg-panel shadow-glow">
            <div className="flex items-center justify-between border-b border-line/80 px-5 py-4">
              <h2 className="text-lg font-semibold">Version history</h2>
              <button type="button" className="text-sm text-muted hover:text-fg" onClick={() => setVersionsOpen(false)}>
                Close
              </button>
            </div>
            <ul className="max-h-[60vh] overflow-auto p-2">
              {versions.map((v) => (
                <li key={v.id} className="rounded-xl px-3 py-2 hover:bg-canvas/50">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{v.changeSummary || "update"}</p>
                      <p className="text-xs text-muted">{new Date(v.createdAt).toLocaleString()}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestore(v.id)}
                      className="rounded-lg border border-line/80 px-3 py-1 text-xs hover:bg-canvas"
                    >
                      Restore
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line/80 bg-panel/40 p-5">
      <h2 className="font-display text-lg font-semibold text-fg">{title}</h2>
      <p className="text-sm text-muted">{subtitle}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ShapeField({
  label,
  children,
  locked,
  lockPath,
  onLock,
}: {
  label: string;
  children: ReactNode;
  locked: LockedRef[];
  lockPath: string;
  onLock: (locked: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-canvas/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        <LockToggle locked={locked} category="shape" path={lockPath} onToggle={onLock} />
      </div>
      {children}
    </div>
  );
}

function ColorField({
  label,
  value,
  locked,
  onChange,
  onLock,
}: {
  label: string;
  value: string;
  locked: LockedRef[];
  onChange: (v: string) => void;
  onLock: (locked: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-canvas/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium capitalize text-muted">{label}</span>
        <LockToggle locked={locked} category="colors" path={label} onToggle={onLock} />
      </div>
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={normalizeHex(value)}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 cursor-pointer rounded-lg border border-line/80 bg-transparent p-1"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded-lg border border-line/80 bg-panel px-2 py-1.5 font-mono text-xs"
        />
      </div>
      {(hexToRgbString(value) || hexToRgbString(normalizeHex(value))) && (
        <p className="mt-1.5 font-mono text-[10px] text-muted">
          {hexToRgbString(value) || hexToRgbString(normalizeHex(value))}
        </p>
      )}
    </div>
  );
}

function FieldRow({
  label,
  children,
  locked,
  lockPath,
  onLock,
}: {
  label: string;
  children: ReactNode;
  locked: LockedRef[];
  lockPath: string;
  onLock: (locked: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-canvas/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        <LockToggle locked={locked} category="typography" path={lockPath} onToggle={onLock} />
      </div>
      {children}
    </div>
  );
}

function normalizeHex(input: string): string {
  if (/^#[0-9A-Fa-f]{6}$/.test(input)) return input;
  return "#888888";
}
