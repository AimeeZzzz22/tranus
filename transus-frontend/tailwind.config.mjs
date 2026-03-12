/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#f6f5ff",
        card: "#ffffff",
        accent: {
          DEFAULT: "#7c8cf8",
          soft: "#dfe4ff",
          dark: "#4c5ad4"
        }
      }
    }
  },
  plugins: []
};

export default config;

