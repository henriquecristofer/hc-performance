import type { Config } from 'tailwindcss';

// HC Performance brand: black + gold. "teal" is remapped to the brand gold and
// "slate" to neutral greys, so every existing class follows the brand.
// Both scales come from CSS variables (app/globals.css) so the light theme can swap them.
const scale = (prefix: string) => Object.fromEntries(
    ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']
        .map(step => [step, `rgb(var(--${prefix}-${step}) / <alpha-value>)`])
);
const gold = scale('g');

export default {
    content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
    theme: {
        extend: {
            colors: {
                teal: gold, gold, slate: scale('s'),
                ink: 'rgb(var(--ink) / <alpha-value>)',
                side: 'rgb(var(--side) / <alpha-value>)',
                panel: 'rgb(var(--panel) / <alpha-value>)',
                mint: 'rgb(var(--g-300) / <alpha-value>)'
            }
        }
    },
    plugins: []
} satisfies Config;
