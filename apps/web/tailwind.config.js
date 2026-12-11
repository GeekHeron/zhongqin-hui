/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        china: {
          DEFAULT: '#9E1B1E',
          dark: '#86171A',
          deeper: '#6F1417',
          light: '#F9EDED',
          soft: '#F3DEDE',
        },
        champagne: { DEFAULT: '#C4A46A', light: '#E3CBA0', dark: '#A88750' },
        warm: { DEFAULT: '#FDFBF7', ivory: '#F7F2E9', paper: '#FFFCF6' },
        ink: { DEFAULT: '#1F1B18', soft: '#5C544D', faint: '#8C8278' },
        line: { DEFAULT: '#E8E0D4', soft: '#F0EBE1' },
        success: '#2E7D5B',
        warning: '#B8860B',
        danger: '#B3261E',
        info: '#2F5D8C',
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'STSong', 'Georgia', 'serif'],
        sans: [
          'PingFang SC',
          'Microsoft YaHei',
          'Noto Sans SC',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
      maxWidth: { portal: '1200px', wide: '1440px' },
      borderRadius: {
        card: '12px',
        panel: '16px',
        seal: '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,27,24,.03), 0 8px 24px rgba(31,27,24,.045)',
        'card-hover': '0 10px 32px rgba(31,27,24,.10)',
        soft: '0 18px 60px rgba(68,33,20,.08)',
      },
      screens: {
        xs: '375px',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'seal-in': {
          '0%': { opacity: '0', transform: 'scale(.94)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in .32s ease-out both',
        'seal-in': 'seal-in .5s cubic-bezier(.22,.61,.36,1) both',
      },
    },
  },
  plugins: [],
}
