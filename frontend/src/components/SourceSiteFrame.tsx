import type { DetectedRegion, RegionOverridesMap } from "../types";
import { CAPTURE_VIEWPORT } from "../constants/capture";

type Props = {
  dataUrl: string | null;
  hostname: string | null;
  pageUrl?: string;
  regions: DetectedRegion[];
  regionOverrides: RegionOverridesMap;
  selectedId: string | null;
  onSelectRegion: (id: string | null) => void;
};

export function SourceSiteFrame({
  dataUrl,
  hostname,
  pageUrl,
  regions,
  regionOverrides,
  selectedId,
  onSelectRegion,
}: Props) {
  return (
    <div className="rounded-2xl border border-line/80 bg-panel/30 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-fg">Homepage capture</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Regions use the same 1280×800 viewport as ingest — overlays stay aligned when the frame keeps that aspect
            ratio.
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

      {dataUrl ? (
        <div className="mx-auto w-full max-w-5xl">
          {/*
            Region rects are 0–1 relative to viewport (width×height). The screenshot is that viewport.
            A box with this aspect ratio + object-fill (or cover when ratios match) maps 1:1 — unlike
            max-h + object-cover on a loose box, which crops and breaks % positioning.
          */}
          <div
            className="relative mx-auto overflow-hidden rounded-xl border border-line/60 bg-canvas"
            style={{
              aspectRatio: `${CAPTURE_VIEWPORT.width} / ${CAPTURE_VIEWPORT.height}`,
              /* Fit in layout: cap height, then width = height × aspect (never crop vs. region math). */
              width: `min(100%, calc(min(65vh, 620px) * ${CAPTURE_VIEWPORT.width / CAPTURE_VIEWPORT.height}))`,
            }}
          >
            <button
              type="button"
              aria-label="Clear region selection"
              className="absolute inset-0 z-0 cursor-default bg-transparent"
              onClick={() => onSelectRegion(null)}
            />
            <img
              src={dataUrl}
              alt={hostname ? `Viewport capture of ${hostname}` : "Viewport capture of source page"}
              className="pointer-events-none absolute inset-0 z-0 h-full w-full object-fill object-top"
              draggable={false}
            />
            {regions.map((r) => {
              const isSel = r.id === selectedId;
              const ov = regionOverrides[r.id] || {};
              return (
                <button
                  key={r.id}
                  type="button"
                  title={r.label || r.kind}
                  className="absolute z-10 box-border transition-[box-shadow,opacity] hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  style={{
                    left: `${r.rect.x * 100}%`,
                    top: `${r.rect.y * 100}%`,
                    width: `${r.rect.w * 100}%`,
                    height: `${r.rect.h * 100}%`,
                    backgroundColor: ov.backgroundColor
                      ? `${ov.backgroundColor}55`
                      : isSel
                        ? "rgba(139, 92, 246, 0.22)"
                        : "rgba(139, 92, 246, 0.08)",
                    border: isSel ? "2px solid var(--app-accent, #8b5cf6)" : "1px solid rgba(139, 92, 246, 0.45)",
                    borderRadius: ov.borderRadius || "4px",
                    opacity: isSel ? 1 : 0.85,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRegion(r.id);
                  }}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line/80 bg-canvas/40 px-4 py-10 text-center">
          <p className="text-sm text-muted">
            No screenshot (navigation failed or capture blocked). After a successful ingest, the homepage appears here
            with aligned overlays.
          </p>
        </div>
      )}

      {regions.length > 0 && (
        <p className="mt-2 text-[11px] text-muted">
          {regions.length} region{regions.length === 1 ? "" : "s"} · rects are normalized to the ingest viewport
          (1280×800).
        </p>
      )}
    </div>
  );
}
