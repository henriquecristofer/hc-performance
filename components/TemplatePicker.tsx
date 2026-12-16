'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTemplatePrefs, matchesAudience, type Audience } from '@/lib/templatePrefs';
import { supersetLabels } from '@/lib/superset';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { GOALS, AudienceFilter, AudienceBadge } from './WorkoutLibrary';
import { LEVELS, loadClientTraining } from './ClientLevel';

type Tpl = {
    id: string;
    trainer_id: string | null;
    name: string;
    goal: string;
    level: string;
    days_per_week: number | null;
    duration_weeks: number | null;
    description: string | null;
    name_pt?: string | null;
    description_pt?: string | null;
    audience?: string | null;
    template_days: { id: string; title: string; title_pt?: string | null; position: number;
        template_exercises: { id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; superset_group: string | null }[] }[];
};

/** Pick a ready-made workout from the library without leaving the client's Program tab. */
export default function TemplatePicker({ clientId, clientName, onApplied }: { clientId: string; clientName: string; onApplied: () => void }) {
    const { t, lang } = useT();
    const [open, setOpen] = useState(false);
    const [rawTemplates, setTemplates] = useState<Tpl[] | null>(null);
    const [names, setNames] = useState<Record<string, string>>({});
    const [preview, setPreview] = useState('');
    const [showHidden, setShowHidden] = useState(false);
    const { toggle: togglePref, isFav, isHidden, audienceOf } = useTemplatePrefs();
    const [audience, setAudienceFilter] = useState<'' | Audience>('');
    // Portuguese names and day titles when the app is in Portuguese; days and exercises in order.
    const templates = useMemo(() => rawTemplates && rawTemplates.map(x => ({
        ...x,
        name_en: x.name,
        name: (lang === 'pt' && x.name_pt) || x.name,
        description: (lang === 'pt' && x.description_pt) || x.description,
        template_days: [...x.template_days].sort((a, b) => a.position - b.position).map(d => ({
            ...d, title: (lang === 'pt' && d.title_pt) || d.title,
            template_exercises: [...(d.template_exercises || [])].sort((a, b) => a.position - b.position)
        }))
    })), [rawTemplates, lang]);
    const [goal, setGoal] = useState('');
    const [days, setDays] = useState('');
    const [level, setLevel] = useState('Intermediate');
    const [busy, setBusy] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (!open) return;
        void loadClientTraining(clientId).then(v => {
            setLevel(v.level || 'Intermediate');
            if (v.days_per_week && v.days_per_week >= 2 && v.days_per_week <= 6) setDays(String(v.days_per_week));
        });
        if (templates) return;
        void supabase().from('workout_templates')
            .select('id,trainer_id,name,goal,level,days_per_week,duration_weeks,description,name_pt,description_pt,audience,template_days(id,title,title_pt,position,template_exercises(id,exercise_id,position,sets,reps,rest_seconds,superset_group))')
            .order('name')
            .then(async ({ data, error }) => {
                if (error) setMessage(error.message);
                const list = (data || []) as unknown as Tpl[];
                setTemplates(list);
                const ids = Array.from(new Set(list.flatMap(x => x.template_days.flatMap(d => (d.template_exercises || []).map(e => e.exercise_id)))));
                if (ids.length) {
                    const { data: ex } = await supabase().from('exercises').select('id,name').in('id', ids);
                    setNames(Object.fromEntries(((ex || []) as { id: string; name: string }[]).map(e => [e.id, e.name])));
                }
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, clientId]);

    async function use(tpl: Tpl & { name_en?: string }) {
        setBusy(tpl.id);
        setMessage('');
        const { error } = await supabase().rpc('apply_workout_template', { p_template: tpl.id, p_client: clientId, p_name: tpl.name_en || tpl.name, p_level: level });
        setBusy('');
        if (error) { setMessage(error.message); return; }
        setMessage(t('"{program}" added to {name}\'s programs. You can edit it below.', { program: tpl.name, name: clientName || t('this client') }));
        setOpen(false);
        onApplied();
    }

    const hiddenCount = (templates || []).filter(tpl => isHidden(tpl.id)).length;
    const visible = (templates || []).filter(tpl =>
        (showHidden || !isHidden(tpl.id)) &&
        matchesAudience(audienceOf(tpl), audience) &&
        (!goal || tpl.goal === goal) && (!days || tpl.days_per_week === Number(days)))
        .sort((a, b) => Number(isFav(b.id)) - Number(isFav(a.id)) || a.name.localeCompare(b.name));

    if (!open) return <div className="space-y-2">
        <button className="btn w-full sm:w-auto" onClick={() => setOpen(true)}>📚 {t('Choose a ready-made workout')}</button>
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </div>;

    return <div className="space-y-3 rounded-xl border border-teal-500/40 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">📚 {t('Ready-made workouts')}</h3>
            <button className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
        </div>

        <AudienceFilter value={audience} onChange={setAudienceFilter} />
        <div className="grid gap-2 sm:grid-cols-3">
            <select value={goal} onChange={e => setGoal(e.target.value)}>
                <option value="">{t('All goals')}</option>
                {GOALS.map(g => <option key={g} value={g}>{t(g)}</option>)}
            </select>
            <select value={days} onChange={e => setDays(e.target.value)}>
                <option value="">{t('Any days per week')}</option>
                {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{t('{count} days/week', { count: n })}</option>)}
            </select>
            <select value={level} onChange={e => setLevel(e.target.value)} aria-label={t('Adjust to level')}>
                {LEVELS.map(l => <option key={l} value={l}>{t('Adjust to level')}: {t(l)}</option>)}
            </select>
        </div>

        {hiddenCount > 0 && <label className="flex items-center gap-2 text-sm text-slate-400"><input type="checkbox" className="!w-auto" checked={showHidden} onChange={e => setShowHidden(e.target.checked)} /> {t('Show hidden templates ({count})', { count: hiddenCount })}</label>}
        {templates === null && <p className="muted">{t('Loading templates...')}</p>}
        {templates !== null && !visible.length && <p className="muted">{t('No templates found.')}</p>}
        {message && <p role="status" className="text-sm text-amber-200">{message}</p>}

        <div className="grid gap-2 md:grid-cols-2">
            {visible.map(tpl => <div key={tpl.id} className={`space-y-2 rounded-xl border bg-slate-800 p-3 ${isFav(tpl.id) ? 'border-teal-500/60' : 'border-slate-700'} ${preview === tpl.id ? 'md:col-span-2' : ''}`}>
                <div>
                    <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold">{tpl.name}</p>
                        <button type="button" className="shrink-0 text-lg leading-none" aria-label={isFav(tpl.id) ? t('Remove from favorites') : t('Add to favorites')} aria-pressed={isFav(tpl.id)} onClick={() => void togglePref(tpl.id, 'favorite')}>{isFav(tpl.id) ? '⭐' : '☆'}</button>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-xs text-slate-300">
                        <span className="rounded-full bg-slate-700 px-2 py-0.5">{t(tpl.goal)}</span>
                        <span className="rounded-full bg-slate-700 px-2 py-0.5">{t(tpl.level)}</span>
                        {tpl.days_per_week && <span className="rounded-full bg-slate-700 px-2 py-0.5">{t('{count}x/week', { count: tpl.days_per_week })}</span>}
                        <AudienceBadge audience={audienceOf(tpl)} />
                        {tpl.trainer_id && <span className="rounded-full bg-teal-400/20 px-2 py-0.5 text-teal-200">{t('My template')}</span>}
                    </div>
                </div>
                <p className="text-xs text-slate-400">{tpl.template_days.map(d => d.title).join(' · ')}</p>
                {preview === tpl.id && <div className="space-y-3 rounded-lg bg-slate-900 p-3">
                    {tpl.description && <p className="text-xs text-slate-300 whitespace-pre-wrap">{tpl.description}</p>}
                    {tpl.template_days.map(d => { const labels = supersetLabels(d.template_exercises); return <div key={d.id}>
                        <p className="text-sm font-bold text-teal-300">{d.title}</p>
                        <ol className="mt-1 space-y-0.5 text-sm">
                            {d.template_exercises.map((x, i) => <li key={x.id} className="flex justify-between gap-3 border-b border-slate-800 py-1">
                                <span>{labels[x.id] ? <span className="me-1 rounded bg-teal-500/20 px-1 text-xs font-bold text-teal-200">{labels[x.id]}</span> : <span className="text-slate-500">{i + 1}. </span>}{names[x.exercise_id] || t('Exercise')}</span>
                                <span dir="ltr" className="shrink-0 text-slate-400">{x.sets} × {x.reps}{x.rest_seconds ? ` · ${x.rest_seconds}s` : ''}</span>
                            </li>)}
                        </ol>
                    </div>; })}
                </div>}
                <div className="grid grid-cols-2 gap-2">
                    <button className="btn2 text-sm" onClick={() => setPreview(p => p === tpl.id ? '' : tpl.id)}>{preview === tpl.id ? `▲ ${t('Hide exercises')}` : `👁 ${t('See exercises')}`}</button>
                    <button className="btn2 text-sm" disabled={!!busy} onClick={() => void use(tpl)}>
                        {busy === tpl.id ? t('Please wait...') : `+ ${t('Use this workout')}`}
                    </button>
                </div>
                <button type="button" className="text-xs text-slate-500 underline" onClick={() => void togglePref(tpl.id, 'hidden')}>{isHidden(tpl.id) ? t('Show in the list') : t('Hide from the list')}</button>
            </div>)}
        </div>
    </div>;
}
