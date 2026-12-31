/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // The Morning Milk Register — high-contrast outdoor-ready palette (all text tokens >= 4.8:1 AA)
        forest: {
          DEFAULT: '#1E4631', // Deep pasture green (10.7:1 on white, 10.1:1 on milk cream)
          hover: '#163625',
          light: '#295D42',
        },
        sage: {
          DEFAULT: '#486A55',
          light: '#E7F0E9',
          muted: '#D5E4D8',
        },
        butter: {
          DEFAULT: '#F5DF8C', // Sparing butter yellow highlight
          soft: '#FCF5D7',
          ink: '#6B4E00', // 6.5:1 on butter-soft, 5.4:1 on butter
        },
        surface: {
          DEFAULT: '#FFFDF8', // Crisp milk-paper card
          canvas: '#F6F1E5', // Warm milk cream register page
          subtle: '#EDE6D6', // Ledger rule tint
          border: '#D6CEBA', // Crisp physical register border
        },
        ink: {
          DEFAULT: '#1C241E', // Dark register ink (14.7:1 on cream)
          secondary: '#465249', // 7.7:1 on white, 6.9:1 on cream
          muted: '#59655C', // 5.7:1 on white, 5.1:1 on cream (passes WCAG AA!)
        },
        status: {
          success: '#1C643E', // 6.8:1 on success-bg
          'success-bg': '#E6F2EB',
          warning: '#6B4E00', // Accessible butter-amber ink (6.5:1 on warning-bg)
          'warning-bg': '#FCF3CF',
          error: '#A62B24', // Red strictly for dues & errors (5.9:1 on error-bg)
          'error-bg': '#FCEAE9',
          info: '#245882', // 6.4:1 on info-bg
          'info-bg': '#E8F1F8',
        },
      },
      fontFamily: {
        sans: ['Mukta', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Noto Sans Devanagari', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        control: '9px',
      },
      boxShadow: {
        subtle: '0 1px 0 rgba(28, 36, 30, 0.06)',
        popover: '0 10px 28px rgba(28, 36, 30, 0.14)',
      },
      transitionDuration: {
        ui: '150ms',
      },
    },
  },
  plugins: [],
};
