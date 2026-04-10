import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { scrapeUrl } from "../services/scraper.js";
import {
  deepMerge,
  mergeRegionContent,
  mergeRegionLayout,
  mergeRegionOverrides,
  mergeWithLocked,
  type ColorTokens,
  type RegionContentMap,
  type RegionLayoutMap,
  type RegionOverridesMap,
  type ShapeTokens,
  type SpacingTokens,
  type TypographyTokens,
} from "../services/tokens.js";
import { exportCssVariables, exportJson, exportTailwindTheme } from "../services/exportTokens.js";

const router = Router();

function normalizeUrl(input: string): string {
  const u = new URL(input);
  u.hash = "";
  u.pathname = u.pathname || "/";
  return u.href;
}

const layoutEntrySchema = z
  .object({
    x: z.number().optional(),
    y: z.number().optional(),
    w: z.number().optional(),
    h: z.number().optional(),
    zIndex: z.number().optional(),
    rotation: z.number().optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

const tokensSchema = z.object({
  colors: z.record(z.unknown()).optional(),
  typography: z.record(z.unknown()).optional(),
  spacing: z.record(z.unknown()).optional(),
  shape: z.record(z.unknown()).optional(),
  regionOverrides: z.record(z.record(z.string())).optional(),
  /** regionId -> partial layout; merged per region */
  regionLayout: z.record(layoutEntrySchema).optional(),
  /** regionId -> display text override */
  regionContent: z.record(z.string()).optional(),
});

router.post("/scrape", async (req, res) => {
  const parsed = z.object({ url: z.string().url() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid url required" });
    return;
  }

  let normalized: string;
  try {
    normalized = normalizeUrl(parsed.data.url);
  } catch {
    res.status(400).json({ error: "Invalid URL" });
    return;
  }

  const scraped = await scrapeUrl(normalized);

  const existing = await prisma.scrapedSite.findUnique({
    where: { normalizedUrl: normalized },
    include: { designTokens: { include: { lockedTokens: true } } },
  });

  const colors = scraped.colors as unknown as Record<string, unknown>;
  const typography = scraped.typography as unknown as Record<string, unknown>;
  const spacing = scraped.spacing as unknown as Record<string, unknown>;
  const shape = scraped.shape as unknown as Record<string, unknown>;

  let mergedColors = colors as ColorTokens;
  let mergedTypo = typography as TypographyTokens;
  let mergedSpace = spacing as SpacingTokens;
  let mergedShape = shape as ShapeTokens;

  if (existing?.designTokens) {
    const prev = existing.designTokens;
    const locked = prev.lockedTokens;
    mergedColors = mergeWithLocked(
      colors as ColorTokens,
      prev.colors as ColorTokens,
      locked,
      "colors"
    );
    mergedTypo = mergeWithLocked(
      typography as TypographyTokens,
      prev.typography as TypographyTokens,
      locked,
      "typography"
    );
    mergedSpace = mergeWithLocked(
      spacing as SpacingTokens,
      prev.spacing as SpacingTokens,
      locked,
      "spacing"
    );
    mergedShape = mergeWithLocked(shape as ShapeTokens, (prev.shape ?? {}) as ShapeTokens, locked, "shape");
  }

  const row = await prisma.scrapedSite.upsert({
    where: { normalizedUrl: normalized },
    create: {
      url: parsed.data.url,
      normalizedUrl: normalized,
      rawHtmlSnapshot: scraped.rawHtml ?? null,
      extractionStatus: scraped.status,
      errorMessage: scraped.message ?? null,
      previewScreenshot: scraped.previewScreenshot ?? null,
      detectedRegions: scraped.detectedRegions as object[],
    },
    update: {
      url: parsed.data.url,
      rawHtmlSnapshot: scraped.rawHtml ?? null,
      extractionStatus: scraped.status,
      errorMessage: scraped.message ?? null,
      detectedRegions: scraped.detectedRegions as object[],
      ...(scraped.previewScreenshot != null ? { previewScreenshot: scraped.previewScreenshot } : {}),
    },
  });

  await prisma.designTokenSet.upsert({
    where: { scrapedSiteId: row.id },
    create: {
      scrapedSiteId: row.id,
      colors: mergedColors as object,
      typography: mergedTypo as object,
      spacing: mergedSpace as object,
      shape: mergedShape as object,
      regionOverrides: {},
      regionLayout: {},
      regionContent: {},
    },
    update: {
      colors: mergedColors as object,
      typography: mergedTypo as object,
      spacing: mergedSpace as object,
      shape: mergedShape as object,
    },
  });

  const site = await prisma.scrapedSite.findUniqueOrThrow({
    where: { id: row.id },
    include: { designTokens: { include: { lockedTokens: true } } },
  });

  if (site.designTokens) {
    await prisma.tokenVersion.create({
      data: {
        designTokenSetId: site.designTokens.id,
        snapshotBefore: existing?.designTokens
          ? {
              colors: existing.designTokens.colors,
              typography: existing.designTokens.typography,
              spacing: existing.designTokens.spacing,
              shape: existing.designTokens.shape,
              regionOverrides: existing.designTokens.regionOverrides,
              regionLayout: existing.designTokens.regionLayout,
              regionContent: existing.designTokens.regionContent,
            }
          : undefined,
        snapshotAfter: {
          colors: mergedColors,
          typography: mergedTypo,
          spacing: mergedSpace,
          shape: mergedShape,
          regionOverrides: site.designTokens.regionOverrides,
          regionLayout: site.designTokens.regionLayout,
          regionContent: site.designTokens.regionContent,
        },
        changeSummary: "scrape",
      },
    });
  }

  res.json({
    siteId: site.id,
    sourceUrl: site.url,
    previewScreenshot: site.previewScreenshot,
    detectedRegions: site.detectedRegions,
    status: site.extractionStatus,
    message: site.errorMessage,
    tokens: site.designTokens
      ? {
          colors: site.designTokens.colors,
          typography: site.designTokens.typography,
          spacing: site.designTokens.spacing,
          shape: site.designTokens.shape,
          regionOverrides: site.designTokens.regionOverrides,
          regionLayout: site.designTokens.regionLayout,
          regionContent: site.designTokens.regionContent,
          locked: site.designTokens.lockedTokens.map((l) => ({
            category: l.category,
            path: l.path,
          })),
        }
      : null,
  });
});

router.get("/:id", async (req, res) => {
  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: { include: { lockedTokens: true } } },
  });
  if (!site) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({
    id: site.id,
    url: site.url,
    normalizedUrl: site.normalizedUrl,
    extractionStatus: site.extractionStatus,
    errorMessage: site.errorMessage,
    previewScreenshot: site.previewScreenshot,
    detectedRegions: site.detectedRegions,
    tokens: site.designTokens
      ? {
          colors: site.designTokens.colors,
          typography: site.designTokens.typography,
          spacing: site.designTokens.spacing,
          shape: site.designTokens.shape,
          regionOverrides: site.designTokens.regionOverrides,
          regionLayout: site.designTokens.regionLayout,
          regionContent: site.designTokens.regionContent,
          locked: site.designTokens.lockedTokens.map((l) => ({
            id: l.id,
            category: l.category,
            path: l.path,
          })),
        }
      : null,
  });
});

