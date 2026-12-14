/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Sora', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: '#023E8A',
          hover: '#022F6B',
          active: '#012454',
          soft: '#EBF3FE',
        },
        canvas: '#F4F6F9',
      },
    },
  },
  plugins: [],
};
