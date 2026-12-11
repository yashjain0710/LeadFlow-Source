import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#635BFF', dark: '#4F46E5', soft: '#EFEEFF' },
        canvas: '#F7F8FC',
        surface: '#FFFFFF',
        ink: '#171923',
        muted: '#71778A',
        line: '#E8EAF1',
        success: '#16A36A',
        warning: '#E9A23B',
        danger: '#E05252',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '12px' },
      boxShadow: {
        card: '0 1px 2px rgba(23,25,35,0.04), 0 1px 3px rgba(23,25,35,0.04)',
        pop: '0 12px 32px rgba(23,25,35,0.12)',
      },
    },
  },
  plugins: [],
};

export default config;
