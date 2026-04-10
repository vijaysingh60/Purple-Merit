import { chromium, type Browser, type Page } from "playwright";
import {
  defaultColorTokens,
  defaultShapeTokens,
  defaultSpacingTokens,
  defaultTypographyTokens,
  inferShapeFromMetrics,
  inferSpacingFromDom,
  type ColorTokens,
  type ShapeTokens,
  type SpacingTokens,
  type TypographyTokens,
} from "./tokens.js";
import { extractPaletteFromBuffer, fetchImageBuffer } from "./imagePalette.js";
import { extractPageStyleAndShape } from "./page-extract.browser.js";
import { collectDomRegions } from "./regions.browser.js";
import type { DomDetectedRegion } from "./regions.browser.js";

export type ScrapeResult = {
  ok: boolean;
  status: "ok" | "partial" | "failed";
  message?: string;
  rawHtml?: string;
  /** data:image/jpeg;base64,... when capture succeeded */
  previewScreenshot?: string | null;
  colors: ColorTokens;
  typography: TypographyTokens;
  spacing: SpacingTokens;
  shape: ShapeTokens;
  detectedRegions: DomDetectedRegion[];
};

const MAX_PREVIEW_DATA_URL_CHARS = 1_400_000;
const MAX_REGION_THUMB_JPEG_CHARS = 42_000;
const MAX_REGIONS_WITH_THUMB = 36;

async function attachRegionThumbnails(page: Page, regions: DomDetectedRegion[]): Promise<DomDetectedRegion[]> {
  const out: DomDetectedRegion[] = [];
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    if (i >= MAX_REGIONS_WITH_THUMB) {
      out.push(r);
      continue;
    }
    try {
      const safe = r.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const loc = page.locator(`[data-stylesync-id="${safe}"]`).first();
      const visible = await loc.isVisible().catch(() => false);
      if (!visible) {
        out.push(r);
        continue;
      }
      const buf = await loc.screenshot({ type: "jpeg", quality: 52 });
      const dataUrl = `data:image/jpeg;base64,${buf.toString("base64")}`;
      if (dataUrl.length <= MAX_REGION_THUMB_JPEG_CHARS) {
        out.push({ ...r, thumbDataUrl: dataUrl });
      } else {
        out.push(r);
      }
    } catch {
      out.push(r);
    }
  }
  return out;
}

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium
      .launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      })
      .catch((err) => {
        browserPromise = null;
        throw err;
      });
  }
  return browserPromise;
}

