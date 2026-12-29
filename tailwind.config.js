/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0B1F3A", 50: "#EEF3F9", 100: "#D5E0EE", 700: "#13305A", 800: "#0B1F3A", 900: "#071426" },
        teal: { DEFAULT: "#0A8F8A", 50: "#E6F7F6", 100: "#C2EDEA", 300: "#7BE8D9", 500: "#14A39C", 600: "#0A8F8A", 700: "#076F6B", 800: "#055A57" },
        turq: { DEFAULT: "#2DD4BF", 300: "#7BE8D9", 400: "#4BDDCB" },
        offwhite: "#F7F9FA",
        ai: { DEFAULT: "#6D4AFF", 50: "#F1EDFF", 100: "#E0D7FF", 600: "#5B3BE6", 700: "#4A2FD0" },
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
