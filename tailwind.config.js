/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{html,ts,scss}'],
  theme: {
    extend: {
      fontFamily: {
        'line-seed': ['LINE Seed Sans', 'sans-serif'],
      },
      colors: {
        'primary': {
          foreground: '#fff',
          DEFAULT: '#007bff', // blue
        },
        'secondary': {
          foreground: '#fff',
          DEFAULT: '#bc9e29',
        },
        'success': {
          foreground: '#000',
          DEFAULT: '#2BA14E',
        },
        'warning': {
          foreground: '#000',
          DEFAULT: '#f5a524',
        },
        'danger': {
          foreground: '#000',
          DEFAULT: '#e51a1d',
        },
        'content': {
          DEFAULT: '#1a1a1a',
          foreground: '#fff',
        },
        'content-description': {
          DEFAULT: '#666666',
          foreground: '#fff',
        },
        'content-placeholder': {
          DEFAULT: '#b3b3b3',
          foreground: '#fff',
        },
        'content-disabled': {
          DEFAULT: '#cccccc',
          foreground: '#fff',
        },
      },
    },
  },
  plugins: [],
};
