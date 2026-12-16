'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type QExercise = { exercise_id: string; name: string; name_pt: string | null; sets: number; reps: string; superset: string | null };
type QDay = { id: string; title: string; title_pt: string | null; exercises: QExercise[] };
type QGroup = { id: string; name: string; name_pt: string | null; description: string | null; description_pt: string | null; days: QDay[] };

// Client page: pick a ready-made session (Push/Pull/Legs, Upper/Lower, Arms...) when not following the coach's plan.
export default function QuickWorkout({ onStart }: { onStart: (programId: string, dayId: string) => void | Promise<void> }) {
    const { t, lang } = useT();
    const pt = lang === 'pt';
    const [groups, setGroups] = useState<QGroup[] | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        void (async () => {
            const { data, error: e } = await supabase().rpc('quick_workout_options');
            if (e) { setError(e.message); setGroups([]); return; }
            const list = (data || []) as QGroup[];
            setGroups(list);
            if (list[0]) setOpen(list[0].id);
        })();
    }, []);

    async function start(day: QDay) {
        setBusy(day.id); setError('');
        const { data, error: e } = await supabase().rpc('start_quick_workout', { p_day: day.id, p_lang: pt ? 'pt' : 'en' });
        if (e) { setError(e.message); setBusy(null); return; }
        const r = data as { program_id: string; day_id: string };
        await onStart(r.program_id, r.day_id);
        setBusy(null);
    }

    const name = (g: QGroup) => (pt && g.name_pt) || g.name;
    const desc = (g: QGroup) => (pt && g.description_pt) || g.description;
    const title = (d: QDay) => (pt && d.title_pt) || d.title;
    const exName = (x: QExercise) => (pt && x.name_pt) || x.name;

    return (
        <div className="space-y-4">
            <section className="card">
                <h2 className="text-xl font-bold">⚡ {t('Quick workout')}</h2>
                <p className="muted mt-1">{t('Not following your plan today? Pick a ready-made workout and train now. Your sets are saved in "Quick workouts" and your coach can see them.')}</p>
            </section>
            {error && <p className="rounded-lg border border-red-500/50 p-3 text-sm text-red-400">{error}</p>}
            {groups === null && <p className="muted">{t('Loading...')}</p>}
            {groups && !groups.length && !error && <p className="muted">{t('No quick workouts available yet.')}</p>}
            {groups?.map(g => (
                <section key={g.id} className="card">
                    <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === g.id ? null : g.id)}>
                        <span>
                            <span className="block text-lg font-bold text-teal-400">{name(g).replace(/^(Quick|Rápido):\s*/, '')}</span>
                            {desc(g) && <span className="muted block text-sm">{desc(g)}</span>}
                        </span>
                        <span className="ml-3 text-xl">{open === g.id ? '−' : '+'}</span>
                    </button>
                    {open === g.id && <div className="mt-3 space-y-3">
                        {g.days.map(d => (
                            <div key={d.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                                <p className="font-semibold">{title(d)}</p>
                                <ul className="mt-2 space-y-1 text-sm">
                                    {d.exercises.map((x, i) => (
                                        <li key={i} className="flex justify-between gap-2">
                                            <span>{x.superset && <span className="mr-1 rounded bg-teal-500/20 px-1 text-xs text-teal-300">{x.superset}</span>}{exName(x)}</span>
                                            <span className="muted shrink-0">{x.sets} × {x.reps}</span>
                                        </li>
                                    ))}
                                </ul>
                                <button className="btn mt-3 w-full" disabled={busy !== null} onClick={() => void start(d)}>
                                    {busy === d.id ? t('Starting...') : `▶ ${t('Start this workout')}`}
                                </button>
                            </div>
                        ))}
                    </div>}
                </section>
            ))}
        </div>
    );
}
