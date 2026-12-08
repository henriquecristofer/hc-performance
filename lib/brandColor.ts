// Coach brand colour: replaces the HC gold ("teal"/"gold" classes and .btn) for the coach and their clients.
// One colour becomes a full 50-950 scale, with fixed lightness steps so text stays readable in both themes.

const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
// Lightness of each step on the dark theme (close to the HC gold scale). The light theme uses it reversed.
const LIGHTNESS = [96, 89, 76, 66, 57, 50, 41, 32, 25, 19, 11];

export const HC_GOLD = '#d4a84f';

export function isHexColor(value: string | null | undefined): value is string {
    return !!value && /^#[0-9a-f]{6}$/i.test(value);
}

function hexToRgb(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l * 100];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s * 100, l * 100];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    s /= 100; l /= 100;
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const channels = (rgb: [number, number, number]) => rgb.join(' ');
const toHex = (rgb: [number, number, number]) => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');

/** CSS that swaps the gold for `hex` (dark and light theme). */
export function brandColorCss(hex: string): string {
    const [r, g, b] = hexToRgb(hex);
    const [h, s0, l0] = rgbToHsl(r, g, b);
    const s = Math.max(30, Math.min(90, s0));
    const dark = STEPS.map((step, i) => `--g-${step}:${channels(hslToRgb(h, s, LIGHTNESS[i]))}`).join(';');
    const light = STEPS.map((step, i) => `--g-${step}:${channels(hslToRgb(h, s, LIGHTNESS[LIGHTNESS.length - 1 - i]))}`).join(';');
    // Buttons: the brand colour itself, a lighter tint for the gradient, readable text on top.
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const btn = `--btn-a:${channels(hslToRgb(h, s, Math.min(85, l0 + 12)))};--btn-b:${r} ${g} ${b};--btn-fg:${lum > 0.55 ? '#1a1206' : '#ffffff'}`;
    return `:root:root{${dark};${btn}}html[data-theme=light]:root{${light}}`;
}

/** Apply (or remove, with null) the brand colour on this page. */
export function applyBrandColor(hex: string | null) {
    if (typeof document === 'undefined') return;
    let tag = document.getElementById('coach-color') as HTMLStyleElement | null;
    if (!isHexColor(hex)) { tag?.remove(); return; }
    if (!tag) {
        tag = document.createElement('style');
        tag.id = 'coach-color';
        document.head.appendChild(tag);
    }
    tag.textContent = brandColorCss(hex);
}

/** Main colour of a logo: the most common clear, saturated colour (ignores white, black, grey and transparent). */
export function colorFromImage(url: string): Promise<string | null> {
    return new Promise(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const size = 64;
                const canvas = document.createElement('canvas');
                canvas.width = size; canvas.height = size;
                const ctx = canvas.getContext('2d');
                if (!ctx) { resolve(null); return; }
                ctx.drawImage(img, 0, 0, size, size);
                const data = ctx.getImageData(0, 0, size, size).data;
                const bins: { w: number; r: number; g: number; b: number }[] = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] < 128) continue;
                    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
                    if (s < 25 || l < 12 || l > 92) continue;
                    const bin = bins[Math.floor(h / 15) % 24];
                    const w = s / 100;
                    bin.w += w; bin.r += data[i] * w; bin.g += data[i + 1] * w; bin.b += data[i + 2] * w;
                }
                const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
                if (best.w < 3) { resolve(null); return; }
                resolve(toHex([Math.round(best.r / best.w), Math.round(best.g / best.w), Math.round(best.b / best.w)]));
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}
