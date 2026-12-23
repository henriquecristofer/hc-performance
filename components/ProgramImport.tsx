'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authHeaders } from '@/lib/apiAuth';
import { toBase64ForAi } from '@/lib/aiFile';
import { useT } from '@/lib/i18n';
import { SUPERSET_LETTERS } from '@/lib/superset';
import type { ImportedExercise, ImportedPlan } from '@/lib/planImport';

const GOALS = ['Hypertrophy', 'Strength', 'Fat Loss', 'HIIT', 'HYROX', 'CrossFit', 'Running', 'Endurance', 'Mobility', 'General Fitness', 'Travel', 'Ramadan', 'Sport', 'Longevity', 'Recovery'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

/**
 * Coach: paste or photograph a workout plan, let the AI structure it, review, then save.
 * With a client: saved as that client's program. Without: saved as a template in "My templates"
 * (several photos/PDFs can be sent at once; they are read and reviewed one after the other).
 */
export default function ProgramImport({ clientId, clientName, onSaved }: {
    clientId?: string;
    clientName?: string;
    onSaved: (id?: string) => void;
}) {
    const { t, lang } = useT();
    const asTemplate = !clientId;
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [index, setIndex] = useState(0);
    const [saved, setSaved] = useState(0);
    const [plan, setPlan] = useState<ImportedPlan | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    function reset(close = false) {
        setPlan(null); setText(''); setFiles([]); setIndex(0); setSaved(0); setMessage('');
        if (close) setOpen(false);
    }

    async function read(at = index) {
        setBusy(true); setMessage('');
        try {
            const file = files[at];
            const payload = file ? await toBase64ForAi(file) : {};
            const res = await fetch('/api/programs/import', {
                method: 'POST', headers: await authHeaders(),
                body: JSON.stringify({ clientId: clientId || undefined, lang, text: file && at > 0 ? '' : text, ...payload })
            });
            const result = await res.json().catch(() => ({ error: t('The AI did not answer. Try again.') })) as ImportedPlan & { error?: string };
            if (!res.ok || result.error) throw new Error(result.error ? t(result.error) : t('Unable to read the plan.'));
            setPlan({ ...result, goal: result.goal || 'General Fitness', level: result.level || 'Intermediate' });
        } catch (e) {
            const name = files[at]?.name;
            setMessage((name ? `${name}: ` : '') + ((e as { message?: string } | null)?.message || t('Unable to read the plan.')));
        } finally {
            setBusy(false);
        }
    }

    /** Next file in the queue, or finish. */
    async function next(savedNow: number) {
        const n = index + 1;
        if (n < files.length) {
            setIndex(n);
            setPlan(null);
            await read(n);
            return;
        }
        const count = savedNow;
        reset(!asTemplate);
        if (asTemplate) {
            setOpen(false);
            setMessage(count > 0 ? t('{count} templates saved in My templates.', { count }) : '');
        }
    }

    function editExercise(d: number, i: number, patch: Partial<ImportedExercise>) {
        setPlan(p => p && { ...p, days: p.days.map((day, di) => di !== d ? day : { ...day, exercises: day.exercises.map((x, xi) => xi === i ? { ...x, ...patch } : x) }) });
    }
    function removeExercise(d: number, i: number) {
        setPlan(p => p && { ...p, days: p.days.map((day, di) => di !== d ? day : { ...day, exercises: day.exercises.filter((_, xi) => xi !== i) }).filter(day => day.exercises.length) });
    }

    async function save() {
        if (!plan) return;
        setBusy(true); setMessage('');
        const db = supabase();
        let createdId = '';
        try {
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw new Error(t('Sign in again.'));

            // Create each new exercise once (same name on several days = same exercise)
            const ids = new Map<string, string>();
            const fresh = new Map<string, ImportedExercise>();
            for (const day of plan.days) for (const x of day.exercises) {
                if (x.library_id) ids.set(x.name.toLowerCase(), x.library_id);
                else if (!fresh.has(x.name.trim().toLowerCase())) fresh.set(x.name.trim().toLowerCase(), x);
            }
            const toCreate = [...fresh.entries()].filter(([key]) => !ids.has(key));
            if (toCreate.length) {
                const { data: created, error: ce } = await db.from('exercises')
                    .insert(toCreate.map(([, x]) => ({ trainer_id: user.id, name: x.name.trim(), muscle_group: x.muscle_group, equipment: x.equipment })))
                    .select('id,name');
                if (ce) throw ce;
                for (const c of created || []) ids.set(String(c.name).toLowerCase(), c.id);
            }

            const name = plan.program_name.trim() || t('Training program');
            if (asTemplate) {
                const { data: tpl, error: te } = await db.from('workout_templates')
                    .insert({ trainer_id: user.id, name: name.slice(0, 120), goal: plan.goal || 'General Fitness', level: plan.level || 'Intermediate', days_per_week: Math.min(7, plan.days.length) })
                    .select('id').single();
                if (te) throw te;
                createdId = tpl.id;
            } else {
                const { data: program, error: pe } = await db.from('programs')
                    .insert({ trainer_id: user.id, client_id: clientId, name })
                    .select('id').single();
                if (pe) throw pe;
                createdId = program.id;
            }

            for (const [di, day] of plan.days.entries()) {
                const title = day.title.trim() || `${t('Workout')} ${di + 1}`;
                const { data: dayRow, error: de } = asTemplate
                    ? await db.from('template_days').insert({ template_id: createdId, title, position: di + 1 }).select('id').single()
                    : await db.from('workout_days').insert({ program_id: createdId, title, position: di + 1 }).select('id').single();
                if (de) throw de;
                const rows = day.exercises.map((x, xi) => ({
                    exercise_id: x.library_id || ids.get(x.name.trim().toLowerCase()),
                    position: xi + 1,
                    sets: Math.min(20, Math.max(1, Number(x.sets) || 3)),
                    reps: x.reps.trim() || '8-12',
                    rest_seconds: Math.max(0, Number(x.rest_seconds) || 0),
                    instructions: x.notes?.trim() || null,
                    superset_group: x.superset_group || null
                }));
                if (rows.some(r => !r.exercise_id)) throw new Error(t('Unable to save the program.'));
                const { error: we } = asTemplate
                    ? await db.from('template_exercises').insert(rows.map(r => ({ ...r, template_day_id: dayRow.id })))
                    : await db.from('workout_exercises').insert(rows.map(r => ({ ...r, workout_day_id: dayRow.id })));
                if (we) throw we;
            }
            const count = saved + 1;
            setSaved(count);
            onSaved(createdId);
            await next(count);
        } catch (e) {
            // undo the half-saved program/template
            if (createdId) await db.from(asTemplate ? 'workout_templates' : 'programs').delete().eq('id', createdId);
            setMessage((e as { message?: string } | null)?.message || t('Unable to save the program.'));
        } finally {
            setBusy(false);
        }
    }

    if (!open) {
        return (
            <div className="space-y-2">
                <button className="w-full rounded-xl border border-dashed border-teal-500/50 bg-teal-500/5 p-4 text-start hover:bg-teal-500/10" onClick={() => { reset(); setOpen(true); }}>
                    <p className="font-semibold text-teal-300">✨ {t('Import plan with AI')}</p>
                    <p className="text-sm text-slate-400">{asTemplate
                        ? t('Send photos/PDFs of your workouts (several at once) or paste the text. The AI builds the templates; you check and save each one.')
                        : t('Paste the workout or send a photo/PDF. The AI builds the program; you check it and save.')}</p>
                </button>
                {message && <p role="status" className="text-sm text-green-300">{message}</p>}
            </div>
        );
    }

    const total = plan?.days.reduce((n, d) => n + d.exercises.length, 0) || 0;
    const newCount = plan ? new Set(plan.days.flatMap(d => d.exercises.filter(x => !x.library_id).map(x => x.name.toLowerCase()))).size : 0;
    const queue = files.length > 1 ? ` · ${t('{current} of {total}', { current: index + 1, total: files.length })}` : '';

    return (
        <div className="rounded-xl border border-teal-500/40 bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-teal-300">✨ {t('Import plan with AI')} · {asTemplate ? t('My templates') : (clientName || t('this client'))}{queue}</p>
                <button className="text-sm text-slate-400 underline" onClick={() => reset(true)}>{t('Cancel')}</button>
            </div>

            {!plan && <>
                {!busy && index === 0 && <>
                    <textarea rows={8} value={text} onChange={e => setText(e.target.value)} maxLength={20000} dir="auto"
                        placeholder={t('Paste the workout here: days, exercises, sets × reps, rest...')} />
                    <div>
                        <label className="label">{asTemplate ? t('Or photos / PDFs of the plans (you can choose several)') : t('Or a photo / PDF of the plan')}</label>
                        <input type="file" accept="image/*,application/pdf" multiple={asTemplate}
                            onChange={e => setFiles(Array.from(e.target.files || []).slice(0, 20))} />
                        {files.length > 1 && <p className="text-xs text-slate-400 mt-1">{t('{count} files: each one becomes a template, reviewed one by one.', { count: files.length })}</p>}
                    </div>
                </>}
                <button className="btn" disabled={busy || (!text.trim() && !files.length)} onClick={() => void read(index)}>
                    {busy ? t('Reading the plan... (up to 1 min)') : t('Read plan')}
                </button>
                {index > 0 && !busy && <button className="btn2 ms-2" onClick={() => void next(saved)}>{t('Skip this file')}</button>}
            </>}

            {plan && <>
                <div>
                    <label className="label">{asTemplate ? t('Template name') : t('Program name')}</label>
                    <input value={plan.program_name} onChange={e => setPlan({ ...plan, program_name: e.target.value })} />
                </div>
                {asTemplate && <div className="grid grid-cols-2 gap-2">
                    <label className="text-sm text-slate-300">{t('Goal')}
                        <select value={plan.goal} onChange={e => setPlan({ ...plan, goal: e.target.value })}>{GOALS.map(g => <option key={g} value={g}>{t(g)}</option>)}</select>
                    </label>
                    <label className="text-sm text-slate-300">{t('Level')}
                        <select value={plan.level} onChange={e => setPlan({ ...plan, level: e.target.value })}>{LEVELS.map(l => <option key={l} value={l}>{t(l)}</option>)}</select>
                    </label>
                </div>}
                <p className="text-sm text-slate-400">{t('{days} days · {count} exercises · {fresh} new in your library', { days: plan.days.length, count: total, fresh: newCount })}</p>
                {plan.warnings.length > 0 && <ul className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200 space-y-1">
                    {plan.warnings.map(w => <li key={w}>• {w}</li>)}
                </ul>}

                {plan.days.map((day, d) => (
                    <div key={d} className="space-y-2 rounded-xl bg-slate-800 p-3">
                        <input className="font-semibold" value={day.title} onChange={e => setPlan({ ...plan, days: plan.days.map((x, i) => i === d ? { ...x, title: e.target.value } : x) })} />
                        {day.exercises.map((x, i) => (
                            <div key={i} className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-slate-500">{i + 1}.</span>
                                    {x.library_id
                                        ? <p className="min-w-0 flex-1 truncate font-medium">{x.name}</p>
                                        : <input className="min-w-0 flex-1 !py-1.5" value={x.name} onChange={e => editExercise(d, i, { name: e.target.value })} />}
                                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${x.library_id ? 'bg-green-500/20 text-green-300' : 'bg-teal-500/20 text-teal-200'}`}>
                                        {x.library_id ? t('Library') : t('New')}
                                    </span>
                                    <button className="shrink-0 px-1 text-slate-400 hover:text-red-400" aria-label={t('Remove')} onClick={() => removeExercise(d, i)}>✕</button>
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    <label className="text-xs text-slate-400">{t('Sets')}<input className="!py-1.5" type="number" min={1} max={20} value={x.sets} onChange={e => editExercise(d, i, { sets: Number(e.target.value) })} /></label>
                                    <label className="text-xs text-slate-400">{t('Reps')}<input className="!py-1.5" dir="ltr" value={x.reps} onChange={e => editExercise(d, i, { reps: e.target.value })} /></label>
                                    <label className="text-xs text-slate-400">{t('Rest (s)')}<input className="!py-1.5" type="number" min={0} value={x.rest_seconds} onChange={e => editExercise(d, i, { rest_seconds: Number(e.target.value) })} /></label>
                                    <label className="text-xs text-slate-400">{t('Superset')}
                                        <select className="!py-1.5" value={x.superset_group || ''} onChange={e => editExercise(d, i, { superset_group: e.target.value || null })}>
                                            <option value="">-</option>
                                            {SUPERSET_LETTERS.map(l => <option key={l} value={l}>{l}</option>)}
                                        </select>
                                    </label>
                                </div>
                                <input className="!py-1.5 text-sm" placeholder={t('Notes (optional)')} value={x.notes || ''} onChange={e => editExercise(d, i, { notes: e.target.value || null })} />
                            </div>
                        ))}
                    </div>
                ))}

                <div className="flex flex-wrap gap-2">
                    <button className="btn" disabled={busy || !plan.days.length} onClick={save}>{busy ? t('Saving...') : asTemplate ? t('Save template') : t('Save program')}</button>
                    {files.length > 1
                        ? <button className="btn2" disabled={busy} onClick={() => void next(saved)}>{t('Skip this file')}</button>
                        : <button className="btn2" disabled={busy} onClick={() => setPlan(null)}>{t('Start over')}</button>}
                </div>
            </>}

            {message && <p className="text-sm text-amber-300">{message}</p>}
        </div>
    );
}
