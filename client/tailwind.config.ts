import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        broadcast: {
          obsidian: '#060913',
          navy: '#0B1224',
          surface: '#111B33',
          panel: '#162340',
          border: '#24355B',
          gold: '#F5B82E',
          'gold-light': '#FDE073',
          'gold-dark': '#B87B0E',
          electric: '#2E8BFF',
          'electric-light': '#6BB2FF',
          emerald: '#10B981',
          crimson: '#EF4444',
        },
      },
      fontFamily: {
        display: ['"Cinzel"', '"Noto Sans Malayalam"', 'serif'],
        sans: ['"Inter"', '"Noto Sans Malayalam"', 'system-ui', 'sans-serif'],
        malayalam: ['"Noto Sans Malayalam"', '"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'gold-glow': '0 0 32px rgba(245, 184, 46, 0.35)',
        'electric-glow': '0 0 32px rgba(46, 139, 255, 0.35)',
        'broadcast-card': '0 16px 48px rgba(0, 0, 0, 0.45)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
