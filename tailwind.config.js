/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#12263F", 50: "#F0F4F5", 100: "#DCE6EC", 700: "#1B3A5C", 800: "#12263F", 900: "#0A1729" },
        teal: { DEFAULT: "#1F7A6E", 50: "#E8F4F2", 100: "#C9E6E1", 300: "#7FC7BC", 500: "#2A9D8F", 600: "#1F7A6E", 700: "#176B68", 800: "#125451" },
        turq: { DEFAULT: "#2A9D8F", 300: "#7BE8D9", 400: "#4BDDCB" },
        offwhite: "#F7FAF9",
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
