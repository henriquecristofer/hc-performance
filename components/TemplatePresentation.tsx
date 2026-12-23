'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import ExerciseMedia from './ExerciseMedia';
import { useExerciseThumbs } from '@/lib/exerciseThumbs';
import { useFigure } from '@/lib/exercise3d';

type Ex = { id: string; exercise_id: string; sets: number; reps: string; rest_seconds: number | null; instructions: string | null };
type Day = { id: string; title: string; template_exercises: Ex[] };
export type PresentedTemplate = { id: string; slug?: string | null; name: string; level: string; days_per_week: number | null; duration_weeks: number | null; description: string | null; template_days: Day[] };

/** Simple copy for the featured 3x/week plans (by slug). */
export const FEATURED_PLANS: Record<string, { icon: string; tagline: string; points: string[]; week: string[] }> = {
    'hc-full-body-beginner': {
        icon: '🧍',
        tagline: 'The whole body in every workout. Ideal to start, or to come back after a break.',
        points: [
            'Each muscle is trained 3 times a week, in short sessions.',
            'Few exercises, learned well: technique first, then load.',
            'If you miss a day, nothing is left behind.'
        ],
        week: ['Mon', 'Wed', 'Fri']
    },
    'hc6-ulf-3': {
        icon: '🔥',
        tagline: 'Upper body, lower body and a full-body day in pairs. Strength and muscle with only 3 workouts.',
        points: [
            'Day 1: chest, back, shoulders and arms.',
            'Day 2: legs and glutes.',
            'Day 3: the whole body in pairs, done back to back.'
        ],
        week: ['Mon', 'Wed', 'Fri']
    },
    'hc3-ppl-3': {
        icon: '💪',
        tagline: 'One day to push, one to pull, one for legs. More volume for each muscle group.',
        points: [
            'Push: chest, shoulders and triceps.',
            'Pull: back and biceps.',
            'Legs: thighs, glutes and calves.'
        ],
        week: ['Mon', 'Wed', 'Fri']
    }
};

