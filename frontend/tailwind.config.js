/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        studio: {
          bg: '#f0eee9',
          panel: '#ffffff',
          ink: '#161618',
          muted: '#6b6d76',
          line: '#e4e2dc',
          accent: '#c26a2e',
          'accent-hover': '#a85720',
        },
      },
      boxShadow: {
        studio: '0 8px 32px rgba(20, 20, 24, 0.08), 0 1px 2px rgba(20, 20, 24, 0.04)',
        pill: '0 4px 20px rgba(20, 20, 24, 0.09)',
      },
    },
  },
  plugins: [],
};
