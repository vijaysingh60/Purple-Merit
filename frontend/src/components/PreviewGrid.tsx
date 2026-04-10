import type { CSSProperties } from "react";

const btnTransform = "var(--button-text-transform)" as CSSProperties["textTransform"];

type Props = { style: CSSProperties; sourceLabel?: string | null };

const sectionGap = { marginBottom: "calc(2.5rem * var(--section-gap-scale, 1))" } as const;

export function PreviewGrid({ style, sourceLabel }: Props) {
  return (
    <div
      className="border border-line/80 p-6 md:p-8"
      style={{
        ...style,
        background: "var(--color-background)",
        color: "var(--color-text)",
        fontFamily: "var(--font-body)",
        borderRadius: "var(--radius-lg)",
        borderWidth: "var(--preview-border-width)",
        borderStyle: "solid",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4" style={sectionGap}>
        <div>
          <p
            className="mb-1 text-[length:var(--text-caption)] uppercase tracking-widest"
            style={{ color: "var(--color-muted)" }}
          >
            {sourceLabel ? `Mirroring · ${sourceLabel}` : "Live preview"}
          </p>
          <h2
            className="font-semibold"
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-h2)",
              lineHeight: "var(--leading-tight)",
              letterSpacing: "var(--heading-letter-spacing)",
            }}
          >
            Component playground
          </h2>
          <p className="mt-1 max-w-md text-[length:var(--text-caption)]" style={{ color: "var(--color-muted)" }}>
            Layout, radii, and shadows follow tokens inferred from the source page — not a fixed StyleSync skin.
          </p>
        </div>
        <div
          className="flex gap-2 px-3 py-1.5 text-[length:var(--text-caption)]"
          style={{
            background: "var(--color-surface)",
            border: "var(--preview-border-width) solid var(--color-border)",
            color: "var(--color-muted)",
            borderRadius: "var(--radius-md)",
          }}
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400/90" aria-hidden />
          Tokens → CSS variables
        </div>
      </div>

      <section style={sectionGap}>
        <h3
          className="mb-4 font-medium"
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "var(--text-small)",
            color: "var(--color-muted)",
          }}
        >
          Buttons
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="px-5 py-2.5 font-medium transition-transform active:scale-[0.98]"
            style={{
              background: "var(--color-primary)",
              color: "var(--color-on-primary)",
              fontWeight: "var(--font-weight-semibold)",
              borderRadius: "var(--radius-button)",
              textTransform: btnTransform,
              boxShadow: "0 1px 0 rgba(0,0,0,0.12)",
            }}
          >
            Primary
          </button>
          <button
            type="button"
            className="px-5 py-2.5 font-medium transition-transform active:scale-[0.98]"
            style={{
              background: "var(--color-secondary)",
              color: "var(--color-on-secondary)",
              fontWeight: "var(--font-weight-semibold)",
              borderRadius: "var(--radius-button)",
              textTransform: btnTransform,
            }}
          >
            Secondary
          </button>
          <button
            type="button"
            className="border px-5 py-2.5 font-medium transition-transform active:scale-[0.98]"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
              background: "transparent",
              fontWeight: "var(--font-weight-medium)",
              borderRadius: "var(--radius-button)",
              textTransform: btnTransform,
              borderWidth: "var(--preview-border-width)",
            }}
          >
            Ghost
          </button>
        </div>
      </section>

      <section style={{ ...sectionGap }} className="grid gap-6 md:grid-cols-2">
        <div>
          <h3
            className="mb-4 font-medium"
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-small)",
              color: "var(--color-muted)",
            }}
          >
            Inputs
          </h3>
          <div className="space-y-3">
            <label className="block">
              <span
                className="mb-1.5 block text-[length:var(--text-caption)]"
                style={{ color: "var(--color-muted)" }}
              >
                Email
              </span>
              <input
                type="email"
                placeholder="you@company.com"
                className="w-full border px-4 py-2.5 outline-none transition-[box-shadow,border-color]"
                style={{
                  borderColor: "var(--color-border)",
                  background: "var(--color-surface)",
                  color: "var(--color-text)",
                  fontSize: "var(--text-body)",
                  borderRadius: "var(--radius-input)",
                  borderWidth: "var(--preview-border-width)",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.boxShadow = "0 0 0 3px color-mix(in srgb, var(--color-primary) 35%, transparent)";
                  e.currentTarget.style.borderColor = "var(--color-primary)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.borderColor = "var(--color-border)";
                }}
              />
            </label>
            <label className="block">
              <span
                className="mb-1.5 block text-[length:var(--text-caption)]"
                style={{ color: "var(--color-muted)" }}
              >
                Error state
              </span>
              <input
                defaultValue="invalid@"
                className="w-full border px-4 py-2.5 outline-none"
                style={{
                  borderColor: "#f87171",
                  background: "color-mix(in srgb, #f87171 12%, var(--color-surface))",
                  color: "var(--color-text)",
                  fontSize: "var(--text-body)",
                  borderRadius: "var(--radius-input)",
                  borderWidth: "var(--preview-border-width)",
                }}
              />
              <span className="mt-1 block text-[length:var(--text-caption)] text-red-400">
                Please enter a valid email.
              </span>
            </label>
          </div>
        </div>

        <div>
          <h3
            className="mb-4 font-medium"
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-small)",
              color: "var(--color-muted)",
            }}
          >
            Cards
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <article
              className="p-4"
              style={{
                background: "var(--color-surface)",
                border: "var(--preview-border-width) solid var(--color-border)",
                boxShadow: "var(--shadow-card)",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p
                className="mb-1 text-[length:var(--text-caption)] uppercase tracking-wide"
                style={{ color: "var(--color-muted)" }}
              >
                Elevated
              </p>
              <p style={{ fontSize: "var(--text-small)", lineHeight: "var(--leading-normal)" }}>
                Shadow and corner radius come from the scraped surface language.
              </p>
            </article>
            <article
              className="p-4"
              style={{
                background: "color-mix(in srgb, var(--color-primary) 8%, var(--color-surface))",
                border: "var(--preview-border-width) solid color-mix(in srgb, var(--color-primary) 35%, var(--color-border))",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p
                className="mb-1 text-[length:var(--text-caption)] uppercase tracking-wide"
                style={{ color: "var(--color-muted)" }}
              >
                Tinted
              </p>
              <p style={{ fontSize: "var(--text-small)", lineHeight: "var(--leading-normal)" }}>
                Primary wash for featured modules.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section>
        <h3
          className="mb-4 font-medium"
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "var(--text-small)",
            color: "var(--color-muted)",
          }}
        >
          Type scale
        </h3>
        <div className="space-y-3">
          <p
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-h1)",
              lineHeight: "var(--leading-tight)",
              letterSpacing: "var(--heading-letter-spacing)",
              fontWeight: "var(--font-weight-bold)",
            }}
          >
            Heading 1 — The quick brown fox
          </p>
          <p
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-h2)",
              lineHeight: "var(--leading-tight)",
              letterSpacing: "var(--heading-letter-spacing)",
              fontWeight: "var(--font-weight-semibold)",
            }}
          >
            Heading 2 — Jumps over the lazy dog
          </p>
          <p
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "var(--text-h3)",
              lineHeight: "var(--leading-normal)",
              letterSpacing: "var(--heading-letter-spacing)",
              fontWeight: "var(--font-weight-semibold)",
            }}
          >
            Heading 3 — Pack my box with five dozen liquor jugs
          </p>
          <p
            style={{
              fontSize: "var(--text-body)",
              lineHeight: "var(--leading-relaxed)",
              fontWeight: "var(--font-weight-regular)",
            }}
          >
            Body — Design systems stay honest when typography rhythm matches the brand. Every edit here
            propagates through buttons, inputs, and cards instantly via CSS variables.
          </p>
          <p
            style={{
              fontSize: "var(--text-small)",
              color: "var(--color-muted)",
              lineHeight: "var(--leading-normal)",
              fontWeight: "var(--font-weight-regular)",
            }}
          >
            Small — Supporting text for dense UIs and metadata rows.
          </p>
          <p
            style={{
              fontSize: "var(--text-caption)",
              color: "var(--color-muted)",
              fontFamily: "var(--font-mono)",
            }}
          >
            Caption — mono for codes & labels
          </p>
        </div>
      </section>
    </div>
  );
}
