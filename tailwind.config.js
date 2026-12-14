/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./lib/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        "emerald-edukoto": "#065F46",
        "emerald-deep": "#064E3B",
        "emerald-soft": "#ECFDF5",
        "songket-gold": "#D97706",
        "songket-light": "#FEF3C7",
        "marawa-red": "#7F1D1D",
        "danger-red": "#DC2626",
        "paper-white": "#F8FAFC",
      },
    },
  },
  plugins: [],
};