router.patch("/:id/tokens", async (req, res) => {
  const parsed = tokensSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }

  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: true },
  });
  if (!site?.designTokens) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const dt = site.designTokens;
  const before = {
    colors: dt.colors,
    typography: dt.typography,
    spacing: dt.spacing,
    shape: dt.shape,
    regionOverrides: dt.regionOverrides,
    regionLayout: dt.regionLayout,
    regionContent: dt.regionContent,
  };

  const nextColors = parsed.data.colors
    ? deepMerge(dt.colors as Record<string, unknown>, parsed.data.colors as Record<string, unknown>)
    : dt.colors;
  const nextTypo = parsed.data.typography
    ? deepMerge(dt.typography as Record<string, unknown>, parsed.data.typography as Record<string, unknown>)
    : dt.typography;
  const nextSpace = parsed.data.spacing
    ? deepMerge(dt.spacing as Record<string, unknown>, parsed.data.spacing as Record<string, unknown>)
    : dt.spacing;
  const nextShape = parsed.data.shape
    ? deepMerge(
        (dt.shape || {}) as Record<string, unknown>,
        parsed.data.shape as Record<string, unknown>
      )
    : dt.shape;

  const prevRo = (dt.regionOverrides || {}) as RegionOverridesMap;
  const nextRegionOverrides = parsed.data.regionOverrides
    ? mergeRegionOverrides(prevRo, parsed.data.regionOverrides)
    : dt.regionOverrides;

  const prevLayout = (dt.regionLayout || {}) as RegionLayoutMap;
  const nextRegionLayout = parsed.data.regionLayout
    ? mergeRegionLayout(prevLayout, parsed.data.regionLayout as RegionLayoutMap)
    : dt.regionLayout;

  const prevContent = (dt.regionContent || {}) as RegionContentMap;
  const nextRegionContent = parsed.data.regionContent
    ? mergeRegionContent(prevContent, parsed.data.regionContent)
    : dt.regionContent;

  const updated = await prisma.designTokenSet.update({
    where: { id: dt.id },
    data: {
      colors: nextColors as object,
      typography: nextTypo as object,
      spacing: nextSpace as object,
      shape: nextShape as object,
      regionOverrides: nextRegionOverrides as object,
      regionLayout: nextRegionLayout as object,
      regionContent: nextRegionContent as object,
    },
    include: { lockedTokens: true },
  });

  await prisma.tokenVersion.create({
    data: {
      designTokenSetId: dt.id,
      snapshotBefore: before,
      snapshotAfter: {
        colors: updated.colors,
        typography: updated.typography,
        spacing: updated.spacing,
        shape: updated.shape,
        regionOverrides: updated.regionOverrides,
        regionLayout: updated.regionLayout,
        regionContent: updated.regionContent,
      },
      changeSummary: "edit",
    },
  });

  res.json({
    tokens: {
      colors: updated.colors,
      typography: updated.typography,
      spacing: updated.spacing,
      shape: updated.shape,
      regionOverrides: updated.regionOverrides,
      regionLayout: updated.regionLayout,
      regionContent: updated.regionContent,
      locked: updated.lockedTokens.map((l) => ({ id: l.id, category: l.category, path: l.path })),
    },
  });
});

