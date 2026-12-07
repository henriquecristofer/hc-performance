'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authHeaders } from '@/lib/apiAuth';
import { toBase64ForAi } from '@/lib/aiFile';
import { useT } from '@/lib/i18n';
import type { ImportedExercise, ImportedPlan } from '@/lib/planImport';

/** Coach: paste or photograph a workout plan, let the AI structure it, review, then save as a program. */
export default function ProgramImport({ clientId, clientName, onSaved }: {
    clientId: string;
    clientName: string;
    onSaved: () => void;
}) {
    const { t, lang } = useT();
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [plan, setPlan] = useState<ImportedPlan | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    function reset(close = false) {
        setPlan(null); setText(''); setFile(null); setMessage('');
        if (close) setOpen(false);
    }

    async function read() {
        setBusy(true); setMessage('');
        try {
            const payload = file ? await toBase64ForAi(file) : {};
            const res = await fetch('/api/programs/import', {
                method: 'POST', headers: await authHeaders(),
                body: JSON.stringify({ clientId, lang, text, ...payload })
            });
            const result = await res.json().catch(() => ({ error: t('The AI did not answer. Try again.') })) as ImportedPlan & { error?: string };
            if (!res.ok || result.error) throw new Error(result.error ? t(result.error) : t('Unable to read the plan.'));
            setPlan(result);
        } catch (e) {
            setMessage((e as { message?: string } | null)?.message || t('Unable to read the plan.'));
        } finally {
            setBusy(false);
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
        let programId = '';
        try {
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw new Error(t('Sign in again.'));

            const { data: program, error: pe } = await db.from('programs')
                .insert({ trainer_id: user.id, client_id: clientId, name: plan.program_name.trim() || t('Training program') })
                .select('id').single();
            if (pe) throw pe;
            programId = program.id;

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

            for (const [di, day] of plan.days.entries()) {
                const { data: dayRow, error: de } = await db.from('workout_days')
                    .insert({ program_id: programId, title: day.title.trim() || `${t('Workout')} ${di + 1}`, position: di + 1 })
                    .select('id').single();
                if (de) throw de;
                const rows = day.exercises.map((x, xi) => ({
                    workout_day_id: dayRow.id,
                    exercise_id: x.library_id || ids.get(x.name.trim().toLowerCase()),
                    position: xi + 1,
                    sets: Math.min(20, Math.max(1, Number(x.sets) || 3)),
                    reps: x.reps.trim() || '8-12',
                    rest_seconds: Math.max(0, Number(x.rest_seconds) || 0),
                    instructions: x.notes?.trim() || null
                }));
                if (rows.some(r => !r.exercise_id)) throw new Error(t('Unable to save the program.'));
                const { error: we } = await db.from('workout_exercises').insert(rows);
                if (we) throw we;
            }
            reset(true);
            onSaved();
        } catch (e) {
            if (programId) await db.from('programs').delete().eq('id', programId); // undo the half-saved program
            setMessage((e as { message?: string } | null)?.message || t('Unable to save the program.'));
        } finally {
            setBusy(false);
        }
    }

    if (!open) {
        return (
            <button className="w-full rounded-xl border border-dashed border-teal-500/50 bg-teal-500/5 p-4 text-start hover:bg-teal-500/10" onClick={() => setOpen(true)}>
                <p className="font-semibold text-teal-300">✨ {t('Import plan with AI')}</p>
                <p className="text-sm text-slate-400">{t('Paste the workout or send a photo/PDF. The AI builds the program; you check it and save.')}</p>
            </button>
        );
    }

    const total = plan?.days.reduce((n, d) => n + d.exercises.length, 0) || 0;
    const newCount = plan ? new Set(plan.days.flatMap(d => d.exercises.filter(x => !x.library_id).map(x => x.name.toLowerCase()))).size : 0;

    return (
        <div className="rounded-xl border border-teal-500/40 bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-teal-300">✨ {t('Import plan with AI')} · {clientName || t('this client')}</p>
                <button className="text-sm text-slate-400 underline" onClick={() => reset(true)}>{t('Cancel')}</button>
            </div>

            {!plan && <>
                <textarea rows={8} value={text} onChange={e => setText(e.target.value)} maxLength={20000} dir="auto"
                    placeholder={t('Paste the workout here: days, exercises, sets × reps, rest...')} />
                <div>
                    <label className="label">{t('Or a photo / PDF of the plan')}</label>
                    <input type="file" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
                </div>
                <button className="btn" disabled={busy || (!text.trim() && !file)} onClick={read}>{busy ? t('Reading the plan... (up to 1 min)') : t('Read plan')}</button>
            </>}

            {plan && <>
                <div>
                    <label className="label">{t('Program name')}</label>
                    <input value={plan.program_name} onChange={e => setPlan({ ...plan, program_name: e.target.value })} />
                </div>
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
                                <div className="grid grid-cols-3 gap-2">
                                    <label className="text-xs text-slate-400">{t('Sets')}<input className="!py-1.5" type="number" min={1} max={20} value={x.sets} onChange={e => editExercise(d, i, { sets: Number(e.target.value) })} /></label>
                                    <label className="text-xs text-slate-400">{t('Reps')}<input className="!py-1.5" dir="ltr" value={x.reps} onChange={e => editExercise(d, i, { reps: e.target.value })} /></label>
                                    <label className="text-xs text-slate-400">{t('Rest (s)')}<input className="!py-1.5" type="number" min={0} value={x.rest_seconds} onChange={e => editExercise(d, i, { rest_seconds: Number(e.target.value) })} /></label>
                                </div>
                                <input className="!py-1.5 text-sm" placeholder={t('Notes (optional)')} value={x.notes || ''} onChange={e => editExercise(d, i, { notes: e.target.value || null })} />
                            </div>
                        ))}
                    </div>
                ))}

                <div className="flex flex-wrap gap-2">
                    <button className="btn" disabled={busy || !plan.days.length} onClick={save}>{busy ? t('Saving...') : t('Save program')}</button>
                    <button className="btn2" disabled={busy} onClick={() => setPlan(null)}>{t('Start over')}</button>
                </div>
            </>}

            {message && <p className="text-sm text-amber-300">{message}</p>}
        </div>
    );
}
