import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

// Palet Tremor v3 (brand = blue, slate untuk netral).
const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./node_modules/@tremor/**/*.{js,ts,jsx,tsx}",
  ],
  // Tremor membentuk class warna chart secara dinamis (fill-blue-500, stroke-emerald-500, ...),
  // jadi harus di-safelist agar tidak terbuang saat build.
  safelist: [
    {
      pattern: /^(bg|text|border|ring|stroke|fill)-(slate|blue|emerald|violet|amber|red|cyan|indigo|rose)-(100|200|300|400|500|600|700)$/,
    },
  ],
  theme: {
    transparent: "transparent",
    current: "currentColor",
    // Mobile-first: `xs` untuk HP lebar (>= 400px); sisanya bawaan Tailwind.
    screens: {
      xs: "400px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      fontFamily: {
        // Font sistem: tidak ada request ke Google Fonts saat build (aman untuk Hostinger).
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
      colors: {
        tremor: {
          brand: {
            faint: colors.blue[50],
            muted: colors.blue[200],
            subtle: colors.blue[400],
            DEFAULT: colors.blue[500],
            emphasis: colors.blue[700],
            inverted: colors.white,
          },
          background: {
            muted: colors.slate[50],
            subtle: colors.slate[100],
            DEFAULT: colors.white,
            emphasis: colors.slate[700],
          },
          border: { DEFAULT: colors.slate[200] },
          ring: { DEFAULT: colors.slate[200] },
          content: {
            subtle: colors.slate[400],
            DEFAULT: colors.slate[500],
            emphasis: colors.slate[700],
            strong: colors.slate[900],
            inverted: colors.white,
          },
          success: { DEFAULT: colors.emerald[500], faint: colors.emerald[50], emphasis: colors.emerald[700] },
          warning: { DEFAULT: colors.amber[500], faint: colors.amber[50], emphasis: colors.amber[700] },
          danger: { DEFAULT: colors.red[500], faint: colors.red[50], emphasis: colors.red[700] },
        },
      },
      boxShadow: {
        "tremor-input": "0 1px 2px 0 rgb(15 23 42 / 0.04)",
        "tremor-card": "0 1px 2px 0 rgb(15 23 42 / 0.04)",
        "tremor-dropdown": "0 8px 24px -12px rgb(15 23 42 / 0.18), 0 2px 6px -2px rgb(15 23 42 / 0.06)",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        "float-slow": "float 8s ease-in-out infinite",
      },
      borderRadius: {
        "tremor-small": "0.5rem",
        "tremor-default": "0.75rem",
        "tremor-full": "9999px",
      },
      fontSize: {
        "tremor-label": ["0.75rem", { lineHeight: "1rem" }],
        "tremor-default": ["0.875rem", { lineHeight: "1.25rem" }],
        "tremor-title": ["1.125rem", { lineHeight: "1.75rem" }],
        "tremor-metric": ["1.875rem", { lineHeight: "2.25rem" }],
      },
    },
  },
  plugins: [],
};

export default config;
