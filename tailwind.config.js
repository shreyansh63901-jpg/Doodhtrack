/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#244B3B',
          hover: '#1D3D30',
          light: '#2F604C',
        },
        sage: {
          DEFAULT: '#78917C',
          light: '#E8EFE8',
          muted: '#DCE5DC',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          canvas: '#F7F7F2',
          subtle: '#F0F1ED',
          border: '#E8EAE5',
        },
        ink: {
          DEFAULT: '#242B27',
          secondary: '#737B75',
          muted: '#969D97',
        },
        status: {
          success: '#287A50',
          'success-bg': '#EAF4EE',
          warning: '#C58A35',
          'warning-bg': '#FBF3E4',
          error: '#C6534D',
          'error-bg': '#FCECEA',
          info: '#4778A5',
          'info-bg': '#ECF2F8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        control: '9px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(36, 43, 39, 0.04)',
        popover: '0 8px 24px rgba(36, 43, 39, 0.08)',
      },
      transitionDuration: {
        ui: '175ms',
      },
    },
  },
  plugins: [],
};
