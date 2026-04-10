import { useMemo } from "react";
import type {
  DetectedRegion,
  RegionContentMap,
  RegionLayoutEntry,
  RegionLayoutMap,
  RegionOverridesMap,
} from "../types";

const EDITABLE_PROPS = ["backgroundColor", "color", "fontSize", "borderRadius", "fontWeight"] as const;

const TEXT_KINDS = new Set(["heading", "link", "button", "input"]);

type Props = {
  regions: DetectedRegion[];
  regionOverrides: RegionOverridesMap;
  regionLayout: RegionLayoutMap;
  regionContent: RegionContentMap;
  selectedId: string | null;
  onSelectRegion: (id: string | null) => void;
  onRegionStyleChange: (regionId: string, prop: string, value: string) => void;
  onRegionLayoutChange: (regionId: string, patch: RegionLayoutEntry) => void;
  onRegionContentChange: (regionId: string, text: string) => void;
};

function effectiveRect(r: DetectedRegion, layout: RegionLayoutEntry | undefined) {
  const L = layout || {};
  return {
    x: L.x ?? r.rect.x,
    y: L.y ?? r.rect.y,
    w: L.w ?? r.rect.w,
    h: L.h ?? r.rect.h,
  };
}

/** #rrggbb for color input, or null when we only show the text field */
function approxHexForPicker(css: string | undefined): string | null {
  if (!css) return null;
  const s = css.trim();
  const hex6 = s.match(/^#([0-9a-f]{6})$/i);
  if (hex6) return `#${hex6[1]}`.toLowerCase();
  const m = s.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return null;
  const h = (n: string) => Number(n).toString(16).padStart(2, "0");
  return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
}

export function ComponentInspector({
  regions,
  regionOverrides,
  regionLayout,
  regionContent,
  selectedId,
  onSelectRegion,
  onRegionStyleChange,
  onRegionLayoutChange,
  onRegionContentChange,
}: Props) {
  const selected = useMemo(
    () => (selectedId ? regions.find((r) => r.id === selectedId) ?? null : null),
    [regions, selectedId]
  );

  const effectiveSummary = useMemo(() => {
    if (!selected) return null;
    const ov = regionOverrides[selected.id] || {};
    return { ...selected.styleSummary, ...ov };
  }, [selected, regionOverrides]);

  const layoutEntry = selected ? regionLayout[selected.id] : undefined;
  const er = selected ? effectiveRect(selected, layoutEntry) : null;

  if (!regions.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line/80 bg-canvas/30 p-8 text-center">
        <p className="text-sm font-medium text-fg">No components yet</p>
        <p className="mt-2 text-xs text-muted">
          Run <strong className="text-fg/90">Ingest &amp; extract</strong> on a URL. We&apos;ll slice the viewport into
          buttons, links, headings, and more so you can tune each piece.
        </p>
      </div>
    );
  }

  if (!selected || !effectiveSummary || !er) {
    return (
      <div className="rounded-2xl border border-line/80 bg-panel/30 p-8 text-center">
        <p className="text-sm font-medium text-fg">Select a component</p>
        <p className="mt-2 text-xs text-muted">
          Choose an item in the list, or click a layer on the artboard (or an overlay in capture view).
        </p>
      </div>
    );
  }

  const zVal =
    layoutEntry?.zIndex !== undefined && layoutEntry?.zIndex !== null
      ? layoutEntry.zIndex
      : regions.indexOf(selected);
  const rot = layoutEntry?.rotation !== undefined && layoutEntry?.rotation !== null ? layoutEntry.rotation : 0;
  const hidden = Boolean(layoutEntry?.hidden);

  const setLayoutPct = (key: "x" | "y" | "w" | "h", pctStr: string) => {
    const n = parseFloat(pctStr);
    if (Number.isNaN(n)) return;
    const v = Math.max(0, Math.min(100, n)) / 100;
    onRegionLayoutChange(selected.id, { [key]: v });
  };

  return (
    <div className="rounded-2xl border border-line/80 bg-panel/40 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">{selected.kind}</span>
          <p className="text-base font-semibold text-fg">{selected.label || "(no label)"}</p>
          <p className="mt-1 font-mono text-[10px] text-muted break-all">{selected.selector}</p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-lg border border-line/80 px-3 py-1.5 text-xs text-muted hover:bg-canvas hover:text-fg"
          onClick={() => onSelectRegion(null)}
        >
          Deselect
        </button>
      </div>
      <p className="mb-3 text-[11px] text-muted">
        Style and layout are saved with this site; they don&apos;t change the live URL.
      </p>

      <div className="mb-5 border-b border-line/60 pb-5">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted">Layout (artboard)</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ["x", "X %"],
              ["y", "Y %"],
              ["w", "W %"],
              ["h", "H %"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="mb-0.5 block text-[10px] text-muted">{label}</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={Math.round(er[key] * 1000) / 10}
                onChange={(e) => setLayoutPct(key, e.target.value)}
                className="w-full rounded-lg border border-line/80 bg-canvas px-2 py-1.5 font-mono text-xs"
              />
            </label>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-0.5 block text-[10px] text-muted">z-index</span>
            <input
              type="number"
              value={zVal}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isNaN(v)) return;
                onRegionLayoutChange(selected.id, { zIndex: v });
              }}
              className="w-full rounded-lg border border-line/80 bg-canvas px-2 py-1.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="mb-0.5 block text-[10px] text-muted">Rotation (deg)</span>
            <input
              type="number"
              value={rot}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isNaN(v)) return;
                onRegionLayoutChange(selected.id, { rotation: v });
              }}
              className="w-full rounded-lg border border-line/80 bg-canvas px-2 py-1.5 font-mono text-xs"
            />
          </label>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-fg">
          <input
            type="checkbox"
            checked={hidden}
            onChange={(e) => onRegionLayoutChange(selected.id, { hidden: e.target.checked })}
            className="rounded border-line"
          />
          Hide layer on artboard
        </label>
      </div>

      {TEXT_KINDS.has(selected.kind) && (
        <div className="mb-5 border-b border-line/60 pb-5">
          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-muted">Copy</span>
            <textarea
              value={regionContent[selected.id] ?? selected.label}
              onChange={(e) => onRegionContentChange(selected.id, e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-line/80 bg-canvas px-2 py-2 text-sm"
            />
          </label>
        </div>
      )}

      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted">Appearance</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {EDITABLE_PROPS.map((prop) => {
          const val = effectiveSummary[prop] ?? "";
          const pickerHex = prop === "backgroundColor" || prop === "color" ? approxHexForPicker(val) : null;
          return (
            <label key={prop} className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-muted">{prop}</span>
              <div className="flex flex-wrap items-center gap-2">
                {pickerHex && (
                  <input
                    type="color"
                    value={pickerHex}
                    onChange={(e) => onRegionStyleChange(selected.id, prop, e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-line/80 bg-transparent p-0.5"
                    title="Pick color"
                  />
                )}
                <input
                  value={val}
                  onChange={(e) => onRegionStyleChange(selected.id, prop, e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-line/80 bg-canvas px-2 py-2 font-mono text-xs"
                  placeholder={selected.styleSummary[prop] ?? ""}
                />
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
