import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        arena: {
          bg: "#0F1513",
          dim: "#090F0D",
          surface: "#171D1B",
          card: "#1B211F",
          high: "#252B29",
          highest: "#303634",
          border: "#2C3832",
          text: "#DEE4E0",
          muted: "#BBCABF",
          outline: "#86948A",
          accent: "#4EDEA3",
          primary: "#10B981",
          onPrimary: "#00291A",
          gold: "#FFCA45",
          goldContainer: "#EAB308",
          error: "#FFB4AB",
          errorBg: "#93000A",
        },
      },
      fontFamily: {
        display: ["var(--font-archivo)", "sans-serif"],
        sans: ["var(--font-commissioner)", "sans-serif"],
        mono: ["var(--font-source-code-pro)", "monospace"],
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
      },
    },
  },
  plugins: [],
};

export default config;
