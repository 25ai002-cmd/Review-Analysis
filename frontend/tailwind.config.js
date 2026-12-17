/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F8FA',
        surface: '#FFFFFF',
        ink: '#20242B',
        muted: '#737B87',
        positive: '#23865B',
        negative: '#D14B4B',
        neutral: '#A47B32',
        accent: '#455D7A',
      },
    },
  },
  plugins: [],
};
