import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        teal: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          900: "#134e4a",
        },
        slate: {
          900: "#0f172a",
          950: "#020617",
        },
      },
      fontSize: {
        body: ["1.125rem", { lineHeight: "1.75rem" }], // 18px min body
        h1: ["2.25rem", { lineHeight: "2.5rem" }],
        h2: ["1.875rem", { lineHeight: "2.25rem" }],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem",
      },
    },
  },
  plugins: [],
};

export default config;
