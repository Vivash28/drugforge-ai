import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B1220",      // app background
        surface: "#101B2D",  // card/panel background
        surface2: "#16223A", // raised surface (hover, input fields)
        line: "#1F2C44",     // hairline borders/dividers
        signal: "#22E6C5",   // primary accent: "trace" cyan
        warn: "#F2A65A",     // amber: violations / warnings
        danger: "#F0556B",   // red: failures
        text: "#E7ECF3",     // primary text
        muted: "#7E8AA0",    // secondary text
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)"],
        body: ["var(--font-inter)"],
        mono: ["var(--font-jetbrains-mono)"],
      },
    },
  },
  plugins: [],
};

export default config;
