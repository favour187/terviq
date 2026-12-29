/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        slate: { 700: "#486581", 800: "#486581" },
        navy: { DEFAULT: "#102A43", 50: "#F4F8F7", 100: "#D9E2EC", 700: "#243B53", 800: "#102A43", 900: "#0B1D2E" },
        teal: { DEFAULT: "#087F78", 50: "#DDF5EF", 100: "#BFEBE2", 300: "#7FD1C6", 500: "#0E9F96", 600: "#087F78", 700: "#075E59", 800: "#064B47" },
        turq: { DEFAULT: "#2A9D8F", 300: "#7BE8D9", 400: "#4BDDCB" },
        offwhite: "#F4F8F7",
        ai: { DEFAULT: "#5B3FA0", 50: "#F1EDFA", 100: "#E2D9F3", 600: "#5B3FA0", 700: "#4A2F87" },
      },
      fontFamily: {
        sans: ['Inter', "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      borderRadius: { xl2: "1.25rem", xl3: "1.75rem" },
      boxShadow: { card: "0 1px 2px rgba(11,31,58,.04), 0 8px 24px -12px rgba(11,31,58,.12)" },
    },
  },
  plugins: [],
};
