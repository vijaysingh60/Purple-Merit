/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "Inter", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        canvas: "var(--app-canvas)",
        panel: "var(--app-panel)",
        line: "var(--app-line)",
        fg: "var(--app-fg)",
        muted: "var(--app-muted)",
        accent: "var(--app-accent)",
      },
      boxShadow: {
        glow: "0 0 0 1px var(--app-line), 0 8px 40px rgba(0,0,0,0.35)",
      },
    },
  },
  plugins: [],
};
