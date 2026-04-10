/**
 * Runs in the browser via Playwright page.evaluate() — plain JS only.
 */
export function collectDomRegions() {
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  const maxRegions = 80;
  const seen = new Set();
  const regions = [];

  const queries = [
    "button",
    "a[href]",
    '[role="button"]',
    "input",
    "textarea",
    "select",
    "h1",
    "h2",
    "h3",
    "article",
    "nav",
    "header",
    "[class*='card']",
    "[class*='Card']",
  ];

  const candidates = [];
  for (let q = 0; q < queries.length; q++) {
    try {
      document.querySelectorAll(queries[q]).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        candidates.push(el);
      });
    } catch (_) {
      /* invalid selector in edge engines */
    }
  }

  function kindFor(el) {
    const role = el.getAttribute && el.getAttribute("role");
    if (role === "button") return "button";
    const t = el.tagName ? el.tagName.toLowerCase() : "other";
    if (t === "button") return "button";
    if (t === "a") return "link";
    if (t === "input" || t === "textarea" || t === "select") return "input";
    if (t === "h1" || t === "h2" || t === "h3") return "heading";
    if (t === "nav") return "nav";
    if (t === "article") return "card";
    const cn = el.className && typeof el.className === "string" ? el.className.toLowerCase() : "";
    if (cn.includes("card")) return "card";
    if (t === "header") return "other";
    return "other";
  }

  function selectorFor(el) {
    if (el.id) {
      var id = String(el.id);
      return "#" + (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/([^a-zA-Z0-9_-])/g, "\\$1"));
    }
    const tag = el.tagName ? el.tagName.toLowerCase() : "div";
    const cls = el.className && typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
    if (cls) return tag + "." + cls.replace(/[^a-zA-Z0-9_-]/g, "");
    return tag;
  }

  function labelFor(el) {
    const aria = el.getAttribute && el.getAttribute("aria-label");
    if (aria) return String(aria).slice(0, 120);
    const ph = el.getAttribute && el.getAttribute("placeholder");
    if (ph) return String(ph).slice(0, 120);
    const txt = (el.textContent || "").trim().replace(/\s+/g, " ");
    return txt.slice(0, 120);
  }

  for (let i = 0; i < candidates.length && regions.length < maxRegions; i++) {
    const el = candidates[i];
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.bottom < 0 || r.right < 0 || r.top > vh || r.left > vw) continue;

    const nx = r.left / vw;
    const ny = r.top / vh;
    const nw = r.width / vw;
    const nh = r.height / vh;
    const kind = kindFor(el);
    const id =
      "r_" +
      kind +
      "_" +
      i +
      "_" +
      Math.round(nx * 10000) +
      "_" +
      Math.round(ny * 10000) +
      "_" +
      Math.round(nw * 10000) +
      "_" +
      Math.round(nh * 10000);

    try {
      el.setAttribute("data-stylesync-id", id);
    } catch (_) {
      /* detached or read-only */
    }

    const cs = getComputedStyle(el);
    regions.push({
      id,
      kind,
      selector: selectorFor(el),
      rect: { x: nx, y: ny, w: nw, h: nh },
      label: labelFor(el),
      styleSummary: {
        backgroundColor: cs.backgroundColor,
        color: cs.color,
        fontSize: cs.fontSize,
        borderRadius: cs.borderTopLeftRadius,
        fontWeight: cs.fontWeight,
      },
    });
  }

  return regions;
}
