export function ParsingSkeleton() {
  return (
    <div className="rounded-2xl border border-line/80 bg-panel/40 p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="relative h-10 w-10">
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-accent/40 to-violet-500/20 blur-md" />
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line/80 bg-panel">
            <span className="animate-pulse text-[10px] font-mono text-muted">DOM</span>
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-fg">Parsing page structure…</p>
          <p className="text-xs text-muted">Sampling computed styles, fonts, and rhythm</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-muted">Tree</div>
          <div className="rounded-xl border border-line/60 bg-canvas/30 p-4 font-mono text-xs leading-relaxed text-muted">
            <TreeLine depth={0} label="html" />
            <TreeLine depth={1} label="body" active />
            <TreeLine depth={2} label="header.nav" />
            <TreeLine depth={2} label="main.hero" />
            <TreeLine depth={1} label="section" />
            <TreeLine depth={2} label="article.card" />
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400/80" style={{ animation: "pulse-line 1.2s ease-in-out infinite" }} />
              <span className="text-[10px] text-emerald-400/90">collecting metrics</span>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-3 rounded-md skeleton-shimmer" style={{ width: `${70 + i * 2}%` }} />
          ))}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-square rounded-lg skeleton-shimmer" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TreeLine({ depth, label, active }: { depth: number; label: string; active?: boolean }) {
  const pad = depth * 12;
  return (
    <div
      className="flex items-center py-0.5"
      style={{ paddingLeft: pad }}
    >
      <span className="mr-2 text-line">└</span>
      <span className={active ? "text-fg" : ""}>{label}</span>
    </div>
  );
}
