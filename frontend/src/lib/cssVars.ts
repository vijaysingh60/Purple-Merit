import type { CSSProperties } from "react";
import type { ColorTokens, ShapeTokens, SpacingTokens, TypographyTokens } from "../types";
import { contrastingOn } from "./colorUtils";

export function tokensToPreviewStyle(
  colors: ColorTokens,
  typo: TypographyTokens,
  spacing: SpacingTokens,
  shape: ShapeTokens
): CSSProperties {
  const s: Record<string, string | number> = {
    "--color-primary": colors.primary,
    "--color-secondary": colors.secondary,
    "--color-on-primary": contrastingOn(colors.primary),
    "--color-on-secondary": contrastingOn(colors.secondary),
    "--color-accent": colors.accent,
    "--color-background": colors.background,
    "--color-surface": colors.surface,
    "--color-text": colors.text,
    "--color-muted": colors.muted,
    "--color-border": colors.border,
    "--font-heading": typo.headingFont,
    "--font-body": typo.bodyFont,
    "--font-mono": typo.monoFont,
    "--text-base": typo.baseSize,
    "--text-h1": typo.scale.h1,
    "--text-h2": typo.scale.h2,
    "--text-h3": typo.scale.h3,
    "--text-body": typo.scale.body,
    "--text-small": typo.scale.small,
    "--text-caption": typo.scale.caption,
    "--font-weight-regular": typo.weights.regular,
    "--font-weight-medium": typo.weights.medium,
    "--font-weight-semibold": typo.weights.semibold,
    "--font-weight-bold": typo.weights.bold,
    "--leading-tight": typo.lineHeights.tight,
    "--leading-normal": typo.lineHeights.normal,
    "--leading-relaxed": typo.lineHeights.relaxed,
    "--spacing-unit": `${spacing.unit}px`,
    "--radius-sm": shape.radiusSm,
    "--radius-md": shape.radiusMd,
    "--radius-lg": shape.radiusLg,
    "--radius-button": shape.buttonRadius,
    "--radius-input": shape.inputRadius,
    "--shadow-card": shape.cardShadow,
    "--section-gap-scale": String(shape.sectionGapScale),
    "--heading-letter-spacing": shape.headingLetterSpacing,
    "--button-text-transform": shape.buttonTextTransform,
    "--preview-border-width": shape.previewBorderWidth,
  };
  spacing.scale.forEach((step, i) => {
    s[`--spacing-${i}`] = `calc(var(--spacing-unit) * ${step})`;
  });
  return s as CSSProperties;
}

export function isLocked(locked: { category: string; path: string }[], category: string, path: string) {
  return locked.some((l) => l.category === category && l.path === path);
}
