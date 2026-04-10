import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type {
  DetectedRegion,
  RegionContentMap,
  RegionLayoutEntry,
  RegionLayoutMap,
  RegionOverridesMap,
} from "../types";
import { CAPTURE_VIEWPORT } from "../constants/capture";

const TEXT_KINDS = new Set(["heading", "link", "button", "input"]);

type DragMode = "move" | "resize" | "rotate";

type Interaction = {
  mode: DragMode;
  regionId: string;
  handle?: string;
  startClientX: number;
  startClientY: number;
  /** Normalized rect at pointer down */
  rect0: { x: number; y: number; w: number; h: number };
  rotation0: number;
  /** Radians from layer center to pointer at rotate start */
  pointerAngle0?: number;
};

type Props = {
  dataUrl: string | null;
  hostname: string | null;
  pageUrl?: string;
  regions: DetectedRegion[];
  regionOverrides: RegionOverridesMap;
  regionLayout: RegionLayoutMap;
  regionContent: RegionContentMap;
  selectedId: string | null;
  onSelectRegion: (id: string | null) => void;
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

function clampRect(x: number, y: number, w: number, h: number) {
  const minS = 0.02;
  let nw = Math.max(minS, Math.min(w, 1));
  let nh = Math.max(minS, Math.min(h, 1));
  let nx = Math.max(0, Math.min(x, 1 - nw));
  let ny = Math.max(0, Math.min(y, 1 - nh));
  if (nx + nw > 1) nx = 1 - nw;
  if (ny + nh > 1) ny = 1 - nh;
  return { x: nx, y: ny, w: nw, h: nh };
}

type ParsedRgba = { r: number; g: number; b: number; a: number };

/** Parse rgb/rgba and 3/6-digit hex; otherwise null. */
function parseCssColor(input: string | undefined): ParsedRgba | null {
  if (!input) return null;
  const s = input.trim().toLowerCase();
  if (s === "transparent" || s === "inherit" || s === "initial") return { r: 255, g: 255, b: 255, a: 0 };
  const rgba = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (rgba) {
    const a = rgba[4] !== undefined ? parseFloat(rgba[4]) : 1;
    return { r: +rgba[1], g: +rgba[2], b: +rgba[3], a: Number.isFinite(a) ? a : 1 };
  }
  const hex6 = s.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const h = hex6[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  const hex3 = s.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const h = hex3[1];
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: 1,
    };
  }
  return null;
}

