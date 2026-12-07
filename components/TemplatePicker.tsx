'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { GOALS } from './WorkoutLibrary';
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
    template_days: { title: string; position: number }[];
};

/** Pick a ready-made workout from the library without leaving the client's Program tab. */
export default function TemplatePicker({ clientId, clientName, onApplied }: { clientId: string; clientName: string; onApplied: () => void }) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const [templates, setTemplates] = useState<Tpl[] | null>(null);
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
            .select('id,trainer_id,name,goal,level,days_per_week,duration_weeks,description,template_days(title,position)')
            .order('name')
            .then(({ data, error }) => {
                if (error) setMessage(error.message);
                setTemplates((data || []) as Tpl[]);
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, clientId]);

    async function use(tpl: Tpl) {
        setBusy(tpl.id);
        setMessage('');
        const { error } = await supabase().rpc('apply_workout_template', { p_template: tpl.id, p_client: clientId, p_name: tpl.name, p_level: level });
        setBusy('');
        if (error) { setMessage(error.message); return; }
        setMessage(t('"{program}" added to {name}\'s programs. You can edit it below.', { program: tpl.name, name: clientName || t('this client') }));
        setOpen(false);
        onApplied();
    }

    const visible = (templates || []).filter(tpl =>
        (!goal || tpl.goal === goal) && (!days || tpl.days_per_week === Number(days)));

    if (!open) return <div className="space-y-2">
        <button className="btn w-full sm:w-auto" onClick={() => setOpen(true)}>📚 {t('Choose a ready-made workout')}</button>
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </div>;

    return <div className="space-y-3 rounded-xl border border-teal-500/40 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">📚 {t('Ready-made workouts')}</h3>
            <button className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
        </div>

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

        {templates === null && <p className="muted">{t('Loading templates...')}</p>}
        {templates !== null && !visible.length && <p className="muted">{t('No templates found.')}</p>}
        {message && <p role="status" className="text-sm text-amber-200">{message}</p>}

        <div className="grid gap-2 md:grid-cols-2">
            {visible.map(tpl => <div key={tpl.id} className="space-y-2 rounded-xl border border-slate-700 bg-slate-800 p-3">
                <div>
                    <p className="font-semibold">{tpl.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1 text-xs text-slate-300">
                        <span className="rounded-full bg-slate-700 px-2 py-0.5">{t(tpl.goal)}</span>
                        <span className="rounded-full bg-slate-700 px-2 py-0.5">{t(tpl.level)}</span>
                        {tpl.days_per_week && <span className="rounded-full bg-slate-700 px-2 py-0.5">{t('{count}x/week', { count: tpl.days_per_week })}</span>}
                        {tpl.trainer_id && <span className="rounded-full bg-teal-400/20 px-2 py-0.5 text-teal-200">{t('My template')}</span>}
                    </div>
                </div>
                <p className="text-xs text-slate-400">{[...tpl.template_days].sort((a, b) => a.position - b.position).map(d => d.title).join(' · ')}</p>
                <button className="btn2 w-full text-sm" disabled={!!busy} onClick={() => void use(tpl)}>
                    {busy === tpl.id ? t('Please wait...') : `+ ${t('Use this workout')}`}
                </button>
            </div>)}
        </div>
    </div>;
}
