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
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Colores institucionales del Municipio de Coronel Rosales (mcr.gob.ar)
        rosales: {
          DEFAULT: "#3692BD",
          dark: "#2A7496",
          light: "#E3F0F7",
          accent: "#FF1379",
          accentDark: "#D60B6A",
          ink: "#263238",
        },
      },
    },
  },
  plugins: [],
};
export default config;
