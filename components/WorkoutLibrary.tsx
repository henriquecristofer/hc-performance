'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { loadClientTraining } from './ClientLevel';
import ProgramImport from './ProgramImport';
import TemplatePresentation, { FEATURED_PLANS } from './TemplatePresentation';
import { useTemplatePrefs, matchesAudience, type Audience } from '@/lib/templatePrefs';
import { supersetLabels } from '@/lib/superset';

export const GOALS = ['Hypertrophy', 'Strength', 'Fat Loss', 'HIIT', 'HYROX', 'CrossFit', 'Running', 'Endurance', 'Mobility', 'General Fitness', 'Travel', 'Ramadan', 'Sport', 'Longevity', 'Recovery'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
/** Men / women / unisex marks for templates: icon and label (translated with t). */
export const AUDIENCES: { id: Audience; icon: string; label: string }[] = [
    { id: 'men', icon: '♂', label: 'Men' },
    { id: 'women', icon: '♀', label: 'Women' },
    { id: 'all', icon: '⚥', label: 'Unisex' }
];

/** Filter buttons: All / Men / Women / Unisex. */
export function AudienceFilter({ value, onChange }: { value: '' | Audience; onChange: (v: '' | Audience) => void }) {
    const { t } = useT();
    const btn = (on: boolean) => `rounded-full border px-4 py-1.5 text-sm ${on ? 'border-teal-400 bg-teal-500/20 text-teal-300' : 'border-slate-700 text-slate-300'}`;
    return <div className="flex flex-wrap gap-2" role="group" aria-label={t('Men / women')}>
        <button type="button" className={btn(!value)} aria-pressed={!value} onClick={() => onChange('')}>{t('All')}</button>
        {AUDIENCES.map(a => <button key={a.id} type="button" className={btn(value === a.id)} aria-pressed={value === a.id} onClick={() => onChange(a.id)}>{a.icon} {t(a.label)}</button>)}
    </div>;
}

/** Small badge on a template card (nothing for unisex). */
export function AudienceBadge({ audience }: { audience: Audience }) {
    const { t } = useT();
    if (audience === 'all') return null;
    const a = AUDIENCES.find(x => x.id === audience)!;
    return <span className={`rounded-full px-2 py-1 ${audience === 'women' ? 'bg-pink-500/15 text-pink-300' : 'bg-sky-500/15 text-sky-300'}`}>{a.icon} {t(a.label)}</span>;
}

type TemplateExercise = {
    id: string;
    exercise_id: string;
    position: number;
    sets: number;
    reps: string;
    rest_seconds: number | null;
    instructions: string | null;
    superset_group?: string | null;
};

type TemplateDay = {
    id: string;
    title: string;
    title_pt?: string | null;
    position: number;
    template_exercises: TemplateExercise[];
};

type Template = {
    id: string;
    slug?: string | null;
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
    /** Original (English) name, used for the client's program. */
    name_en?: string;
    template_days: TemplateDay[];
};

type Student = { id: string; full_name: string };
type Exercise = { id: string; name: string };

function errorMessage(error: unknown, fallback: string) {
    return (error as { message?: string } | null)?.message || fallback;
}

function sortTemplate(t: Template): Template {
    return {
        ...t,
        template_days: (t.template_days || [])
            .slice()
            .sort((a, b) => a.position - b.position)
            .map(d => ({ ...d, template_exercises: (d.template_exercises || []).slice().sort((a, b) => a.position - b.position) }))
    };
}

export default function WorkoutLibrary({
    students,
    exercises,
    initialClientId,
    onApplied
}: {
    students: Student[];
    exercises: Exercise[];
    initialClientId: string;
    onApplied: (clientId: string) => void;
}) {
    const { t, lang } = useT();
    const [userId, setUserId] = useState('');
    const [rawTemplates, setTemplates] = useState<Template[]>([]);
    // Portuguese names, descriptions and day titles when the app is in Portuguese.
    const templates = useMemo(() => {
        const pt = lang === 'pt';
        return rawTemplates.map(x => ({
            ...x,
            name_en: x.name,
            name: (pt && x.name_pt) || x.name,
            description: (pt && x.description_pt) || x.description,
            template_days: x.template_days.map(d => ({ ...d, title: (pt && d.title_pt) || d.title }))
        })).sort((a, b) => a.name.localeCompare(b.name));
    }, [rawTemplates, lang]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [source, setSource] = useState<'hc' | 'mine'>('hc');
    const [goal, setGoal] = useState('');
    const [levelFilter, setLevelFilter] = useState('');
    const [daysFilter, setDaysFilter] = useState('');
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState('');
    const [presentingId, setPresentingId] = useState('');
    const [extraNames, setExtraNames] = useState<Record<string, string>>({});
    const { toggle: togglePref, isFav, isHidden, setAudience, audienceOf } = useTemplatePrefs();
    const [audienceFilter, setAudienceFilter] = useState<'' | Audience>('');
    const [showHidden, setShowHidden] = useState(false);

    // Apply form
    const [applyClient, setApplyClient] = useState(initialClientId);
    const [programName, setProgramName] = useState('');
    const [applyLevel, setApplyLevel] = useState('Intermediate');
    const [clientDays, setClientDays] = useState<number | null>(null);

    // Use the client's level by default.
    useEffect(() => {
        if (!applyClient) return;
        void loadClientTraining(applyClient).then(v => { setApplyLevel(v.level || 'Intermediate'); setClientDays(v.days_per_week); });
    }, [applyClient]);

    // Editing (own templates)
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({ name: '', goal: 'General Fitness', level: 'Intermediate', days: '', weeks: '', description: '' });
    const [newDay, setNewDay] = useState('');
    const [addTo, setAddTo] = useState('');
    const [item, setItem] = useState({ exercise: '', sets: 3, reps: '10', rest: 90, instructions: '' });

    async function load(selectAfter?: string) {
        setLoading(true);
        try {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            setUserId(user?.id || '');
            const { data, error } = await db
                .from('workout_templates')
                .select('id,slug,trainer_id,name,goal,level,days_per_week,duration_weeks,description,name_pt,description_pt,audience,template_days(id,title,title_pt,position,template_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group))')
                .order('name');
            if (error) throw error;
            const list = ((data || []) as unknown as Template[]).map(sortTemplate);
            setTemplates(list);

            // Names for exercises that are not in the dashboard list (e.g. shared exercises added by the seed).
            const known = new Set(exercises.map(e => e.id));
            const missing = Array.from(new Set(list.flatMap(t => t.template_days.flatMap(d => d.template_exercises.map(x => x.exercise_id))))).filter(id => !known.has(id));
            if (missing.length) {
                const { data: names } = await db.from('exercises').select('id,name').in('id', missing);
                const map: Record<string, string> = {};
                for (const n of names || []) map[n.id] = n.name;
                setExtraNames(map);
            }
            if (selectAfter !== undefined) setSelectedId(selectAfter);
        } catch (error) {
            setMessage(errorMessage(error, t('Unable to load the workout library.')));
        } finally {
            setLoading(false);
        }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, []);
    useEffect(() => { if (!applyClient && students[0]) setApplyClient(students[0].id); }, [students, applyClient]);

    const exerciseName = (id: string) => exercises.find(e => e.id === id)?.name || extraNames[id] || t('Exercise');
    const selected = templates.find(t => t.id === selectedId) || null;
    const presenting = templates.find(t => t.id === presentingId) || null;
    const featured = Object.keys(FEATURED_PLANS).map(slug => templates.find(x => x.slug === slug)).filter((x): x is NonNullable<typeof x> => !!x);
    const presentation = presenting && <TemplatePresentation template={presenting} audience={audienceOf(presenting)} onClose={() => setPresentingId('')}
        onAssign={() => { const id = presenting.id; setPresentingId(''); setSelectedId(id); setTimeout(() => document.getElementById('assign-card')?.scrollIntoView({ behavior: 'smooth' }), 150); }} />;
    const isOwn = (t: Template) => t.trainer_id !== null && t.trainer_id === userId;

    const hiddenCount = templates.filter(t => (source === 'hc' ? t.trainer_id === null : isOwn(t)) && isHidden(t.id)).length;
    const visible = templates.filter(t =>
        (source === 'hc' ? t.trainer_id === null : isOwn(t)) &&
        (showHidden || !isHidden(t.id)) &&
        (!goal || t.goal === goal) &&
        (!levelFilter || t.level === levelFilter) &&
        matchesAudience(audienceOf(t), audienceFilter) &&
        (!daysFilter || t.days_per_week === Number(daysFilter)) &&
        (!search || t.name.toLowerCase().includes(search.toLowerCase()))
    ).sort((a, b) => Number(isFav(b.id)) - Number(isFav(a.id)));

    async function run(action: () => Promise<void>, success?: string) {
        setBusy(true);
        setMessage('');
        try {
            await action();
            if (success) setMessage(success);
        } catch (error) {
            setMessage(errorMessage(error, t('Something went wrong. Try again.')));
        } finally {
            setBusy(false);
        }
    }

    function open(t: Template) {
        setSelectedId(t.id);
        setProgramName(t.name_en || t.name);
        setEditing(false);
        setMessage('');
        setAddTo(t.template_days[0]?.id || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function startEdit(t: Template) {
        setForm({
            name: t.name,
            goal: t.goal,
            level: t.level,
            days: t.days_per_week ? String(t.days_per_week) : '',
            weeks: t.duration_weeks ? String(t.duration_weeks) : '',
            description: t.description || ''
        });
        setAddTo(t.template_days[0]?.id || '');
        setEditing(true);
    }

    const applyAction = () => run(async () => {
        if (!selected || !applyClient) return;
        const { error } = await supabase().rpc('apply_workout_template', { p_template: selected.id, p_client: applyClient, p_name: programName, p_level: applyLevel });
        if (error) throw error;
        const who = students.find(s => s.id === applyClient)?.full_name || t('this client');
        if (window.confirm(t('Program "{program}" created for {name}. Open it to review and adjust?', { program: programName || selected.name, name: who }))) {
            onApplied(applyClient);
        }
    }, t('Program created.'));

    const duplicateAction = () => run(async () => {
        if (!selected) return;
        const { data, error } = await supabase().rpc('duplicate_workout_template', { p_template: selected.id });
        if (error) throw error;
        // The copy keeps the men/women mark.
        if (audienceOf(selected) !== 'all') await setAudience(String(data), audienceOf(selected));
        setSource('mine');
        await load(String(data));
        setEditing(false);
    }, t('Copy created in My templates. You can now edit it.'));

    const createBlank = () => run(async () => {
        const { data, error } = await supabase().from('workout_templates')
            .insert({ trainer_id: userId, name: 'New template', goal: 'General Fitness', level: 'Intermediate' })
            .select('id').single();
        if (error) throw error;
        setSource('mine');
        await load(data.id);
        const created = { id: data.id, trainer_id: userId, name: 'New template', goal: 'General Fitness', level: 'Intermediate', days_per_week: null, duration_weeks: null, description: null, template_days: [] };
        startEdit(created);
    });

    const saveDetails = () => run(async () => {
        if (!selected) return;
        const days = form.days ? Math.min(7, Math.max(1, Number(form.days))) : null;
        const weeks = form.weeks ? Math.min(52, Math.max(1, Number(form.weeks))) : null;
        const { error } = await supabase().from('workout_templates').update({
            name: form.name.trim() || t('Untitled template'),
            goal: form.goal,
            level: form.level,
            days_per_week: days,
            duration_weeks: weeks,
            description: form.description.trim() || null,
            name_pt: null,
            description_pt: null
        }).eq('id', selected.id);
        if (error) throw error;
        await load();
    }, t('Template saved.'));

    const deleteTemplate = () => run(async () => {
        if (!selected || !window.confirm(t('Delete template "{name}"? Programs already created from it are not affected.', { name: selected.name }))) return;
        const { error } = await supabase().from('workout_templates').delete().eq('id', selected.id);
        if (error) throw error;
        await load('');
        setEditing(false);
    });

    const addDay = () => run(async () => {
        if (!selected || !newDay.trim()) return;
        const position = Math.max(0, ...selected.template_days.map(d => d.position)) + 1;
        const { data, error } = await supabase().from('template_days').insert({ template_id: selected.id, title: newDay.trim(), position }).select('id').single();
        if (error) throw error;
        setNewDay('');
        setAddTo(data.id);
        await load();
    });

    const removeDay = (day: TemplateDay) => run(async () => {
        if (!window.confirm(t('Remove "{name}" and its exercises?', { name: day.title }))) return;
        const { error } = await supabase().from('template_days').delete().eq('id', day.id);
        if (error) throw error;
        await load();
    });

    const addItem = () => run(async () => {
        if (!selected || !addTo || !item.exercise) return;
        const day = selected.template_days.find(d => d.id === addTo);
        const position = Math.max(0, ...(day?.template_exercises || []).map(x => x.position)) + 1;
        const { error } = await supabase().from('template_exercises').insert({
            template_day_id: addTo,
            exercise_id: item.exercise,
            position,
            sets: Math.min(20, Math.max(1, item.sets)),
            reps: item.reps.trim() || '10',
            rest_seconds: Math.max(0, item.rest),
            instructions: item.instructions.trim() || null
        });
        if (error) throw error;
        setItem(i => ({ ...i, exercise: '', instructions: '' }));
        await load();
    });

    const removeItem = (x: TemplateExercise) => run(async () => {
        const { error } = await supabase().from('template_exercises').delete().eq('id', x.id);
        if (error) throw error;
        await load();
    });

    const field = 'label';

    // ---------------------------------------------------------------
    // Detail view
    // ---------------------------------------------------------------
    if (selected) {
        const own = isOwn(selected);
        return (
            <section className="space-y-4">
                {presentation}
                <button className="btn2" onClick={() => { setSelectedId(''); setEditing(false); setMessage(''); }}><span className="inline-block rtl:rotate-180">←</span> {t('Back to library')}</button>

                <div className="card space-y-3">
                    <p className="text-xs text-teal-400 font-semibold tracking-widest">{selected.trainer_id === null ? t('HC PERFORMANCE TEMPLATE') : t('MY TEMPLATE')}</p>
                    <h2 className="text-2xl font-bold">{selected.name}</h2>
                    <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-teal-500/15 text-teal-300 px-3 py-1">{t(selected.goal)}</span>
                        <span className="rounded-full bg-slate-700 px-3 py-1">{t(selected.level)}</span>
                        {selected.days_per_week && <span className="rounded-full bg-slate-700 px-3 py-1">{t('{count} days/week', { count: selected.days_per_week })}</span>}
                        {selected.duration_weeks && <span className="rounded-full bg-slate-700 px-3 py-1">{t('{count} weeks', { count: selected.duration_weeks })}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-slate-400">{t('Template for:')}</span>
                        {AUDIENCES.map(a => {
                            const on = audienceOf(selected) === a.id;
                            return <button key={a.id} type="button" aria-pressed={on} onClick={() => void setAudience(selected.id, a.id)}
                                className={`rounded-full border px-3 py-1 ${on ? 'border-teal-400 bg-teal-500/20 text-teal-300' : 'border-slate-700 text-slate-300'}`}>{a.icon} {t(a.label)}</button>;
                        })}
                    </div>
                    {selected.description && <p className="muted text-sm whitespace-pre-wrap">{selected.description}</p>}

                    <div className="flex flex-wrap gap-2 pt-2">
                        <button className="btn2" onClick={() => setPresentingId(selected.id)}>📺 {t('Present to the client')}</button>
                        <a className="btn2 inline-block" href={`/print?template=${selected.id}`} target="_blank" rel="noopener noreferrer">{t('Export PDF')}</a>
                        {selected.trainer_id === null && <button className="btn2" disabled={busy} onClick={duplicateAction}>{t('Duplicate & customize')}</button>}
                        {own && !editing && <button className="btn2" onClick={() => startEdit(selected)}>{t('Edit template')}</button>}
                        {own && <button className="rounded-lg border border-red-500/50 px-4 py-2 text-red-400" disabled={busy} onClick={deleteTemplate}>{t('Delete')}</button>}
                        <button className="btn2" onClick={() => void togglePref(selected.id, 'favorite')}>{isFav(selected.id) ? `⭐ ${t('Favorite')}` : `☆ ${t('Add to favorites')}`}</button>
                        <button className="btn2" onClick={() => void togglePref(selected.id, 'hidden')}>{isHidden(selected.id) ? `👁 ${t('Show in the list')}` : `🙈 ${t('Hide from the list')}`}</button>
                        <button className="btn" onClick={() => document.getElementById('assign-card')?.scrollIntoView({ behavior: 'smooth' })}>{t('Assign to a client')} ↓</button>
                    </div>
                    {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}
                </div>

                {/* Edit details */}
                {own && editing && (
                    <div className="card space-y-3 border-teal-500/40">
                        <h3 className="text-lg font-bold">{t('Template details')}</h3>
                        <div className="grid md:grid-cols-2 gap-3">
                            <div><label className={field}>{t('Name')}</label><input value={form.name} maxLength={120} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                            <div><label className={field}>{t('Goal')}</label>
                                <select value={form.goal} onChange={e => setForm({ ...form, goal: e.target.value })}>{GOALS.map(g => <option key={g} value={g}>{t(g)}</option>)}</select></div>
                            <div><label className={field}>{t('Level')}</label>
                                <select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>{LEVELS.map(l => <option key={l} value={l}>{t(l)}</option>)}</select></div>
                            <div className="grid grid-cols-2 gap-2">
                                <div><label className={field}>{t('Days / week')}</label><input type="number" min="1" max="7" value={form.days} onChange={e => setForm({ ...form, days: e.target.value })} /></div>
                                <div><label className={field}>{t('Weeks')}</label><input type="number" min="1" max="52" value={form.weeks} onChange={e => setForm({ ...form, weeks: e.target.value })} /></div>
                            </div>
                        </div>
                        <div><label className={field}>{t('Description')}</label><textarea maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
                        <div className="flex gap-2">
                            <button className="btn" disabled={busy} onClick={saveDetails}>{t('Save details')}</button>
                            <button className="btn2" onClick={() => setEditing(false)}>{t('Done editing')}</button>
                        </div>
                    </div>
                )}

                {/* Days */}
                <p className="text-sm text-slate-400">👁 {t('Exercises in this template - check them before assigning:')}</p>
                {selected.template_days.map(day => { const labels = supersetLabels(day.template_exercises); return (
                    <div key={day.id} className="card space-y-3">
                        <div className="flex justify-between items-center gap-2">
                            <h3 className="text-lg font-bold">{day.title}</h3>
                            {own && editing && <button className="text-sm text-red-400 underline" disabled={busy} onClick={() => removeDay(day)}>{t('Remove day')}</button>}
                        </div>
                        {day.template_exercises.length ? day.template_exercises.map((x, i) => (
                            <div key={x.id} className="bg-slate-800 rounded-xl p-3 flex justify-between gap-3 items-start">
                                <div>
                                    <p className="font-semibold">{labels[x.id] ? <span className="me-2 rounded-md bg-teal-500/20 px-1.5 py-0.5 text-xs font-bold text-teal-200">{labels[x.id]}</span> : <>{i + 1}. </>}{exerciseName(x.exercise_id)}</p>
                                    <p className="text-sm muted"><span dir="ltr">{x.sets} × {x.reps}</span>{x.rest_seconds ? ` · ${t('{seconds}s rest', { seconds: x.rest_seconds })}` : ''}</p>
                                    {x.instructions && <p className="text-sm mt-1 text-slate-300">{x.instructions}</p>}
                                </div>
                                {own && editing && <button className="btn2 text-sm" disabled={busy} onClick={() => removeItem(x)}>{t('Remove')}</button>}
                            </div>
                        )) : <p className="muted text-sm">{t('No exercises added to this day yet.')}</p>}
                        {day.template_exercises.some(x => labels[x.id]) && <p className="text-xs text-teal-300">{t('Same letter (A1, A2...) = superset: do one set of each, back to back, and rest after the last one.')}</p>}
                    </div>
                ); })}

                {own && editing && (
                    <div className="card space-y-4">
                        <div>
                            <h3 className="font-bold mb-2">{t('Add a day')}</h3>
                            <div className="flex gap-2">
                                <input placeholder={t('e.g. Lower Body')} value={newDay} onChange={e => setNewDay(e.target.value)} />
                                <button className="btn whitespace-nowrap" disabled={busy || !newDay.trim()} onClick={addDay}>{t('Add day')}</button>
                            </div>
                        </div>
                        {selected.template_days.length > 0 && (
                            <div className="space-y-3 border-t border-slate-700 pt-4">
                                <h3 className="font-bold">{t('Add exercise')}</h3>
                                <div className="grid md:grid-cols-2 gap-3">
                                    <div><label className={field}>{t('Day')}</label>
                                        <select value={addTo} onChange={e => setAddTo(e.target.value)}>
                                            {selected.template_days.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
                                        </select></div>
                                    <div><label className={field}>{t('Exercise')}</label>
                                        <select value={item.exercise} onChange={e => setItem({ ...item, exercise: e.target.value })}>
                                            <option value="">{t('Choose exercise')}</option>
                                            {exercises.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                                        </select></div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    <div><label className={field}>{t('Sets')}</label><input type="number" min="1" max="20" value={item.sets} onChange={e => setItem({ ...item, sets: Number(e.target.value) })} /></div>
                                    <div><label className={field}>{t('Reps / time')}</label><input value={item.reps} onChange={e => setItem({ ...item, reps: e.target.value })} placeholder="8-12, 30 s, 1 km" /></div>
                                    <div><label className={field}>{t('Rest (s)')}</label><input type="number" min="0" value={item.rest} onChange={e => setItem({ ...item, rest: Number(e.target.value) })} /></div>
                                </div>
                                <div><label className={field}>{t('Instructions (optional)')}</label><textarea value={item.instructions} onChange={e => setItem({ ...item, instructions: e.target.value })} /></div>
                                <button className="btn" disabled={busy || !item.exercise || !addTo} onClick={addItem}>{t('Add exercise')}</button>
                            </div>
                        )}
                    </div>
                )}
                {/* Apply to client */}
                <div id="assign-card" className="card space-y-3 border-teal-500/40">
                    <h3 className="text-lg font-bold">{t('Assign to a client')}</h3>
                    {students.length ? <>
                        <div className="grid md:grid-cols-4 gap-3 items-end">
                            <div>
                                <label className={field}>{t('Client')}</label>
                                <select value={applyClient} onChange={e => setApplyClient(e.target.value)}>
                                    {students.map(s => <option key={s.id} value={s.id}>{s.full_name || t('Unnamed client')}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className={field}>{t('Program name')}</label>
                                <input value={programName} onChange={e => setProgramName(e.target.value)} />
                            </div>
                            <div>
                                <label className={field}>{t('Adjust to level')}</label>
                                <select value={applyLevel} onChange={e => setApplyLevel(e.target.value)}>
                                    {LEVELS.map(l => <option key={l} value={l}>{t(l)}</option>)}
                                </select>
                            </div>
                            <button className="btn" disabled={busy || !applyClient || !selected.template_days.length} onClick={applyAction}>
                                {busy ? t('Please wait...') : t('Create program')}
                            </button>
                        </div>
                        <p className="text-xs text-slate-500">{t('A copy is created for the client. You can adjust it without changing this template.')} {applyLevel === 'Beginner' ? t('Beginner: easier variations, fewer sets, more reps and rest.') : applyLevel === 'Advanced' ? t('Advanced: harder variations and extra sets on the main exercises.') : t('Intermediate: the template as written.')}</p>
                        {clientDays !== null && selected.days_per_week !== null && clientDays !== selected.days_per_week && (
                            <p className="text-xs text-amber-300">{t('This client trains {client} days a week and this template has {template}. You can still use it and set the days in the calendar.', { client: clientDays, template: selected.days_per_week })}</p>
                        )}
                        <p className="text-xs text-slate-500">{t('The client keeps their other programs. They can choose which one to train.')}</p>
                    </> : <p className="muted text-sm">{t('Invite a client first (Clients & Invites).')}</p>}
                </div>

            </section>
        );
    }

    // ---------------------------------------------------------------
    // List view
    // ---------------------------------------------------------------
    return (
        <section className="card space-y-5">
            <div className="flex flex-wrap justify-between items-start gap-3">
                <div>
                    <p className="text-xs text-teal-400 font-semibold tracking-widest">HC PERFORMANCE</p>
                    <h2 className="text-2xl font-bold">{t('Workout Library')}</h2>
                    <p className="text-sm text-slate-400">{t('Ready-made programs to assign in one click.')}</p>
                </div>
                <button className="btn" disabled={busy || !userId} onClick={createBlank}>+ {t('New template')}</button>
            </div>

            <div className="grid grid-cols-2 gap-2">
                {([['hc', 'HC templates'], ['mine', 'My templates']] as const).map(([value, label]) => (
                    <button key={value} type="button" onClick={() => setSource(value)}
                        className={`rounded-lg p-2 text-sm font-semibold ${source === value ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                        {t(label)}
                    </button>
                ))}
            </div>

            {presentation}
            {source === 'hc' && featured.length > 0 && <div className="space-y-3 rounded-2xl border border-teal-500/40 bg-teal-500/5 p-4">
                <div>
                    <h3 className="text-lg font-bold">⭐ {t('Ready plans: 3x per week')}</h3>
                    <p className="text-sm text-slate-400">{t('Simple plans to present to a client and assign in one click.')}</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                    {featured.map(tpl => {
                        const info = FEATURED_PLANS[tpl.slug!];
                        return <div key={tpl.id} className="space-y-3 rounded-xl border border-slate-700 bg-slate-800 p-4">
                            <p className="text-lg font-bold"><span aria-hidden="true" className="me-2">{info.icon}</span>{tpl.name}</p>
                            <p className="text-sm text-slate-300">{t(info.tagline)}</p>
                            <p className="text-xs text-slate-400">{tpl.template_days.map(d => d.title).join(' · ')}</p>
                            <div className="flex flex-wrap gap-2">
                                <button className="btn text-sm" onClick={() => setPresentingId(tpl.id)}>📺 {t('Present to the client')}</button>
                                <button className="btn2 text-sm" onClick={() => open(tpl)}>{t('See details / assign')}</button>
                            </div>
                        </div>;
                    })}
                </div>
            </div>}

            <ProgramImport onSaved={() => { setSource('mine'); void load(); }} />

            <AudienceFilter value={audienceFilter} onChange={setAudienceFilter} />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
                <input placeholder={t('Search templates...')} value={search} onChange={e => setSearch(e.target.value)} />
                <select value={goal} onChange={e => setGoal(e.target.value)}>
                    <option value="">{t('All goals')}</option>
                    {GOALS.map(g => <option key={g} value={g}>{t(g)}</option>)}
                </select>
                <select value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
                    <option value="">{t('All levels')}</option>
                    {LEVELS.map(l => <option key={l} value={l}>{t(l)}</option>)}
                </select>
                <select value={daysFilter} onChange={e => setDaysFilter(e.target.value)}>
                    <option value="">{t('Any days per week')}</option>
                    {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{t('{count} days/week', { count: n })}</option>)}
                </select>
            </div>

            {hiddenCount > 0 && <label className="flex items-center gap-2 text-sm text-slate-400"><input type="checkbox" className="!w-auto" checked={showHidden} onChange={e => setShowHidden(e.target.checked)} /> {t('Show hidden templates ({count})', { count: hiddenCount })}</label>}
            {loading && <p className="text-slate-400">{t('Loading templates...')}</p>}
            {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}

            {!loading && !visible.length && (
                <p className="muted">
                    {source === 'mine'
                        ? t('No templates yet. Duplicate an HC template, create a new one, or save a client program as a template.')
                        : t('No templates found.')}
                </p>
            )}

            <div className="grid md:grid-cols-2 gap-3">
                {visible.map(tpl => (
                    <div key={tpl.id} className="relative">
                    <button type="button" onClick={() => open(tpl)}
                        className={`w-full h-full text-start bg-slate-800 rounded-xl p-4 pe-12 border hover:border-teal-400 transition-colors space-y-2 ${isFav(tpl.id) ? 'border-teal-500/60' : 'border-slate-700'} ${isHidden(tpl.id) ? 'opacity-50' : ''}`}>
                        <p className="font-bold text-lg">{tpl.name}</p>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <span className="rounded-full bg-teal-500/15 text-teal-300 px-2 py-1">{t(tpl.goal)}</span>
                            <span className="rounded-full bg-slate-700 px-2 py-1">{t(tpl.level)}</span>
                            {tpl.days_per_week && <span className="rounded-full bg-slate-700 px-2 py-1">{t('{count}x/week', { count: tpl.days_per_week })}</span>}
                            <AudienceBadge audience={audienceOf(tpl)} />
                        </div>
                        <p className="text-sm text-slate-400">{tpl.template_days.map(d => d.title).join(' · ') || t('No days yet')}</p>
                    </button>
                    <button type="button" aria-label={isFav(tpl.id) ? t('Remove from favorites') : t('Add to favorites')} aria-pressed={isFav(tpl.id)}
                        onClick={() => void togglePref(tpl.id, 'favorite')}
                        className="absolute end-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-xl hover:bg-slate-700">{isFav(tpl.id) ? '⭐' : '☆'}</button>
                    </div>
                ))}
            </div>
        </section>
    );
}