function hexFromRgb(rgb: string | null): string | null {
  if (!rgb || rgb === "rgba(0, 0, 0, 0)") return null;
  const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return null;
  const r = +m[1],
    g = +m[2],
    b = +m[3];
  return (
    "#" +
    [r, g, b]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

function bgLuminanceHex(hex: string): number {
  const m = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return 0.5;
  const r = parseInt(m[1], 16),
    g = parseInt(m[2], 16),
    b = parseInt(m[3], 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function isLightBackground(hex: string): boolean {
  return bgLuminanceHex(hex) > 0.55;
}

/** Raised panels / inputs: stay in the same light/dark family as the page (not inverted). */
function surfaceForBackground(bgHex: string): string {
  if (isLightBackground(bgHex)) return "#ffffff";
  return "#14141a";
}

function borderForBackground(bgHex: string): string {
  if (isLightBackground(bgHex)) return "#e4e4e7";
  return "#3f3f46";
}

/** Muted text: softer than body text on the same theme. */
function pickContrasting(bg: string, light: string, dark: string): string {
  const m = bg.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return light;
  const r = parseInt(m[1], 16),
    g = parseInt(m[2], 16),
    b = parseInt(m[3], 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? dark : light;
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  const fallback: ScrapeResult = {
    ok: false,
    status: "failed",
    message: "Could not load page",
    previewScreenshot: null,
    colors: defaultColorTokens(),
    typography: defaultTypographyTokens(),
    spacing: defaultSpacingTokens(),
    shape: defaultShapeTokens(),
    detectedRegions: [],
  };

  let pageUrl = url;
  try {
    pageUrl = new URL(url).href;
  } catch {
    return { ...fallback, message: "Invalid URL" };
  }

  let browser: Browser;
  try {
    browser = await getBrowser();
  } catch (e) {
    const hint =
      e instanceof Error && e.message.includes("Executable doesn't exist")
        ? " Run: cd backend && npx playwright install chromium"
        : "";
    console.warn("[StyleSync] Playwright:", e instanceof Error ? e.message : e, hint);
    return {
      ...fallback,
      status: "partial",
      message:
        "Chromium is not installed for Playwright — using fallback tokens." +
        (hint ? hint : " Install browsers, then retry."),
    };
  }

  /** Keep in sync with `frontend/src/constants/capture.ts` — region rects + screenshot use this space. */
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);

  try {
    const resp = await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
    if (!resp) {
      await context.close();
      return { ...fallback, status: "partial", message: "No response from server" };
    }
    if (resp.status() >= 400) {
      await context.close();
      return {
        ...fallback,
        status: "partial",
        message: `HTTP ${resp.status()} — using heuristic tokens`,
      };
    }

    await new Promise((r) => setTimeout(r, 800));

    const extracted = await page.evaluate(extractPageStyleAndShape);

    let detectedRegions: DomDetectedRegion[] = [];
    try {
      detectedRegions = await page.evaluate(collectDomRegions);
    } catch {
      detectedRegions = [];
    }

    try {
      detectedRegions = await attachRegionThumbnails(page, detectedRegions);
    } catch {
      /* keep regions without thumbs */
    }

    const rawHtml = await page.content().catch(() => undefined);

    const bgHex = hexFromRgb(extracted.bg) || "#ffffff";
    const textHex = hexFromRgb(extracted.color) || "#0f172a";
    const linkHex = hexFromRgb(extracted.linkColor) || textHex;

    const paletteFromImages: string[] = [];
    for (const src of extracted.imgSrcs) {
      const buf = await fetchImageBuffer(src, pageUrl);
      if (!buf) continue;
      try {
        const pal = await extractPaletteFromBuffer(buf, 4);
        paletteFromImages.push(...pal);
      } catch {
        /* ignore */
      }
    }

    const uniquePalette = [...new Set([linkHex, bgHex, textHex, ...paletteFromImages])].slice(0, 8);

    const primaryHex =
      linkHex && linkHex.toLowerCase() !== bgHex.toLowerCase() ? linkHex : uniquePalette[0] || "#6366f1";
    const secondaryHex =
      uniquePalette.find(
        (c) =>
          c.toLowerCase() !== bgHex.toLowerCase() && c.toLowerCase() !== primaryHex.toLowerCase()
      ) || (isLightBackground(bgHex) ? "#171717" : "#a1a1aa");
    const accentHex =
      uniquePalette.find(
        (c) =>
          c.toLowerCase() !== bgHex.toLowerCase() &&
          c.toLowerCase() !== primaryHex.toLowerCase() &&
          c.toLowerCase() !== secondaryHex.toLowerCase()
      ) || "#22d3ee";

    const inputSurfaceHex = hexFromRgb(extracted.inputSurfaceRgb);
    const surfaceHex =
      inputSurfaceHex && inputSurfaceHex.toLowerCase() !== "#000000"
        ? inputSurfaceHex
        : surfaceForBackground(bgHex);
    const surfaceFinal =
      surfaceHex.toLowerCase() === bgHex.toLowerCase() ? surfaceForBackground(bgHex) : surfaceHex;

    const colors: ColorTokens = {
      primary: primaryHex,
      secondary: secondaryHex,
      accent: accentHex,
      background: bgHex,
      surface: surfaceFinal,
      text: textHex,
      muted: pickContrasting(textHex, "#71717a", "#a1a1aa"),
      border: borderForBackground(bgHex),
      palette: uniquePalette.length ? uniquePalette : defaultColorTokens().palette,
    };

    const typo: TypographyTokens = {
      headingFont: extracted.h1Font || extracted.fontFamily,
      bodyFont: extracted.fontFamily,
      monoFont: defaultTypographyTokens().monoFont,
      baseSize: extracted.fontSize,
      scale: {
        h1: extracted.h1Size || "2.25rem",
        h2: extracted.h2Size || "1.5rem",
        h3: "1.25rem",
        body: extracted.pSize || extracted.fontSize,
        small: "0.875rem",
        caption: "0.75rem",
      },
      weights: defaultTypographyTokens().weights,
      lineHeights: defaultTypographyTokens().lineHeights,
    };

    const spacing = inferSpacingFromDom(extracted.spacingSamples);

    const padCandidates = extracted.spacingSamples.filter((n) => n >= 4 && n < 120);
    const padMed =
      padCandidates.length === 0
        ? null
        : padCandidates.sort((a, b) => a - b)[Math.floor(padCandidates.length / 2)];

    const shape = inferShapeFromMetrics({
      radii: extracted.shapeRadii,
      buttonRadii: extracted.shapeButtonRadii,
      inputRadii: extracted.shapeInputRadii,
      shadows: extracted.shapeShadows,
      avgPadding: padMed,
      uppercaseButtonRatio:
        extracted.buttonCount > 0 ? extracted.uppercaseButtons / extracted.buttonCount : 0,
      h1LetterSpacing: extracted.h1LetterSpacing,
    });

    let previewScreenshot: string | null = null;
    try {
      const shot = await page.screenshot({
        type: "jpeg",
        quality: 62,
        fullPage: false,
        animations: "disabled",
        /** Align JPEG pixel dimensions with CSS viewport so UI %-overlays match the bitmap. */
        scale: "css",
      });
      const dataUrl = `data:image/jpeg;base64,${shot.toString("base64")}`;
      if (dataUrl.length <= MAX_PREVIEW_DATA_URL_CHARS) previewScreenshot = dataUrl;
    } catch {
      /* overlays, DRM, or policy can block capture */
    }

    await context.close();

    return {
      ok: true,
      status: "ok",
      rawHtml: rawHtml?.slice(0, 500_000),
      previewScreenshot,
      colors,
      typography: typo,
      spacing,
      shape,
      detectedRegions,
    };
  } catch (err) {
    await context.close().catch(() => {});
    const msg = err instanceof Error ? err.message : String(err);
    const blocked =
      /ERR_BLOCKED|net::ERR_|timeout|Navigation|Target/i.test(msg) ||
      msg.toLowerCase().includes("timeout");

    return {
      ok: false,
      status: "partial",
      message: blocked
        ? "This site may block automated browsers or timed out — showing fallback tokens you can edit."
        : msg,
      previewScreenshot: null,
      colors: defaultColorTokens(),
      typography: defaultTypographyTokens(),
      spacing: defaultSpacingTokens(),
      shape: defaultShapeTokens(),
      detectedRegions: [],
    };
  }
}
