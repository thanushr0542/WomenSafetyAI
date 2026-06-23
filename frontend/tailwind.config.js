/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#0d0618',
          secondary: '#1a0a2e',
          card: '#221040',
        },
        accent: {
          primary: '#9b59b6',
          bright: '#c39bd3',
        },
        sos: '#e53935',
        safe: '#2ecc71',
        warning: '#f39c12',
        text: {
          primary: '#f0e6ff',
          secondary: '#a78bca',
        },
        border: {
          purple: '#3d1f6e',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
