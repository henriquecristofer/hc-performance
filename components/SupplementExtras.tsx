'use client';

import { useT } from '@/lib/i18n';
import type { Lang3 } from '@/lib/foods';
import { GOAL_INFO, SLOT_INFO, type Supplement, type SuppGoal } from '@/lib/supplements';

function useL() {
    const { lang } = useT();
    return (x: Lang3) => x[lang as keyof Lang3] || x.en;
}

/** Small coloured tags: what the supplement helps with. */
export function GoalTags({ goals }: { goals?: SuppGoal[] }) {
    const L = useL();
    if (!goals?.length) return null;
    return <span className="inline-flex flex-wrap gap-1">
        {goals.map(g => <span key={g} className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${GOAL_INFO[g].style}`}>{GOAL_INFO[g].icon} {L(GOAL_INFO[g].label)}</span>)}
    </span>;
}

/** Which supplements go at each moment of the day. Supplements without a moment are left out. */
export function routineOf(list: Supplement[]) {
    return SLOT_INFO
        .map(slot => ({ slot, items: list.filter(s => s.slots?.includes(slot.id)) }))
        .filter(r => r.items.length);
}

/** Daily routine table for the screen. */
export function DailyRoutine({ list, title }: { list: Supplement[]; title?: string }) {
    const { t } = useT();
    const L = useL();
    const rows = routineOf(list);
    if (!rows.length) return null;
    return <div className="space-y-2">
        <p className="font-semibold">🗓️ {title || t('Daily routine')}</p>
        <div className="overflow-hidden rounded-xl border border-slate-700">
            {rows.map(({ slot, items }) => <div key={slot.id} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3 border-b border-slate-700 px-3 py-2 text-sm last:border-0 sm:grid-cols-[14rem_1fr]">
                <span className="font-semibold">{slot.icon} {L(slot.label)}</span>
                <span className="text-slate-300">{items.map(s => `${s.emoji} ${L(s.name)}`).join(' · ')}</span>
            </div>)}
        </div>
    </div>;
}
