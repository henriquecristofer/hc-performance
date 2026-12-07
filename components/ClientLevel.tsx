'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type Level = typeof LEVELS[number];
export type Training = { level: Level | null; days_per_week: number | null };

/** The coach's settings for one client: level and training days per week. */
export async function loadClientTraining(clientId: string): Promise<Training> {
    const db = supabase();
    const { data: { user } } = await db.auth.getUser();
    if (!user || !clientId) return { level: null, days_per_week: null };
    const { data } = await db.from('trainer_clients').select('level,days_per_week')
        .eq('trainer_id', user.id).eq('client_id', clientId).maybeSingle();
    return { level: (data?.level as Level | null) ?? null, days_per_week: data?.days_per_week ?? null };
}

/** Level and days per week, shown at the top of the client's Program tab. */
export default function ClientLevel({ clientId, onChanged }: { clientId: string; onChanged?: (value: Training) => void }) {
    const { t } = useT();
    const [value, setValue] = useState<Training>({ level: null, days_per_week: null });
    const [saved, setSaved] = useState('');
    const [error, setError] = useState('');

    useEffect(() => { void loadClientTraining(clientId).then(setValue); }, [clientId]);

    async function save(next: Training) {
        setValue(next);
        setSaved(''); setError('');
        const { error: e } = await supabase().rpc('set_client_training', { p_client: clientId, p_level: next.level, p_days: next.days_per_week });
        if (e) { setError(e.message); return; }
        setSaved(t('Saved'));
        onChanged?.(next);
    }

    return <section className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{t('Client level')}</h2>
            {saved && <span className="text-xs text-green-300">✓ {saved}</span>}
        </div>
        <div className="grid grid-cols-3 gap-2">
            {LEVELS.map(l => <button key={l} type="button" aria-pressed={value.level === l} onClick={() => void save({ ...value, level: l })}
                className={`rounded-xl border px-2 py-2.5 text-sm font-semibold ${value.level === l ? 'border-teal-400 bg-teal-400/15 text-teal-200' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>
                {t(l)}
            </button>)}
        </div>
        <div>
            <p className="label">{t('Training days per week')}</p>
            <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map(n => <button key={n} type="button" aria-pressed={value.days_per_week === n} onClick={() => void save({ ...value, days_per_week: n })}
                    className={`h-10 w-10 rounded-full border text-sm font-bold ${value.days_per_week === n ? 'border-teal-400 bg-teal-400 text-slate-950' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>
                    {n}
                </button>)}
            </div>
        </div>
        <p className="muted text-xs">{t('Programs from the Workout Library are adjusted to this level: beginners get easier exercise variations, fewer sets and more rest; advanced clients get harder variations and extra sets.')}</p>
        {error && <p className="text-sm text-amber-300">{error}</p>}
    </section>;
}
