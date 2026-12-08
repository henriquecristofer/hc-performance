// Supersets: exercises of the same day with the same letter (A-H) are done back to back,
// resting only after the last one of the group.

export const SUPERSET_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

type Item = { id: string; superset_group?: string | null };

/** "A1", "A2"... for exercises in a superset (in list order); null for single exercises. */
export function supersetLabels<T extends Item>(items: T[]): Record<string, string | null> {
    const counts: Record<string, number> = {};
    const sizes: Record<string, number> = {};
    for (const it of items) if (it.superset_group) sizes[it.superset_group] = (sizes[it.superset_group] || 0) + 1;
    const out: Record<string, string | null> = {};
    for (const it of items) {
        const g = it.superset_group;
        if (!g || (sizes[g] || 0) < 2) { out[it.id] = null; continue; }
        counts[g] = (counts[g] || 0) + 1;
        out[it.id] = `${g}${counts[g]}`;
    }
    return out;
}

/** The other exercises done together with this one (same letter), in list order, including itself. */
export function supersetMembers<T extends Item>(items: T[], item: T): T[] {
    if (!item.superset_group) return [item];
    const members = items.filter(x => x.superset_group === item.superset_group);
    return members.length > 1 ? members : [item];
}