const lockBody = z.object({
  category: z.enum(["colors", "typography", "spacing", "shape"]),
  path: z.string().min(1),
  locked: z.boolean(),
});

router.post("/:id/lock", async (req, res) => {
  const parsed = lockBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }

  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: true },
  });
  if (!site?.designTokens) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const dtId = site.designTokens.id;
  const { category, path, locked } = parsed.data;

  if (locked) {
    await prisma.lockedToken.upsert({
      where: {
        designTokenSetId_category_path: { designTokenSetId: dtId, category, path },
      },
      create: { designTokenSetId: dtId, category, path },
      update: {},
    });
  } else {
    await prisma.lockedToken.deleteMany({
      where: { designTokenSetId: dtId, category, path },
    });
  }

  const updated = await prisma.designTokenSet.findUniqueOrThrow({
    where: { id: dtId },
    include: { lockedTokens: true },
  });

  res.json({
    locked: updated.lockedTokens.map((l) => ({ id: l.id, category: l.category, path: l.path })),
  });
});

router.get("/:id/versions", async (req, res) => {
  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: true },
  });
  if (!site?.designTokens) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const versions = await prisma.tokenVersion.findMany({
    where: { designTokenSetId: site.designTokens.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  res.json({
    versions: versions.map((v) => ({
      id: v.id,
      createdAt: v.createdAt,
      changeSummary: v.changeSummary,
      snapshotAfter: v.snapshotAfter,
    })),
  });
});

router.post("/:id/restore", async (req, res) => {
  const parsed = z.object({ versionId: z.string() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "versionId required" });
    return;
  }

  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: true },
  });
  if (!site?.designTokens) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const ver = await prisma.tokenVersion.findFirst({
    where: { id: parsed.data.versionId, designTokenSetId: site.designTokens.id },
  });
  if (!ver) {
    res.status(404).json({ error: "Version not found" });
    return;
  }

  const snap = ver.snapshotAfter as {
    colors: object;
    typography: object;
    spacing: object;
    shape?: object;
    regionOverrides?: object;
    regionLayout?: object;
    regionContent?: object;
  };
  const before = {
    colors: site.designTokens.colors,
    typography: site.designTokens.typography,
    spacing: site.designTokens.spacing,
    shape: site.designTokens.shape,
    regionOverrides: site.designTokens.regionOverrides,
    regionLayout: site.designTokens.regionLayout,
    regionContent: site.designTokens.regionContent,
  };

  const updated = await prisma.designTokenSet.update({
    where: { id: site.designTokens.id },
    data: {
      colors: snap.colors,
      typography: snap.typography,
      spacing: snap.spacing,
      shape: (snap.shape ?? site.designTokens.shape) as object,
      regionOverrides: (snap.regionOverrides !== undefined
        ? snap.regionOverrides
        : site.designTokens.regionOverrides) as object,
      regionLayout: (snap.regionLayout !== undefined ? snap.regionLayout : site.designTokens.regionLayout) as object,
      regionContent: (snap.regionContent !== undefined
        ? snap.regionContent
        : site.designTokens.regionContent) as object,
    },
    include: { lockedTokens: true },
  });

  await prisma.tokenVersion.create({
    data: {
      designTokenSetId: site.designTokens.id,
      snapshotBefore: before,
      snapshotAfter: {
        colors: updated.colors,
        typography: updated.typography,
        spacing: updated.spacing,
        shape: updated.shape,
        regionOverrides: updated.regionOverrides,
        regionLayout: updated.regionLayout,
        regionContent: updated.regionContent,
      },
      changeSummary: "restore",
    },
  });

  res.json({
    tokens: {
      colors: updated.colors,
      typography: updated.typography,
      spacing: updated.spacing,
      shape: updated.shape,
      regionOverrides: updated.regionOverrides,
      regionLayout: updated.regionLayout,
      regionContent: updated.regionContent,
      locked: updated.lockedTokens.map((l) => ({ id: l.id, category: l.category, path: l.path })),
    },
  });
});

router.get("/:id/export", async (req, res) => {
  const format = z.enum(["css", "json", "tailwind"]).safeParse(req.query.format);
  if (!format.success) {
    res.status(400).json({ error: "format=css|json|tailwind" });
    return;
  }

  const site = await prisma.scrapedSite.findUnique({
    where: { id: req.params.id },
    include: { designTokens: true },
  });
  if (!site?.designTokens) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const bundle = {
    colors: site.designTokens.colors as ColorTokens,
    typography: site.designTokens.typography as TypographyTokens,
    spacing: site.designTokens.spacing as SpacingTokens,
    shape: (site.designTokens.shape || {}) as ShapeTokens,
  };

  if (format.data === "css") {
    res.type("text/css").send(exportCssVariables(bundle));
    return;
  }
  if (format.data === "json") {
    res.type("application/json").send(exportJson(bundle));
    return;
  }
  res.type("text/plain").send(exportTailwindTheme(bundle));
});

export default router;
