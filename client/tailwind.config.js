export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Noto Serif Bengali"', 'serif'], serif: ['"Noto Serif Bengali"', 'serif'] },
      colors: {
        brand: { DEFAULT: '#D4101C', dark: '#A50B15', light: '#FDECEE' },
        ink: { DEFAULT: '#0F172A', soft: '#475569' },
        accent: { DEFAULT: '#F59E0B' },
        night: { DEFAULT: '#0B1020', card: '#141B2D', line: '#243049' },
      },
      boxShadow: { card: '0 1px 3px rgba(15,23,42,.08), 0 8px 24px -12px rgba(15,23,42,.18)' },
    },
  },
  plugins: [],
};
