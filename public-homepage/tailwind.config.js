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
          navy: '#0A1628',
          lime: '#AFFF1A',
          gold: '#C9A227',
          white: '#FFFFFF',
          light: '#F3F6FA',
          blue: '#0504AA',
          dark: '#0A1628',
          border: '#D9E1EC',
          muted: '#5E6878',
          danger: '#B42318',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Playfair Display', 'Georgia', 'serif'],
      },
      spacing: {
        sidebar: '280px',
      },
    },
  },
  plugins: [],
}
