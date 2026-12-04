/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        evermont: {
          royal: '#0504AA',
          navy: '#07132B',
          gold: '#C9A227',
          white: '#FFFFFF',
          light: '#F5F6FA',
          blue: '#0504AA',
          dark: '#07132B',
          border: '#D8DDE8',
          muted: '#626B79',
        },
      },
      fontFamily: {
        sans: ['"Avenir Next"', 'Segoe UI', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Iowan Old Style"', 'Palatino', '"Palatino Linotype"', 'Georgia', 'serif'],
      },
      spacing: {
        sidebar: '280px',
      },
    },
  },
  plugins: [],
}
