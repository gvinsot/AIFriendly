import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Hacker theme: monospace everywhere
        sans: ["var(--font-sans)", "ui-monospace", "monospace"],
        display: ["var(--font-display)", "ui-monospace", "monospace"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        luxe: {
          bg: "var(--luxe-bg)",
          "bg-elevated": "var(--luxe-bg-elevated)",
          "bg-muted": "var(--luxe-bg-muted)",
          fg: "var(--luxe-fg)",
          "fg-muted": "var(--luxe-fg-muted)",
          gold: "var(--luxe-gold)",
          "gold-muted": "var(--luxe-gold-muted)",
          border: "var(--luxe-border)",
          "border-focus": "var(--luxe-border-focus)",
          // Status colors: green (success), orange (warning), red (failed/critical)
          "score-high": "rgb(var(--luxe-score-high-rgb) / <alpha-value>)",
          "score-mid": "rgb(var(--luxe-score-mid-rgb) / <alpha-value>)",
          "score-low": "rgb(var(--luxe-score-low-rgb) / <alpha-value>)",
        },
      },
      // Hard terminal edges: squash the rounded corners used across the UI
      // (rounded-full is kept for dots, spinners and avatars).
      borderRadius: {
        sm: "0px",
        DEFAULT: "1px",
        md: "2px",
        lg: "2px",
        xl: "2px",
        "2xl": "3px",
        "3xl": "3px",
      },
      boxShadow: {
        luxe: "0 0 0 1px rgba(0,255,65,0.12), 0 0 18px -8px rgba(0,255,65,0.35)",
        "luxe-lg": "0 0 0 1px rgba(0,255,65,0.18), 0 0 32px -10px rgba(0,255,65,0.45)",
        "luxe-glow": "0 0 40px -8px rgba(0,255,65,0.35)",
      },
      animation: {
        "shimmer": "shimmer 1.5s ease-in-out infinite",
      },
      keyframes: {
        shimmer: {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.8" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
