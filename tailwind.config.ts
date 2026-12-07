import type { Config } from 'tailwindcss';
import colors from 'tailwindcss/colors';

// HC Performance brand: black + gold. "teal" is remapped to the brand gold and
// "slate" to neutral greys, so every existing class follows the brand.
const gold = {
    50: '#fbf6e9', 100: '#f6eacb', 200: '#eed596', 300: '#e5c06a', 400: '#d4a84f',
    500: '#bf9140', 600: '#9c7333', 700: '#7a592a', 800: '#5c4322', 900: '#45331b', 950: '#281d0e'
};

export default {
    content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
    theme: {
        extend: {
            colors: { teal: gold, gold, slate: colors.neutral, ink: '#0a0a0a', panel: '#141414', mint: '#e5c06a' }
        }
    },
    plugins: []
} satisfies Config;
