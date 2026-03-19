import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/client/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#0F1419',
        'bg-secondary': '#1A2332',
        'bg-tertiary': '#243044',
        'bg-hover': '#2D3F56',
        'text-primary': '#E8EAED',
        'text-secondary': '#9AA0A6',
        'accent-blue': '#4A9EFF',
        'accent-teal': '#2DD4BF',
        'accent-amber': '#FBBF24',
        'accent-red': '#F87171',
        'accent-purple': '#A78BFA',
        border: '#2D3F56',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
