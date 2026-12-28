/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
      },
      colors: {
        space: {
          950: '#04060e',
          900: '#070b18',
          850: '#0b1124',
          800: '#101830',
          700: '#1a2547',
        },
        accent: {
          cyan: '#22d3ee',
          blue: '#3b82f6',
          purple: '#a855f7',
        },
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        glowCyan: '0 0 24px rgba(34, 211, 238, 0.25)',
        glowPurple: '0 0 24px rgba(168, 85, 247, 0.28)',
      },
    },
  },
  plugins: [],
};
