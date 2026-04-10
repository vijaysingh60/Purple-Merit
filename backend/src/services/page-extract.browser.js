/**
 * Executed inside the page via Playwright page.evaluate().
 * MUST remain plain JavaScript: if this were TS/tsx, esbuild can inject __name
 * and break in the browser (ReferenceError: __name is not defined).
 */
export function extractPageStyleAndShape() {
  const body = document.body;
  const cs = body ? getComputedStyle(body) : null;
  const h1 = document.querySelector("h1");
  const h2 = document.querySelector("h2");
  const a = document.querySelector("a");
  const p = document.querySelector("p");

  const spacingSamples = [];
  const els = document.querySelectorAll("div, section, article, header, main, nav, button, p");
  const max = Math.min(els.length, 80);
  for (let i = 0; i < max; i++) {
    const e = els[i];
    const s = getComputedStyle(e);
    const pad = parseFloat(s.paddingTop) || 0;
    const mar = parseFloat(s.marginTop) || 0;
    const gap = parseFloat(s.gap || "0") || 0;
    [pad, mar, gap].forEach((n) => {
      if (n > 0 && n < 200) spacingSamples.push(Math.round(n));
    });
  }

  const shapeRadii = [];
  const shapeButtonRadii = [];
  const shapeInputRadii = [];
  const shapeShadows = [];

  function pushRadius(s, bucket) {
    const n = parseFloat(s.borderTopLeftRadius);
    if (Number.isFinite(n) && n >= 0 && n < 80) bucket.push(n);
  }
  function pushShadow(s) {
    const sh = s.boxShadow;
    if (sh && sh !== "none" && shapeShadows.length < 24) shapeShadows.push(sh);
  }

  document.querySelectorAll("article, section, aside, header, nav").forEach((el, i) => {
    if (i > 35) return;
    const s = getComputedStyle(el);
    pushRadius(s, shapeRadii);
    pushShadow(s);
  });
  document.querySelectorAll("[class*='card'], [class*='Card']").forEach((el, i) => {
    if (i > 25) return;
    const s = getComputedStyle(el);
    pushRadius(s, shapeRadii);
    pushShadow(s);
  });

  let uppercaseButtons = 0;
  let buttonCount = 0;
  document.querySelectorAll('button, [role="button"], input[type="submit"]').forEach((el) => {
    const s = getComputedStyle(el);
    buttonCount += 1;
    if (s.textTransform === "uppercase") uppercaseButtons += 1;
    pushRadius(s, shapeButtonRadii);
    pushShadow(s);
  });

  document.querySelectorAll('input:not([type="hidden"]), textarea, select').forEach((el, i) => {
    if (i > 22) return;
    const s = getComputedStyle(el);
    pushRadius(s, shapeInputRadii);
  });

  let inputSurfaceRgb = null;
  const inpSurface = document.querySelector(
    'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea'
  );
  if (inpSurface) {
    const ibg = getComputedStyle(inpSurface).backgroundColor;
    if (ibg && ibg !== "rgba(0, 0, 0, 0)" && ibg !== "transparent") {
      inputSurfaceRgb = ibg;
    }
  }

  return {
    bg: cs ? cs.backgroundColor : "rgb(255,255,255)",
    color: cs ? cs.color : "rgb(0,0,0)",
    fontFamily: cs ? cs.fontFamily : "system-ui, sans-serif",
    fontSize: cs ? cs.fontSize : "16px",
    h1Font: h1 ? getComputedStyle(h1).fontFamily : null,
    h1Size: h1 ? getComputedStyle(h1).fontSize : null,
    h1LetterSpacing: h1 ? getComputedStyle(h1).letterSpacing : null,
    h2Size: h2 ? getComputedStyle(h2).fontSize : null,
    linkColor: a ? getComputedStyle(a).color : null,
    inputSurfaceRgb,
    pSize: p ? getComputedStyle(p).fontSize : null,
    spacingSamples,
    shapeRadii,
    shapeButtonRadii,
    shapeInputRadii,
    shapeShadows,
    uppercaseButtons,
    buttonCount,
    imgSrcs: Array.from(document.querySelectorAll("img[src]"))
      .slice(0, 6)
      .map((img) => img.src),
  };
}
