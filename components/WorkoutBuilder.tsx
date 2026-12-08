'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import ExerciseMedia from './ExerciseMedia';
import { useT } from '@/lib/i18n';
type Program = { id: string; name: string; client_id: string };
type Exercise = { id: string; name: string };
type Day = { id: string; program_id: string; title: string; position: number };
type Item = { id: string; workout_day_id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null };
export default function WorkoutBuilder({ programs, exercises, trainer, clientId }: { programs: Program[]; exercises: Exercise[]; trainer: boolean; clientId: string }) {
    const { t } = useT();
    const visible = (programs ?? []).filter(p => trainer ? p.client_id === clientId : true);
    const [programId, setProgramId] = useState(''); const [days, setDays] = useState<Day[]>([]); const [dayId, setDayId] = useState(''); const [items, setItems] = useState<Item[]>([]);
    const [title, setTitle] = useState('Day 1'); const [exerciseId, setExerciseId] = useState(''); const [sets, setSets] = useState(4); const [reps, setReps] = useState('12'); const [rest, setRest] = useState(90); const [instructions, setInstructions] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
    useEffect(() => { setProgramId(old => visible.some(p => p.id === old) ? old : (visible[0]?.id || '')) }, [clientId, programs]);
    useEffect(() => { let active = true; setDayId(''); setDays([]); setItems([]); if (!programId) return; void (async () => { const { data, error } = await supabase().from('workout_days').select('id,program_id,title,position').eq('program_id', programId).order('position'); if (!active) return; if (error) setMessage(error.message); else { setDays(data || []); setDayId(data?.[0]?.id || '') } })(); return () => { active = false } }, [programId]);
    async function refreshDays(selectId?: string) { const { data, error } = await supabase().from('workout_days').select('id,program_id,title,position').eq('program_id', programId).order('position'); if (error) throw error; setDays(data || []); setDayId(selectId || data?.[0]?.id || '') }
    useEffect(() => { let active = true; setItems([]); if (!dayId) return; void (async () => { const { data, error } = await supabase().from('workout_exercises').select('id,workout_day_id,exercise_id,position,sets,reps,rest_seconds,instructions').eq('workout_day_id', dayId).order('position'); if (!active) return; if (error) setMessage(error.message); else setItems(data || []) })(); return () => { active = false } }, [dayId]);
    async function refreshItems() { const { data, error } = await supabase().from('workout_exercises').select('id,workout_day_id,exercise_id,position,sets,reps,rest_seconds,instructions').eq('workout_day_id', dayId).order('position'); if (error) throw error; setItems(data || []) }
    async function run(action: () => Promise<void>) { setBusy(true); setMessage(''); try { await action(); setMessage(t('Saved successfully')) } catch (e) { setMessage((e as { message?: string } | null)?.message || t('Unable to save')) } finally { setBusy(false) } }
    const field = 'label text-xs text-slate-300';
    return <div className="space-y-5 mt-5"><div><label className={field}>{t('Training program')}</label><select value={programId} onChange={e => setProgramId(e.target.value)}><option value="">{t('Select a program')}</option>{visible.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        {!visible.length && <p className="muted">{t('No programs available for this client.')}</p>}
        {!!programId && <div className="flex flex-wrap gap-2">
            <a className="btn2 inline-block text-sm" href={`/print?program=${programId}`} target="_blank" rel="noopener noreferrer">{t('Export PDF')}</a>
            <a className="btn2 inline-block text-sm" href={`/print?program=${programId}&loads=1`} target="_blank" rel="noopener noreferrer">{t('PDF with loads')}</a>
            {trainer && <button className="btn2 text-sm" disabled={busy} onClick={() => {
                const current = visible.find(p => p.id === programId);
                const name = window.prompt(t('Template name'), current?.name || t('My template'));
                if (!name) return;
                void run(async () => {
                    const { error } = await supabase().rpc('save_program_as_template', { p_program: programId, p_name: name });
                    if (error) throw error;
                });
            }}>{t('Save as template')}</button>}
        </div>}
        {!!programId && <><div className="grid md:grid-cols-2 gap-3"><div><label className={field}>{t('Workout day')}</label><select value={dayId} onChange={e => setDayId(e.target.value)}><option value="">{t('Select a day')}</option>{days.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select></div>{trainer && <div><label className={field}>{t('New workout day')}</label><div className="flex gap-2"><input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('e.g. Lower Body')} /><button className="btn whitespace-nowrap" disabled={busy || !title.trim()} onClick={() => void run(async () => { const { data, error } = await supabase().from('workout_days').insert({ program_id: programId, title: title.trim(), position: days.length + 1 }).select('id').single(); if (error) throw error; await refreshDays(data.id); setTitle(`${t('Day')} ${days.length + 2}`) })}>{t('Add day')}</button></div></div>}</div>
            {!!dayId && <><div className="space-y-2"><h3 className="font-semibold">{t('Exercises')}</h3>{items.length ? items.map(item => <div key={item.id} className="bg-slate-800 rounded-xl p-3 flex justify-between gap-3 items-center"><div><p className="font-semibold">{item.position}. {exercises.find(x => x.id === item.exercise_id)?.name || t('Exercise')}</p><p className="text-sm muted">{t('{sets} prescribed sets × {reps} reps', { sets: item.sets, reps: item.reps })} · {t('{seconds}s rest', { seconds: item.rest_seconds ?? 0 })}</p>{item.instructions && <p className="text-sm mt-1">{item.instructions}</p>}
<ExerciseMedia exerciseId={item.exercise_id} /></div>{trainer && <button className="btn2" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase().from('workout_exercises').delete().eq('id', item.id); if (error) throw error; await refreshItems() })}>{t('Remove')}</button>}</div>) : <p className="muted">{t('No exercises added to this day yet.')}</p>}</div>
                {trainer && <div className="border border-slate-600 rounded-xl p-4 space-y-3"><h3 className="font-semibold">{t('Add exercise')}</h3><div><label className={field}>{t('Exercise Library')}</label><select value={exerciseId} onChange={e => setExerciseId(e.target.value)}><option value="">{t('Choose exercise')}</option>{exercises.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div><div className="grid grid-cols-3 gap-2"><div><label className={field}>{t('Sets')}</label><input type="number" min="1" max="20" value={sets} onChange={e => setSets(Number(e.target.value))} /></div><div><label className={field}>{t('Reps')}</label><input value={reps} onChange={e => setReps(e.target.value)} /></div><div><label className={field}>{t('Rest (s)')}</label><input type="number" min="0" value={rest} onChange={e => setRest(Number(e.target.value))} /></div></div><div><label className={field}>{t('Instructions (optional)')}</label><textarea value={instructions} onChange={e => setInstructions(e.target.value)} placeholder={t('Coaching cues')} /></div><button className="btn" disabled={busy || !exerciseId || !reps.trim() || sets < 1 || sets > 20 || rest < 0} onClick={() => void run(async () => { const { error } = await supabase().from('workout_exercises').insert({ workout_day_id: dayId, exercise_id: exerciseId, position: Math.max(0, ...items.map(x => x.position)) + 1, sets, reps: reps.trim(), rest_seconds: rest, instructions: instructions.trim() || null }); if (error) throw error; await refreshItems(); setExerciseId(''); setInstructions('') })}>{t('Save exercise')}</button></div>}
            </>}</>}{message && <p role="status" className="text-sm text-amber-200">{message}</p>}</div>
}
