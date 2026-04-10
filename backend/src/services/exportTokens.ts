import {
  defaultShapeTokens,
  type ColorTokens,
  type ShapeTokens,
  type SpacingTokens,
  type TypographyTokens,
} from "./tokens.js";

type Bundle = {
  colors: ColorTokens;
  typography: TypographyTokens;
  spacing: SpacingTokens;
  shape?: ShapeTokens;
};

function resolveShape(s: Partial<ShapeTokens> | null | undefined): ShapeTokens {
  return { ...defaultShapeTokens(), ...(s || {}) };
}

function contrastingOn(hex: string): string {
  const m = hex.trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "#f8fafc";
  const r = parseInt(m[1], 16),
    g = parseInt(m[2], 16),
    b = parseInt(m[3], 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? "#0f172a" : "#f8fafc";
}

export function exportCssVariables(b: Bundle): string {
  const { colors, typography, spacing } = b;
  const shape = resolveShape(b.shape);
  const lines: string[] = [":root {"];
  lines.push(`  --color-primary: ${colors.primary};`);
  lines.push(`  --color-secondary: ${colors.secondary};`);
  lines.push(`  --color-on-primary: ${contrastingOn(colors.primary)};`);
  lines.push(`  --color-on-secondary: ${contrastingOn(colors.secondary)};`);
  lines.push(`  --color-accent: ${colors.accent};`);
  lines.push(`  --color-background: ${colors.background};`);
  lines.push(`  --color-surface: ${colors.surface};`);
  lines.push(`  --color-text: ${colors.text};`);
  lines.push(`  --color-muted: ${colors.muted};`);
  lines.push(`  --color-border: ${colors.border};`);
  lines.push(`  --font-heading: ${typography.headingFont};`);
  lines.push(`  --font-body: ${typography.bodyFont};`);
  lines.push(`  --font-mono: ${typography.monoFont};`);
  lines.push(`  --text-base: ${typography.baseSize};`);
  lines.push(`  --text-h1: ${typography.scale.h1};`);
  lines.push(`  --text-h2: ${typography.scale.h2};`);
  lines.push(`  --text-h3: ${typography.scale.h3};`);
  lines.push(`  --text-body: ${typography.scale.body};`);
  lines.push(`  --text-small: ${typography.scale.small};`);
  lines.push(`  --text-caption: ${typography.scale.caption};`);
  lines.push(`  --font-weight-regular: ${typography.weights.regular};`);
  lines.push(`  --font-weight-medium: ${typography.weights.medium};`);
  lines.push(`  --font-weight-semibold: ${typography.weights.semibold};`);
  lines.push(`  --font-weight-bold: ${typography.weights.bold};`);
  lines.push(`  --leading-tight: ${typography.lineHeights.tight};`);
  lines.push(`  --leading-normal: ${typography.lineHeights.normal};`);
  lines.push(`  --leading-relaxed: ${typography.lineHeights.relaxed};`);
  lines.push(`  --spacing-unit: ${spacing.unit}px;`);
  spacing.scale.forEach((step, i) => {
    lines.push(`  --spacing-${i}: calc(var(--spacing-unit) * ${step});`);
  });
  lines.push(`  --radius-sm: ${shape.radiusSm};`);
  lines.push(`  --radius-md: ${shape.radiusMd};`);
  lines.push(`  --radius-lg: ${shape.radiusLg};`);
  lines.push(`  --radius-button: ${shape.buttonRadius};`);
  lines.push(`  --radius-input: ${shape.inputRadius};`);
  lines.push(`  --shadow-card: ${shape.cardShadow};`);
  lines.push(`  --section-gap-scale: ${shape.sectionGapScale};`);
  lines.push(`  --heading-letter-spacing: ${shape.headingLetterSpacing};`);
  lines.push(`  --button-text-transform: ${shape.buttonTextTransform};`);
  lines.push(`  --preview-border-width: ${shape.previewBorderWidth};`);
  lines.push("}");
  return lines.join("\n");
}

export function exportJson(b: Bundle): string {
  const shape = resolveShape(b.shape);
  return JSON.stringify(
    {
      colors: b.colors,
      typography: b.typography,
      spacing: b.spacing,
      shape,
    },
    null,
    2
  );
}

export function exportTailwindTheme(b: Bundle): string {
  const { colors, typography, spacing } = b;
  const shape = resolveShape(b.shape);
  const obj = {
    theme: {
      extend: {
        colors: {
          primary: colors.primary,
          secondary: colors.secondary,
          accent: colors.accent,
          background: colors.background,
          surface: colors.surface,
          foreground: colors.text,
          muted: colors.muted,
          border: colors.border,
        },
        fontFamily: {
          heading: [typography.headingFont],
          body: [typography.bodyFont],
          mono: [typography.monoFont],
        },
        fontSize: {
          h1: typography.scale.h1,
          h2: typography.scale.h2,
          h3: typography.scale.h3,
          body: typography.scale.body,
          small: typography.scale.small,
          caption: typography.scale.caption,
        },
        spacing: Object.fromEntries(
          spacing.scale.map((step, i) => [`ss-${i}`, `${step * spacing.unit}px`])
        ),
        borderRadius: {
          sm: shape.radiusSm,
          md: shape.radiusMd,
          lg: shape.radiusLg,
          button: shape.buttonRadius,
          input: shape.inputRadius,
        },
        boxShadow: {
          card: shape.cardShadow,
        },
      },
    },
  };
  return `/** Paste into tailwind.config.js — merge extend with your project */\nmodule.exports = ${JSON.stringify(obj, null, 2)};\n`;
}
