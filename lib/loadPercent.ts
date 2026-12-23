// Loads as a percentage of the client's best: estimated max (1RM) from any logged set,
// or the best weight actually lifted for a given number of reps.

export type LoggedSet = { weight_kg: number; reps: number; logged_at?: string };

/** Estimated 1-rep max (Epley). Most reliable with 1-12 reps; above 15 reps it is only a rough guide. */
export function estimate1RM(weight: number, reps: number) {
    if (!(weight > 0) || !(reps > 0)) return 0;
    return reps === 1 ? weight : weight * (1 + reps / 30);
}

/** Weight for a number of reps from the estimated max (inverse of Epley). */
export function weightForReps(oneRm: number, reps: number) {
    return reps <= 1 ? oneRm : oneRm / (1 + reps / 30);
}

/** Round to what can be loaded: 2.5 kg steps (1 kg for light loads). */
export function roundLoad(kg: number) {
    if (!(kg > 0)) return 0;
    const step = kg < 20 ? 1 : 2.5;
    return Math.round(kg / step) * step;
}

/** Best set by estimated max (sets of up to 15 reps count; higher reps estimate poorly). */
export function bestSet(sets: LoggedSet[]) {
    let best: (LoggedSet & { oneRm: number }) | null = null;
    for (const s of sets) {
        const w = Number(s.weight_kg), r = Number(s.reps);
        if (!(w > 0) || !(r > 0) || r > 15) continue;
        const oneRm = estimate1RM(w, r);
        if (!best || oneRm > best.oneRm) best = { ...s, weight_kg: w, reps: r, oneRm };
    }
    return best;
}

/** Heaviest weight lifted for each rep count (e.g. {5: 100, 8: 85}): "best with N reps" means N or more reps. */
export function bestByReps(sets: LoggedSet[]) {
    const raw = new Map<number, number>();
    for (const s of sets) {
        const w = Number(s.weight_kg), r = Number(s.reps);
        if (w > 0 && r > 0 && r <= 30) raw.set(r, Math.max(raw.get(r) || 0, w));
    }
    const counts = [...raw.keys()].sort((a, b) => a - b);
    const out: [number, number][] = [];
    for (const r of counts) out.push([r, Math.max(...counts.filter(c => c >= r).map(c => raw.get(c)!))]);
    return out;
}
