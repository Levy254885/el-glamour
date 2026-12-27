import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { blush: '#F7E3E5', champagne: '#E8D8C5', ivory: '#FAF8F4', charcoal: '#151515', gold: '#C5A46D' },
      fontFamily: { serif: ['var(--font-serif)', 'Georgia', 'serif'], sans: ['var(--font-sans)', 'Helvetica', 'Arial', 'sans-serif'] },
      letterSpacing: { nap: '0.14em' },
    },
  },
  plugins: [],
};
export default config;
