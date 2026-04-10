export type ColorTokens = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  palette: string[];
};

export type TypographyTokens = {
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  baseSize: string;
  scale: {
    h1: string;
    h2: string;
    h3: string;
    body: string;
    small: string;
    caption: string;
  };
  weights: {
    regular: number;
    medium: number;
    semibold: number;
    bold: number;
  };
  lineHeights: {
    tight: number;
    normal: number;
    relaxed: number;
  };
};

export type SpacingTokens = {
  unit: number;
  scale: number[];
};

/** Layout / surface language inferred from the page (radii, shadows, density). */
export type ShapeTokens = {
  radiusSm: string;
  radiusMd: string;
  radiusLg: string;
  buttonRadius: string;
  inputRadius: string;
  cardShadow: string;
  /** Multiplier for vertical rhythm between preview sections (0.7–1.35). */
  sectionGapScale: number;
  headingLetterSpacing: string;
  buttonTextTransform: string;
  previewBorderWidth: string;
};

export const defaultColorTokens = (): ColorTokens => ({
  primary: "#6366f1",
  secondary: "#8b5cf6",
  accent: "#22d3ee",
  background: "#0c0c0f",
  surface: "#14141a",
  text: "#f4f4f5",
  muted: "#a1a1aa",
  border: "#27272a",
  palette: ["#6366f1", "#8b5cf6", "#22d3ee", "#0f172a", "#f8fafc"],
});

export const defaultTypographyTokens = (): TypographyTokens => ({
  headingFont: "Inter, system-ui, sans-serif",
  bodyFont: "Inter, system-ui, sans-serif",
  monoFont: "ui-monospace, SFMono-Regular, Menlo, monospace",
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
});

export const defaultSpacingTokens = (): SpacingTokens => ({
  unit: 4,
  scale: [0, 1, 2, 3, 4, 6, 8, 12, 16],
});

export const defaultShapeTokens = (): ShapeTokens => ({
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
});

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export type RawShapeMetrics = {
  radii: number[];
  buttonRadii: number[];
  inputRadii: number[];
  shadows: string[];
  avgPadding: number | null;
  uppercaseButtonRatio: number;
  h1LetterSpacing: string | null;
};

export function inferShapeFromMetrics(m: RawShapeMetrics): ShapeTokens {
  const base = defaultShapeTokens();
  const btnR = median(m.buttonRadii);
  const cardR = median(m.radii);
  const inpR = median(m.inputRadii);
  const pickR = btnR ?? cardR ?? inpR ?? 12;
  const sm = clamp(Math.round(pickR * 0.45), 2, 12);
  const md = clamp(Math.round(pickR), 4, 24);
  const lg = clamp(Math.round(pickR * 1.65), 8, 40);

  let cardShadow = base.cardShadow;
  if (m.shadows.length) {
    const scored = m.shadows
      .filter((s) => s && s !== "none" && s.length < 220)
      .sort((a, b) => a.length - b.length);
    if (scored[0]) cardShadow = scored[0];
  }

  let gapScale = base.sectionGapScale;
  if (m.avgPadding != null && m.avgPadding > 0) {
    gapScale = clamp(m.avgPadding / 16, 0.72, 1.35);
  }

  const buttonTextTransform = m.uppercaseButtonRatio >= 0.38 ? "uppercase" : "none";
  const headingLetterSpacing =
    m.h1LetterSpacing && m.h1LetterSpacing !== "normal" ? m.h1LetterSpacing : base.headingLetterSpacing;

  return {
    radiusSm: `${sm}px`,
    radiusMd: `${md}px`,
    radiusLg: `${lg}px`,
    buttonRadius: `${clamp(Math.round(btnR ?? pickR), 2, 48)}px`,
    inputRadius: `${clamp(Math.round(inpR ?? pickR * 0.85), 2, 24)}px`,
    cardShadow,
    sectionGapScale: gapScale,
    headingLetterSpacing,
    buttonTextTransform,
    previewBorderWidth: base.previewBorderWidth,
  };
}

function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

function setByPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split(".");
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    const next = cur[p];
    if (next === undefined || typeof next !== "object" || next === null) {
      cur[p] = {};
    }
    cur = cur[p] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
}

/**
 * Apply locked token paths from scraped base: keep values from `previous` where locked.
 */
export function mergeWithLocked<T extends Record<string, unknown>>(
  scraped: T,
  previous: T | null,
  lockedPaths: { category: string; path: string }[],
  category: "colors" | "typography" | "spacing" | "shape"
): T {
  const relevant = lockedPaths.filter((l) => l.category === category);
  if (!relevant.length || !previous) return scraped;

  const out = structuredClone(scraped) as T;
  for (const { path } of relevant) {
    const oldVal = getByPath(previous, path);
    if (oldVal !== undefined) {
      setByPath(out as Record<string, unknown>, path, oldVal);
    }
  }
  return out;
}

/** regionId -> { cssProperty -> value } */
export type RegionOverridesMap = Record<string, Record<string, string>>;

export function mergeRegionOverrides(
  base: RegionOverridesMap,
  patch: RegionOverridesMap
): RegionOverridesMap {
  const out: RegionOverridesMap = { ...base };
  for (const [regionId, props] of Object.entries(patch)) {
    out[regionId] = { ...(base[regionId] || {}), ...props };
  }
  return out;
}

/** Normalized rect + optional z-order, rotation, visibility for Canva-style artboard. */
export type RegionLayoutEntry = {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  zIndex?: number;
  rotation?: number;
  hidden?: boolean;
};

export type RegionLayoutMap = Record<string, RegionLayoutEntry>;

export function mergeRegionLayout(base: RegionLayoutMap, patch: RegionLayoutMap): RegionLayoutMap {
  const out: RegionLayoutMap = { ...base };
  for (const [regionId, entry] of Object.entries(patch)) {
    out[regionId] = { ...(base[regionId] || {}), ...entry };
  }
  return out;
}

export type RegionContentMap = Record<string, string>;

export function mergeRegionContent(base: RegionContentMap, patch: RegionContentMap): RegionContentMap {
  return { ...base, ...patch };
}

export function deepMerge<T extends Record<string, unknown>>(base: T, patch: Partial<T>): T {
  const out = { ...base };
  for (const key of Object.keys(patch) as (keyof T)[]) {
    const pv = patch[key];
    const bv = base[key];
    if (pv !== undefined && Array.isArray(pv)) {
      out[key] = pv as T[keyof T];
    } else if (
      pv !== undefined &&
      pv !== null &&
      typeof pv === "object" &&
      !Array.isArray(pv) &&
      typeof bv === "object" &&
      bv !== null &&
      !Array.isArray(bv)
    ) {
      out[key] = deepMerge(bv as Record<string, unknown>, pv as Record<string, unknown>) as T[keyof T];
    } else if (pv !== undefined) {
      out[key] = pv as T[keyof T];
    }
  }
  return out;
}

export function inferSpacingFromDom(samples: number[]): SpacingTokens {
  const base = defaultSpacingTokens();
  if (!samples.length) return base;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let g = samples[0];
  for (const s of samples) g = gcd(g, s);
  const unit = Math.max(2, Math.min(8, g || 4));
  const rounded = [...new Set(samples.map((n) => Math.round(n / unit)).filter((n) => n <= 24))].sort(
    (a, b) => a - b
  );
  const scale = rounded.length ? rounded : base.scale;
  return { unit, scale };
}
