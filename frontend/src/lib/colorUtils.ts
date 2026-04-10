/** Relative luminance 0–1 from 6-digit hex (sRGB, simple). */
export function parseHexRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

/** Readable text on solid fills (primary/secondary buttons). */
export function contrastingOn(hex: string): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return "#f8fafc";
  const [r, g, b] = rgb;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? "#0f172a" : "#f8fafc";
}

export function hexToRgbString(hex: string): string | null {
  const rgb = parseHexRgb(hex);
  return rgb ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` : null;
}
