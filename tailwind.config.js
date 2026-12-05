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
          navy: '#07142D',
          gold: '#C9A227',
          white: '#FFFFFF',
          light: '#F5F7FB',
          blue: '#0504AA',
          dark: '#07142D',
          border: '#D9E1EC',
          muted: '#5E6878',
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
