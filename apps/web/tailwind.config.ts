import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/**/*.{ts,tsx}",
    "../../packages/pm-app/src/**/*.{ts,tsx}",
    "../../packages/pm-ui/src/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        "helios-base": "#0E0E10",
        "helios-panel": "#16171B",
        "helios-line": "#2A2C32",
        "helios-text": "#D8DCE2",
        "helios-dim": "#9097A0",
        "asu-maroon": "#8C1D40",
        "asu-gold": "#FFC627",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      fontWeight: {
        normal: "400",
        medium: "500",
      },
    },
  },
} satisfies Config;
