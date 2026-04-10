import { useMemo } from "react";
import type { DetectedRegion } from "../types";

const KIND_ORDER = ["heading", "nav", "button", "link", "input", "card", "other"] as const;

const KIND_LABEL: Record<string, string> = {
  heading: "Headings",
  nav: "Navigation",
  button: "Buttons",
  link: "Links",
  input: "Inputs",
  card: "Cards & blocks",
  other: "Other",
};

type Props = {
  regions: DetectedRegion[];
  selectedId: string | null;
  onSelectRegion: (id: string | null) => void;
};

function sortReadingOrder(a: DetectedRegion, b: DetectedRegion) {
  const dy = a.rect.y - b.rect.y;
  if (Math.abs(dy) > 0.02) return dy;
  return a.rect.x - b.rect.x;
}

function groupRegions(regions: DetectedRegion[]): { kind: string; items: DetectedRegion[] }[] {
  const byKind = new Map<string, DetectedRegion[]>();
  for (const r of regions) {
    const list = byKind.get(r.kind) || [];
    list.push(r);
    byKind.set(r.kind, list);
  }
  for (const list of byKind.values()) {
    list.sort(sortReadingOrder);
  }
  const seen = new Set<string>();
  const out: { kind: string; items: DetectedRegion[] }[] = [];
  for (const k of KIND_ORDER) {
    const items = byKind.get(k);
    if (items?.length) {
      out.push({ kind: k, items });
      seen.add(k);
    }
  }
  for (const k of byKind.keys()) {
    if (!seen.has(k)) {
      out.push({ kind: k, items: byKind.get(k)! });
    }
  }
  return out;
}

function previewSnippet(r: DetectedRegion): string {
  const t = (r.label || "").trim();
  if (t.length > 48) return `${t.slice(0, 46)}…`;
  return t || r.selector;
}

export function DestructuredComponentsPanel({ regions, selectedId, onSelectRegion }: Props) {
  const groups = useMemo(() => groupRegions(regions), [regions]);

  if (!regions.length) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-line/80 bg-panel/30 p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-fg">Destructured components</h3>
        <p className="mt-0.5 text-xs text-muted">
          {regions.length} piece{regions.length === 1 ? "" : "s"} inferred from the DOM — same session as the
          screenshot, top-to-bottom.
        </p>
      </div>
      <div className="max-h-[min(420px,50vh)] space-y-4 overflow-y-auto pr-1">
        {groups.map(({ kind, items }) => (
          <div key={kind}>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
              {KIND_LABEL[kind] || kind}
            </p>
            <ul className="space-y-1">
              {items.map((r) => {
                const sel = r.id === selectedId;
                const dot = r.styleSummary?.color || "transparent";
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => onSelectRegion(r.id)}
                      className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        sel
                          ? "border-accent/50 bg-[color-mix(in_srgb,var(--app-accent)_14%,transparent)]"
                          : "border-line/60 bg-canvas/20 hover:border-line hover:bg-canvas/40"
                      }`}
                    >
                      <span
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-line/50"
                        style={{ backgroundColor: dot }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-fg">{previewSnippet(r)}</span>
                        <span className="mt-0.5 block font-mono text-[10px] text-muted">{r.selector}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