function srgbLuminance(c: ParsedRgba): number {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const FROSTED: Pick<CSSProperties, "backdropFilter" | "WebkitBackdropFilter"> = {
  backdropFilter: "blur(10px)",
  WebkitBackdropFilter: "blur(10px)",
};

/**
 * Dark / scrim-like computed backgrounds from real sites read as solid black blocks on the artboard.
 * Use frosted, light overlays so the screenshot stays visible and layers still feel editable.
 */
function layerBackground(merged: Record<string, string>, thumb?: string | null): CSSProperties {
  const bg = merged.backgroundColor;
  const p = parseCssColor(bg);
  const lum = p ? srgbLuminance(p) * p.a : 1;
  const nearlyTransparent = !p || p.a < 0.06;
  const scrimLike = p && p.a < 0.5 && srgbLuminance(p) < 0.25;
  const darkOpaque = p && p.a > 0.65 && srgbLuminance(p) < 0.28;

  if (thumb) {
    return {
      backgroundImage: `url(${thumb})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      ...FROSTED,
      backgroundColor:
        nearlyTransparent || scrimLike || darkOpaque
          ? "rgba(255, 255, 255, 0.22)"
          : lum < 0.35 && p && p.a > 0.4
            ? "rgba(255, 255, 255, 0.18)"
            : "rgba(255, 255, 255, 0.06)",
      boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.14)",
    };
  }

  if (nearlyTransparent) {
    return {
      ...FROSTED,
      backgroundColor: "rgba(255, 255, 255, 0.07)",
      boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.1)",
    };
  }
  if (scrimLike || darkOpaque) {
    return {
      ...FROSTED,
      backgroundColor: "rgba(252, 252, 253, 0.78)",
      boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.06)",
    };
  }
  if (p && srgbLuminance(p) < 0.12 && p.a > 0.85) {
    return {
      ...FROSTED,
      backgroundColor: "rgba(244, 244, 246, 0.82)",
      boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.05)",
    };
  }

  return { backgroundColor: bg };
}

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

export function RegionArtboard({
  dataUrl,
  hostname,
  pageUrl,
  regions,
  regionOverrides,
  regionLayout,
  regionContent,
  selectedId,
  onSelectRegion,
  onRegionLayoutChange,
  onRegionContentChange,
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const [, bump] = useState(0);

  const indexById = useMemo(() => {
    const m = new Map<string, number>();
    regions.forEach((r, i) => m.set(r.id, i));
    return m;
  }, [regions]);

  const sorted = useMemo(() => {
    return regions
      .map((r, index) => ({
        region: r,
        index,
        z: regionLayout[r.id]?.zIndex ?? index,
      }))
      .sort((a, b) => a.z - b.z);
  }, [regions, regionLayout]);

  const boardSize = useCallback(() => {
    const el = boardRef.current;
    if (!el) return { w: CAPTURE_VIEWPORT.width, h: CAPTURE_VIEWPORT.height };
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }, []);

  const flushInteraction = useCallback(() => {
    interactionRef.current = null;
    bump((n) => n + 1);
  }, []);

  const applyResize = useCallback(
    (handle: string, dx: number, dy: number, r0: { x: number; y: number; w: number; h: number }) => {
      let { x, y, w, h } = r0;
      const east = handle === "ne" || handle === "e" || handle === "se";
      const west = handle === "nw" || handle === "w" || handle === "sw";
      const south = handle === "se" || handle === "s" || handle === "sw";
      const north = handle === "nw" || handle === "n" || handle === "ne";
      if (east) w = r0.w + dx;
      if (west) {
        w = r0.w - dx;
        x = r0.x + dx;
      }
      if (south) h = r0.h + dy;
      if (north) {
        h = r0.h - dy;
        y = r0.y + dy;
      }
      return clampRect(x, y, w, h);
    },
    []
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const it = interactionRef.current;
      if (!it) return;
      const boardEl = boardRef.current;
      if (!boardEl) return;
      const br = boardEl.getBoundingClientRect();
      const { w: bw, h: bh } = boardSize();
      const dx = (e.clientX - it.startClientX) / bw;
      const dy = (e.clientY - it.startClientY) / bh;
      const { rect0, mode, regionId, handle, rotation0, pointerAngle0 } = it;

      if (mode === "move") {
        const next = clampRect(rect0.x + dx, rect0.y + dy, rect0.w, rect0.h);
        onRegionLayoutChange(regionId, { x: next.x, y: next.y, w: next.w, h: next.h });
      } else if (mode === "resize" && handle) {
        const next = applyResize(handle, dx, dy, rect0);
        onRegionLayoutChange(regionId, { x: next.x, y: next.y, w: next.w, h: next.h });
      } else if (mode === "rotate" && pointerAngle0 !== undefined) {
        const cx = br.left + (rect0.x + rect0.w / 2) * br.width;
        const cy = br.top + (rect0.y + rect0.h / 2) * br.height;
        const a1 = Math.atan2(e.clientY - cy, e.clientX - cx);
        const deg = rotation0 + ((a1 - pointerAngle0) * 180) / Math.PI;
        onRegionLayoutChange(regionId, { rotation: Math.round(deg) });
      }
    };

    const onUp = () => flushInteraction();

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [applyResize, boardSize, flushInteraction, onRegionLayoutChange]);

  const startInteraction = (e: React.PointerEvent, it: Interaction) => {
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    interactionRef.current = it;
  };

  const frameStyle = useMemo(
    () =>
      ({
        aspectRatio: `${CAPTURE_VIEWPORT.width} / ${CAPTURE_VIEWPORT.height}`,
        width: `min(100%, calc(min(65vh, 620px) * ${CAPTURE_VIEWPORT.width / CAPTURE_VIEWPORT.height}))`,
      }) as const,
    []
  );

  if (!dataUrl) {
    return (
      <div className="rounded-2xl border border-line/80 bg-panel/30 p-4">
        <p className="text-sm text-muted">No screenshot — ingest a URL to use the artboard.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line/80 bg-panel/30 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-fg">Artboard</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Drag layers to move, corner/edge handles to resize, top handle to rotate. Dark UI fills become frosted glass
            so the capture stays visible.
          </p>
        </div>
        {pageUrl && (
          <a
            href={pageUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-xs font-medium text-accent hover:underline"
          >
            Open live page ↗
          </a>
        )}
      </div>

      <div className="mx-auto w-full max-w-5xl">
        <div
          ref={boardRef}
          className="relative mx-auto overflow-hidden rounded-xl border border-line/60 bg-zinc-800/30 shadow-inner"
          style={frameStyle}
        >
          <img
            src={dataUrl}
            alt={hostname ? `Viewport capture of ${hostname}` : "Viewport capture"}
            className="pointer-events-none absolute inset-0 z-0 h-full w-full object-fill object-top"
            draggable={false}
          />
          <button
            type="button"
            aria-label="Deselect layer"
            className="absolute inset-0 z-[5] cursor-default border-0 bg-transparent p-0"
            style={{ backgroundColor: "transparent" }}
            onClick={() => onSelectRegion(null)}
          />
          {sorted.map(({ region: r }) => {
            const layout = regionLayout[r.id];
            if (layout?.hidden) return null;
            const rect = effectiveRect(r, layout);
            const ov = regionOverrides[r.id] || {};
            const merged = { ...r.styleSummary, ...ov };
            const isSel = r.id === selectedId;
            const z = regionLayout[r.id]?.zIndex ?? indexById.get(r.id) ?? 0;
            const rotation = regionLayout[r.id]?.rotation ?? 0;
            const displayText = regionContent[r.id] ?? r.label;
            const showText = TEXT_KINDS.has(r.kind);

            return (
              <div
                key={r.id}
                className="absolute box-border"
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                  zIndex: 10 + z,
                  transform: rotation ? `rotate(${rotation}deg)` : undefined,
                  transformOrigin: "center center",
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  className={`relative flex h-full w-full flex-col overflow-hidden border-2 transition-shadow ${
                    isSel
                      ? "border-[var(--app-accent,#8b5cf6)] shadow-[0_0_0_1px_rgba(139,92,246,0.5)]"
                      : "border-transparent hover:border-violet-500/40"
                  }`}
                  style={{
                    ...layerBackground(merged, r.thumbDataUrl),
                    borderRadius: merged.borderRadius || "6px",
                    cursor: isSel ? "move" : "grab",
                  }}
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).dataset.handle) return;
                    if ((e.target as HTMLElement).closest("[data-text-edit]")) return;
                    e.stopPropagation();
                    onSelectRegion(r.id);
                    startInteraction(e, {
                      mode: "move",
                      regionId: r.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      rect0: { ...rect },
                      rotation0: rotation,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectRegion(r.id);
                    }
                  }}
                >
                  {showText && (
                    <div
                      data-text-edit
                      className="min-h-0 flex-1 overflow-auto p-1.5"
                      style={{
                        color: merged.color || "#0f172a",
                        fontSize: merged.fontSize || "14px",
                        fontWeight: merged.fontWeight || "400",
                        lineHeight: 1.3,
                      }}
                    >
                      <textarea
                        value={displayText}
                        onChange={(e) => onRegionContentChange(r.id, e.target.value)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="h-full min-h-[2rem] w-full resize-none rounded-md border border-black/5 bg-white/90 px-1.5 py-1 text-zinc-900 shadow-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-violet-400/40 focus:bg-white focus:ring-1 focus:ring-violet-500/25"
                        rows={2}
                        aria-label={`Edit ${r.kind} text`}
                      />
                    </div>
                  )}

                  {isSel && (
                    <>
                      <button
                        type="button"
                        data-handle="rotate"
                        aria-label="Rotate"
                        className="absolute -top-3 left-1/2 z-20 h-5 w-5 -translate-x-1/2 cursor-grab rounded-full border-2 border-accent bg-panel shadow-md"
                        onPointerDown={(e) => {
                          onSelectRegion(r.id);
                          const boardEl = boardRef.current;
                          const br = boardEl?.getBoundingClientRect();
                          let pointerAngle0 = 0;
                          if (br) {
                            const cx = br.left + (rect.x + rect.w / 2) * br.width;
                            const cy = br.top + (rect.y + rect.h / 2) * br.height;
                            pointerAngle0 = Math.atan2(e.clientY - cy, e.clientX - cx);
                          }
                          startInteraction(e, {
                            mode: "rotate",
                            regionId: r.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            rect0: { ...rect },
                            rotation0: rotation,
                            pointerAngle0,
                          });
                        }}
                      />
                      {HANDLES.map((h) => (
                        <span
                          key={h}
                          data-handle={h}
                          role="presentation"
                          className="absolute z-20 h-2.5 w-2.5 rounded-sm border border-accent bg-panel shadow"
                          style={handlePosition(h)}
                          onPointerDown={(e) => {
                            onSelectRegion(r.id);
                            startInteraction(e, {
                              mode: "resize",
                              regionId: r.id,
                              handle: h,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              rect0: { ...rect },
                              rotation0: rotation,
                            });
                          }}
                        />
                      ))}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {regions.length > 0 && (
        <p className="mt-2 text-[11px] text-muted">
          {regions.length} layer{regions.length === 1 ? "" : "s"} · normalized to {CAPTURE_VIEWPORT.width}×
          {CAPTURE_VIEWPORT.height} ingest viewport
        </p>
      )}
    </div>
  );
}

function handlePosition(h: (typeof HANDLES)[number]): CSSProperties {
  const s = { margin: "-5px" } as const;
  switch (h) {
    case "nw":
      return { ...s, left: 0, top: 0, cursor: "nwse-resize" };
    case "n":
      return { ...s, left: "50%", top: 0, transform: "translateX(-50%)", cursor: "ns-resize" };
    case "ne":
      return { ...s, right: 0, top: 0, cursor: "nesw-resize" };
    case "e":
      return { ...s, right: 0, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" };
    case "se":
      return { ...s, right: 0, bottom: 0, cursor: "nwse-resize" };
    case "s":
      return { ...s, left: "50%", bottom: 0, transform: "translateX(-50%)", cursor: "ns-resize" };
    case "sw":
      return { ...s, left: 0, bottom: 0, cursor: "nesw-resize" };
    case "w":
      return { ...s, left: 0, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" };
    default:
      return {};
  }
}
