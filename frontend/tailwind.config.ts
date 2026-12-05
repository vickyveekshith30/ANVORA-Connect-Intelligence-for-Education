import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
        serif: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
        mono: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
        playfair: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
      },
      colors: {
        orbital: {
          void: "#0A0A0A",
          surface: "#141414",
          muted: "#A3A3A3",
          obsidian: "#0A0A0A",
          silver: "#A3A3A3",
          cobalt: "#4B64BF",
          indigo: "#7FA0FF",
          cyan: "#02EEFF",
        },
        brand: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          400: "#A3A3A3",
          500: "#4B64BF",
          600: "#3B52A8",
          700: "#2C3E82",
          900: "#141414",
          950: "#0A0A0A",
        },
      },
    },
  },
  plugins: [],
};

export default config;
