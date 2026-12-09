// Next-load suggestion (double progression): when every set of the last session reached the top of the
// rep range, go up a little; otherwise keep the weight and add reps. Timed/distance work has no suggestion.

export type Suggestion =
    | { kind: 'increase'; from: number; to: number; reps: number }
    | { kind: 'keep'; weight: number; target: number }
    | { kind: 'decrease'; from: number; to: number; min: number };

const LOWER = /leg|glute|hamstring|quad|posterior|calves|calf|squat/i;

/** "8-12" -> [8, 12]; "5" -> [5, 5]; "10 each side" -> [10, 10]; "30 s", "1 km" -> null. */
export function repRange(reps: string): [number, number] | null {
    const s = String(reps || '').trim();
    if (!s || /\d\s*(s|sec|min|m|km)\b/i.test(s)) return null;
    const m = s.match(/^(\d+)\s*(?:-|–|to|a)\s*(\d+)/i) || s.match(/^(\d+)/);
    if (!m) return null;
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : lo;
    return lo > 0 && hi >= lo ? [lo, hi] : null;
}

function roundLoad(kg: number, light: boolean) {
    const step = light ? 1 : 2.5;
    return Math.round(kg / step) * step;
}

export function suggestNextLoad(previous: { weight_kg: number; reps: number }[], reps: string, muscleGroup = ''): Suggestion | null {
    const range = repRange(reps);
    const sets = previous.filter(s => Number(s.weight_kg) > 0);
    if (!range || !sets.length) return null;
    const [min, max] = range;
    const top = Math.max(...sets.map(s => Number(s.weight_kg)));
    const atTop = sets.filter(s => Number(s.weight_kg) === top);
    const light = top < 20; // dumbbells and light cables go up in smaller steps
    if (sets.every(s => s.reps >= max)) {
        const pct = LOWER.test(muscleGroup) ? 0.05 : 0.025;
        const to = Math.max(top + (light ? 1 : 2.5), roundLoad(top * (1 + pct), light));
        return { kind: 'increase', from: top, to, reps: max };
    }
    if (atTop.every(s => s.reps < min - 1)) {
        return { kind: 'decrease', from: top, to: Math.max(0, roundLoad(top * 0.9, light)), min };
    }
    return { kind: 'keep', weight: top, target: max };
}
