/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#03060E', 900: '#060913', 800: '#0B1224', 700: '#111B33', 600: '#1A2747', 500: '#26365E' },
        gold: { DEFAULT: '#F5B82E', light: '#FDE073' },
        stage: { DEFAULT: '#2E8BFF', light: '#6BB2FF', deep: '#0A3FAF' },
        win: '#10B981',
        danger: '#EF4444',
      },
      fontFamily: {
        display: ['Cinzel', 'serif'],
        sans: ['Inter', '"Noto Sans Malayalam"', 'system-ui', 'sans-serif'],
        ml: ['"Noto Sans Malayalam"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
