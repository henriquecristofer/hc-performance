import type { Config } from 'tailwindcss';
export default { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#0b1119', panel:'#16222e', mint:'#93e4c5' } } }, plugins: [] } satisfies Config;
