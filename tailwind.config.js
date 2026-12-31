/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF6EE',
        sand: '#F0E7D6',
        mint: '#2E9E7E',
        mintDark: '#1F7A60',
        mintSoft: '#E3F4EC',
        ink: '#1D2B27',
        muted: '#6E7D77',
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'Segoe UI', 'Tahoma', 'sans-serif'],
      },
      boxShadow: {
        card: '0 18px 40px -18px rgba(29, 43, 39, 0.35)',
      },
    },
  },
  plugins: [],
};
