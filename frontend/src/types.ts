export type LockedRef = { id?: string; category: string; path: string };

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

export type ShapeTokens = {
  radiusSm: string;
  radiusMd: string;
  radiusLg: string;
  buttonRadius: string;
  inputRadius: string;
  cardShadow: string;
  sectionGapScale: number;
  headingLetterSpacing: string;
  buttonTextTransform: string;
  previewBorderWidth: string;
};

export type DetectedRegion = {
  id: string;
  kind: string;
  selector: string;
  rect: { x: number; y: number; w: number; h: number };
  label: string;
  styleSummary: Record<string, string>;
  /** Optional JPEG data URL from ingest element screenshot */
  thumbDataUrl?: string | null;
};

/** regionId -> { cssProperty -> value } */
export type RegionOverridesMap = Record<string, Record<string, string>>;

/** Normalized 0–1 frame + optional stacking / transform for artboard layers */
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

/** regionId -> user-edited copy for text-like layers */
export type RegionContentMap = Record<string, string>;

export type TokenBundle = {
  colors: ColorTokens;
  typography: TypographyTokens;
  spacing: SpacingTokens;
  shape: ShapeTokens;
  regionOverrides: RegionOverridesMap;
  regionLayout: RegionLayoutMap;
  regionContent: RegionContentMap;
  locked: LockedRef[];
};