/** Coach shows a plan to a client: big, simple, one screen. */
export default function TemplatePresentation({ template, audience, onClose, onAssign }: { template: PresentedTemplate; audience?: string; onClose: () => void; onAssign: () => void }) {
    const { t, lang } = useT();
    const [names, setNames] = useState<Record<string, string>>({});
    const [openDay, setOpenDay] = useState(template.template_days[0]?.id || '');
    const info = template.slug ? FEATURED_PLANS[template.slug] : undefined;
    const [coachFigure] = useFigure();
    // Plans marked for women or men show that figure; others follow the coach's choice.
    const figure = audience === 'women' ? 'female' : audience === 'men' ? 'male' : coachFigure;
    const { thumbs } = useExerciseThumbs(template.template_days.flatMap(d => d.template_exercises.map(x => x.exercise_id)), true, figure);

    useEffect(() => {
        const ids = Array.from(new Set(template.template_days.flatMap(d => d.template_exercises.map(x => x.exercise_id))));
        if (!ids.length) return;
        let active = true;
        void (async () => {
            const db = supabase();
            let res = await db.from('exercises').select('id,name,name_pt').in('id', ids);
            if (res.error) res = await db.from('exercises').select('id,name').in('id', ids) as typeof res;
            if (!active) return;
            const map: Record<string, string> = {};
            for (const e of (res.data || []) as { id: string; name: string; name_pt?: string | null }[]) map[e.id] = (lang === 'pt' && e.name_pt) || e.name;
            setNames(map);
        })();
        return () => { active = false; };
    }, [template, lang]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    }, [onClose]);

    const days = template.template_days;
    const week = info?.week || [];

    return <div role="dialog" aria-modal="true" aria-label={template.name} className="fixed inset-0 z-50 overflow-y-auto bg-ink">
        <div className="mx-auto max-w-2xl space-y-6 px-5 py-6">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-widest text-teal-400">HC PERFORMANCE</p>
                <button className="btn2 text-sm" onClick={onClose}>✕ {t('Close')}</button>
            </div>

            <header className="space-y-3 text-center">
                {info && <p className="text-5xl" aria-hidden="true">{info.icon}</p>}
                <h2 className="text-3xl font-extrabold">{template.name}</h2>
                <div className="flex flex-wrap justify-center gap-2 text-sm">
                    {template.days_per_week && <span className="rounded-full bg-teal-500/15 px-3 py-1 text-teal-300">{t('{count}x per week', { count: template.days_per_week })}</span>}
                    <span className="rounded-full bg-slate-700 px-3 py-1">{t(template.level)}</span>
                    {template.duration_weeks && <span className="rounded-full bg-slate-700 px-3 py-1">{t('{count} weeks', { count: template.duration_weeks })}</span>}
                </div>
                <p className="text-lg text-slate-300">{info ? t(info.tagline) : template.description}</p>
            </header>

            {info && <section className="card space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t('How it works')}</h3>
                {info.points.map(p => <p key={p} className="flex gap-2"><span className="text-teal-300">✓</span><span>{t(p)}</span></p>)}
            </section>}

            {week.length === days.length && <section className="card space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t('Your week')}</h3>
                <div className="grid grid-cols-3 gap-2">
                    {days.map((d, i) => <button key={d.id} type="button" onClick={() => { setOpenDay(d.id); document.getElementById(`pd-${d.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                        className="rounded-xl border border-teal-500/40 bg-teal-500/10 p-3 text-center">
                        <p className="text-sm font-bold text-teal-200">{t(week[i])}</p>
                        <p className="mt-1 text-xs text-slate-300">{d.title}</p>
                    </button>)}
                </div>
                <p className="text-xs text-slate-400">{t('One day of rest between workouts. The days can change to fit your routine.')}</p>
            </section>}

            {days.map((d, i) => {
                const isOpen = openDay === d.id;
                return <section key={d.id} id={`pd-${d.id}`} className="card space-y-3 scroll-mt-4">
                    <button type="button" className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpenDay(isOpen ? '' : d.id)} aria-expanded={isOpen}>
                        <span>
                            <span className="block text-xs font-semibold uppercase tracking-wider text-teal-400">{t('Workout {n}', { n: i + 1 })}{week[i] ? ` · ${t(week[i])}` : ''}</span>
                            <span className="text-xl font-bold">{d.title}</span>
                            <span className="block text-sm text-slate-400">{t('{count} exercises', { count: d.template_exercises.length })}</span>
                        </span>
                        <span aria-hidden="true" className="text-xl">{isOpen ? '▲' : '▼'}</span>
                    </button>
                    {isOpen && <ol className="space-y-2">
                        {d.template_exercises.map((x, j) => <li key={x.id} className="space-y-2 rounded-xl bg-slate-800 p-3">
                            <div className="flex items-start justify-between gap-3">
                                {thumbs[x.exercise_id] && <img src={thumbs[x.exercise_id]} alt="" className="h-16 w-20 shrink-0 rounded-lg bg-white object-contain" />}
                                <p className="flex-1 font-semibold">{j + 1}. {names[x.exercise_id] || t('Exercise')}</p>
                                <p className="shrink-0 text-end"><span dir="ltr" className="font-bold text-teal-300">{x.sets} × {x.reps}</span>
                                    {x.rest_seconds ? <span className="block text-xs text-slate-400">{t('{seconds}s rest', { seconds: x.rest_seconds })}</span> : null}</p>
                            </div>
                            <ExerciseMedia exerciseId={x.exercise_id} />
                        </li>)}
                    </ol>}
                </section>;
            })}

            <section className="card space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t('How to progress')}</h3>
                <p className="flex gap-2"><span className="text-teal-300">1.</span><span>{t('Choose a weight that leaves 2-3 reps in reserve at the end of each set.')}</span></p>
                <p className="flex gap-2"><span className="text-teal-300">2.</span><span>{t('When you complete all reps on every set with good technique, go up a little in weight.')}</span></p>
                <p className="flex gap-2"><span className="text-teal-300">3.</span><span>{t('Log every workout in the app: you will see your progress each week.')}</span></p>
            </section>

            <div className="flex flex-wrap gap-2 pb-6">
                <button className="btn flex-1" onClick={onAssign}>{t('Assign to a client')}</button>
                <a className="btn2" href={`/print?template=${template.id}`} target="_blank" rel="noopener noreferrer">📄 {t('Export PDF')}</a>
            </div>
        </div>
    </div>;
}
