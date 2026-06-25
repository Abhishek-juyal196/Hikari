/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#00F0FF',
          dark: '#00D8E6',
        },
        borderGray: '#E5E5E5',
        hoverTint: '#E6FCFF',
      },
    },
  },
  plugins: [],
}
