/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        china: { DEFAULT: '#9E1B1E', dark: '#86171A', light: '#F9EDED' },
        champagne: { DEFAULT: '#C4A46A', light: '#E3CBA0', dark: '#A88750' },
        warm: { DEFAULT: '#FDFBF7', ivory: '#F7F2E9' },
        ink: { DEFAULT: '#1F1B18', soft: '#5C544D', faint: '#8C8278' },
        line: { DEFAULT: '#E8E0D4', soft: '#F0EBE1' },
        success: '#2E7D5B',
        warning: '#B8860B',
        danger: '#B3261E',
        info: '#2F5D8C',
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'Songti SC', 'serif'],
        sans: ['PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'sans-serif'],
      },
      borderRadius: { card: '12px', panel: '16px' },
      boxShadow: {
        card: '0 2px 12px rgba(31,27,24,.06)',
        'card-hover': '0 6px 24px rgba(31,27,24,.10)',
      },
      screens: { xs: '375px' },
    },
  },
  plugins: [],
}
