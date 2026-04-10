import sharp from "sharp";

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((x) => {
        const h = Math.max(0, Math.min(255, Math.round(x))).toString(16);
        return h.length === 1 ? "0" + h : h;
      })
      .join("")
  );
}

/**
 * Quantized histogram over image pixels — fast dominant palette without native deps.
 */
export async function extractPaletteFromBuffer(buffer: Buffer, maxColors = 6): Promise<string[]> {
  let pipeline = sharp(buffer).rotate().resize(120, 120, { fit: "inside" }).ensureAlpha();

  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();

  for (let i = 0; i < data.length; i += ch) {
    const a = ch === 4 ? data[i + 3] : 255;
    if (a < 16) continue;
    const r = Math.round(data[i] / 24) * 24;
    const g = Math.round(data[i + 1] / 24) * 24;
    const b = Math.round(data[i + 2] / 24) * 24;
    const key = `${r},${g},${b}`;
    const cur = buckets.get(key);
    if (cur) {
      cur.n += 1;
    } else {
      buckets.set(key, { r: data[i], g: data[i + 1], b: data[i + 2], n: 1 });
    }
  }

  const sorted = [...buckets.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, maxColors)
    .map(([, v]) => rgbToHex(v.r, v.g, v.b));

  return sorted.length ? sorted : ["#6366f1", "#0f172a", "#f8fafc"];
}

export async function fetchImageBuffer(url: string, pageOrigin: string): Promise<Buffer | null> {
  try {
    const resolved = new URL(url, pageOrigin).href;
    const res = await fetch(resolved, {
      headers: { "User-Agent": "StyleSync/1.0 (design extraction)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.startsWith("image/")) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } catch {
    return null;
  }
}
