import type { Config } from 'tailwindcss'

export default {
  content: ['./src/web/index.html', './src/web/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f6f4ef',
        ink: '#141414',
        muted: '#7a766e',
        line: '#e6e1d6',
        soft: '#efebe2',
        gold: '#b08d57',
        pos: '#2f7a4f',
        neg: '#b3402f',
        warn: '#7a5a1d'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif']
      },
      boxShadow: {
        card: '0 1px 2px rgba(20,20,20,.04), 0 8px 24px -16px rgba(20,20,20,.12)'
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'pop-in': {
          from: { opacity: '0', transform: 'translate(-50%, -48%) scale(.97)' },
          to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' }
        },
        'toast-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } }
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out',
        'sheet-up': 'sheet-up .28s cubic-bezier(.2,.9,.3,1)',
        'pop-in': 'pop-in .18s ease-out',
        'toast-in': 'toast-in .2s ease-out'
      }
    }
  },
  plugins: []
} satisfies Config
