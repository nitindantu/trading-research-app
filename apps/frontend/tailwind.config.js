/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0d1117', card: '#161b22', border: '#30363d',
        muted: '#8b949e', accent: '#58a6ff',
        green: '#3fb950', red: '#f85149', yellow: '#d29922',
        purple: '#bc8cff', orange: '#f0883e',
      },
      fontFamily: { mono: ['"Courier New"', 'monospace'] },
    },
  },
  plugins: [],
};
