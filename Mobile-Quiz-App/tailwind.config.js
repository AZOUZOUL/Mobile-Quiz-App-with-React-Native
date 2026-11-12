/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: "#1B4332", light: "#40916C" }, // Vert forêt (principal)
        sun: "#F4A261",        // Soleil doré (accent, commission)
        terracotta: "#E76F51", // Terracotta (alerte, litige)
        cream: "#FFF8F0",      // Crème (fond)
        sand: "#F7E7CE",       // Sable (cartes)
        ink: "#1F2937",        // Encre (texte)
      },
    },
  },
  plugins: [],
};