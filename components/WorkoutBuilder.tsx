'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import ExerciseMedia from './ExerciseMedia';
import SendProgramWhatsApp from './SendProgramWhatsApp';
import { useT } from '@/lib/i18n';
import { SUPERSET_LETTERS, supersetLabels } from '@/lib/superset';
type Program = { id: string; name: string; client_id: string };
type Exercise = { id: string; name: string; name_pt?: string | null };
type Day = { id: string; program_id: string; title: string; position: number };
type Item = { id: string; workout_day_id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null; superset_group: string | null; load_pct?: number | null };
export default function WorkoutBuilder({ programs, exercises, trainer, clientId }: { programs: Program[]; exercises: Exercise[]; trainer: boolean; clientId: string }) {
    const { t, lang } = useT();
    const visible = (programs ?? []).filter(p => trainer ? p.client_id === clientId : true);
    const [programId, setProgramId] = useState(''); const [days, setDays] = useState<Day[]>([]); const [dayId, setDayId] = useState(''); const [items, setItems] = useState<Item[]>([]);
    const [title, setTitle] = useState('Day 1'); const [exerciseId, setExerciseId] = useState(''); const [sets, setSets] = useState(4); const [reps, setReps] = useState('12'); const [rest, setRest] = useState(90); const [instructions, setInstructions] = useState(''); const [group, setGroup] = useState(''); const [pct, setPct] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
    // Exercises created here (not yet in the dashboard list), the search box and the new-exercise form.
    const [created, setCreated] = useState<Exercise[]>([]); const [search, setSearch] = useState(''); const [newName, setNewName] = useState(''); const [newGroup, setNewGroup] = useState(''); const [creating, setCreating] = useState(false);
    const allExercises = [...exercises, ...created.filter(c => !exercises.some(x => x.id === c.id))];
    const shown = allExercises.filter(x => !search.trim() || x.name.toLowerCase().includes(search.trim().toLowerCase()) || x.id === exerciseId).sort((a, b) => a.name.localeCompare(b.name));
    useEffect(() => { setProgramId(old => visible.some(p => p.id === old) ? old : (visible[0]?.id || '')) }, [clientId, programs]);
    useEffect(() => { let active = true; setDayId(''); setDays([]); setItems([]); if (!programId) return; void (async () => { const { data, error } = await supabase().from('workout_days').select('id,program_id,title,position').eq('program_id', programId).order('position'); if (!active) return; if (error) setMessage(error.message); else { setDays(data || []); setDayId(data?.[0]?.id || '') } })(); return () => { active = false } }, [programId]);
    async function refreshDays(selectId?: string) { const { data, error } = await supabase().from('workout_days').select('id,program_id,title,position').eq('program_id', programId).order('position'); if (error) throw error; setDays(data || []); setDayId(selectId || data?.[0]?.id || '') }
    useEffect(() => { let active = true; setItems([]); if (!dayId) return; void (async () => { const { data, error } = await supabase().from('workout_exercises').select('id,workout_day_id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group,load_pct').eq('workout_day_id', dayId).order('position'); if (!active) return; if (error) setMessage(error.message); else setItems(data || []) })(); return () => { active = false } }, [dayId]);
    async function refreshItems() { const { data, error } = await supabase().from('workout_exercises').select('id,workout_day_id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group,load_pct').eq('workout_day_id', dayId).order('position'); if (error) throw error; setItems(data || []) }
    async function run(action: () => Promise<void>) { setBusy(true); setMessage(''); try { await action(); setMessage(t('Saved successfully')) } catch (e) { setMessage((e as { message?: string } | null)?.message || t('Unable to save')) } finally { setBusy(false) } }
    const createExercise = () => void run(async () => {
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) throw new Error(t('Unable to save'));
        const { data, error } = await db.from('exercises').insert({ trainer_id: user.id, name: newName.trim(), muscle_group: newGroup.trim() || null }).select('id,name').single();
        if (error) throw error;
        setCreated(c => [...c, data]); setExerciseId(data.id); setSearch(''); setNewName(''); setNewGroup(''); setCreating(false);
    });
    const field = 'label text-xs text-slate-300';
    const labels = supersetLabels(items);
    const setItemGroup = (id: string, g: string) => void run(async () => { const { error } = await supabase().from('workout_exercises').update({ superset_group: g || null }).eq('id', id); if (error) throw error; await refreshItems() });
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
            {trainer && <SendProgramWhatsApp programId={programId} programName={visible.find(p => p.id === programId)?.name || ''} clientId={clientId} />}
        </div>}
        {!!programId && <><div className="grid md:grid-cols-2 gap-3"><div><label className={field}>{t('Workout day')}</label><select value={dayId} onChange={e => setDayId(e.target.value)}><option value="">{t('Select a day')}</option>{days.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select></div>{trainer && <div><label className={field}>{t('New workout day')}</label><div className="flex gap-2"><input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('e.g. Lower Body')} /><button className="btn whitespace-nowrap" disabled={busy || !title.trim()} onClick={() => void run(async () => { const { data, error } = await supabase().from('workout_days').insert({ program_id: programId, title: title.trim(), position: days.length + 1 }).select('id').single(); if (error) throw error; await refreshDays(data.id); setTitle(`${t('Day')} ${days.length + 2}`) })}>{t('Add day')}</button></div></div>}</div>
            {!!dayId && <><div className="space-y-2"><h3 className="font-semibold">{t('Exercises')}</h3>{items.length ? items.map(item => <div key={item.id} className="bg-slate-800 rounded-xl p-3 flex justify-between gap-3 items-center"><div><p className="font-semibold">{labels[item.id] ? <span className="me-2 rounded-md bg-teal-500/20 px-1.5 py-0.5 text-xs font-bold text-teal-200">{labels[item.id]}</span> : <>{item.position}. </>}{(() => { const x = allExercises.find(e => e.id === item.exercise_id); return x ? (lang === 'pt' && x.name_pt) || x.name : t('Exercise'); })()}</p>{labels[item.id] && <p className="text-xs text-teal-300">{t('Superset {letter}: do these exercises back to back, rest after the last one.', { letter: item.superset_group || '' })}</p>}<p className="text-sm muted">{t('{sets} prescribed sets × {reps} reps', { sets: item.sets, reps: item.reps })}{item.load_pct ? ` @ ${Number(item.load_pct)}%` : ''} · {t('{seconds}s rest', { seconds: item.rest_seconds ?? 0 })}</p>{item.instructions && <p className="text-sm mt-1">{item.instructions}</p>}
<ExerciseMedia exerciseId={item.exercise_id} clientId={clientId} /></div>{trainer && <div className="flex shrink-0 flex-col items-end gap-2"><select aria-label={t('Superset')} className="w-auto text-sm" value={item.superset_group || ''} disabled={busy} onChange={e => setItemGroup(item.id, e.target.value)}><option value="">{t('Single')}</option>{SUPERSET_LETTERS.map(l => <option key={l} value={l}>{t('Superset {letter}', { letter: l })}</option>)}</select><button className="btn2" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase().from('workout_exercises').delete().eq('id', item.id); if (error) throw error; await refreshItems() })}>{t('Remove')}</button></div>}</div>) : <p className="muted">{t('No exercises added to this day yet.')}</p>}</div>
                {trainer && <div className="border border-slate-600 rounded-xl p-4 space-y-3"><h3 className="font-semibold">{t('Add exercise')}</h3><div className="space-y-2"><label className={field}>{t('Exercise Library')}</label>
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search exercise...')} aria-label={t('Search exercise...')} />
                    <select value={exerciseId} onChange={e => setExerciseId(e.target.value)} aria-label={t('Choose exercise')}><option value="">{shown.length ? t('Choose exercise') : t('No exercise found')}</option>{shown.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                    {!creating
                        ? <button type="button" className="text-sm text-teal-300 underline" onClick={() => { setCreating(true); setNewName(search.trim()) }}>+ {t('Not in the list? Create a new exercise')}</button>
                        : <div className="space-y-2 rounded-lg border border-teal-500/40 p-3">
                            <p className="text-sm font-semibold">{t('New exercise')}</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                <div><label className={field} htmlFor="new-ex-name">{t('Exercise name')}</label><input id="new-ex-name" value={newName} maxLength={120} onChange={e => setNewName(e.target.value)} placeholder={t('e.g. Smith machine squat')} /></div>
                                <div><label className={field} htmlFor="new-ex-group">{t('Muscle group (optional)')}</label><input id="new-ex-group" value={newGroup} maxLength={60} onChange={e => setNewGroup(e.target.value)} placeholder={t('e.g. Legs')} /></div>
                            </div>
                            <p className="text-xs text-slate-400">{t('It is saved in your Exercise Library, where you can add a video later.')}</p>
                            <div className="flex gap-2">
                                <button type="button" className="btn text-sm" disabled={busy || !newName.trim()} onClick={createExercise}>{t('Create and select')}</button>
                                <button type="button" className="btn2 text-sm" onClick={() => setCreating(false)}>{t('Cancel')}</button>
                            </div>
                        </div>}
                </div><div><label className={field}>{t('Superset (optional)')}</label><select value={group} onChange={e => setGroup(e.target.value)}><option value="">{t('Single exercise')}</option>{SUPERSET_LETTERS.map(l => <option key={l} value={l}>{t('Superset {letter}', { letter: l })}</option>)}</select><p className="mt-1 text-xs text-slate-400">{t('Give the same letter to the exercises that are done together (superset, bi-set, tri-set).')}</p></div><div className="grid grid-cols-3 gap-2"><div><label className={field}>{t('Sets')}</label><input type="number" min="1" max="20" value={sets} onChange={e => setSets(Number(e.target.value))} /></div><div><label className={field}>{t('Reps')}</label><input value={reps} onChange={e => setReps(e.target.value)} /></div><div><label className={field}>{t('Rest (s)')}</label><input type="number" min="0" value={rest} onChange={e => setRest(Number(e.target.value))} /></div></div><div><label className={field}>{t('Load: % of max (optional)')}</label><input type="number" min="20" max="120" step="0.5" placeholder={t('e.g. 75')} value={pct} onChange={e => setPct(e.target.value)} /><p className="mt-1 text-xs text-slate-400">{t("Percentage of the client's estimated max for this exercise. The app shows the weight in kg.")}</p></div><div><label className={field}>{t('Instructions (optional)')}</label><textarea value={instructions} onChange={e => setInstructions(e.target.value)} placeholder={t('Coaching cues')} /></div><button className="btn" disabled={busy || !exerciseId || !reps.trim() || sets < 1 || sets > 20 || rest < 0} onClick={() => void run(async () => { const { error } = await supabase().from('workout_exercises').insert({ workout_day_id: dayId, exercise_id: exerciseId, position: Math.max(0, ...items.map(x => x.position)) + 1, sets, reps: reps.trim(), rest_seconds: rest, instructions: instructions.trim() || null, superset_group: group || null, load_pct: Number(pct) >= 20 && Number(pct) <= 120 ? Math.round(Number(pct) * 10) / 10 : null }); if (error) throw error; await refreshItems(); setExerciseId(''); setInstructions('') })}>{t('Save exercise')}</button></div>}
            </>}</>}{message && <p role="status" className="text-sm text-amber-200">{message}</p>}</div>
}
