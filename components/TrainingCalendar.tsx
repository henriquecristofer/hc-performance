'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Program = { id: string; name: string };

type Entry = {
    id: string;
    program_id: string;
    workout_day_id: string;
    scheduled_date: string;
    notes: string | null;
    workout_days: { title: string } | null;
    programs: { name: string } | null;
};

type SessionRow = { id: string; name: string | null; workout_day_id: string | null; completed_at: string };

type Status = 'done' | 'missed' | 'today' | 'upcoming';

/** Short weekday names, Monday first, in the user's language. */
function weekdayNames(locale: string) {
    // 1 Jan 2024 was a Monday.
    return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }));
}

/** Local calendar date as YYYY-MM-DD (not UTC). */
export function dateKey(date: Date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function fromKey(key: string) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function addDays(date: Date, days: number) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
}

function one<T>(value: T | T[] | null): T | null {
    return Array.isArray(value) ? value[0] ?? null : value;
}

function statusOf(entry: Entry, doneDates: Set<string>, today: string): Status {
    if (doneDates.has(entry.scheduled_date)) return 'done';
    if (entry.scheduled_date < today) return 'missed';
    if (entry.scheduled_date === today) return 'today';
    return 'upcoming';
}

const STATUS_STYLE: Record<Status, string> = {
    done: 'bg-green-500/20 text-green-300 border-green-500/40',
    missed: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    today: 'bg-teal-400 text-slate-950 border-teal-300',
    upcoming: 'bg-teal-500/10 text-teal-300 border-teal-500/30'
};

const STATUS_LABEL: Record<Status, string> = { done: 'Completed', missed: 'Missed', today: 'Today', upcoming: 'Planned' };

export default function TrainingCalendar({
    clientId,
    isTrainer,
    programs,
    onStart,
    focusDetail = false
}: {
    clientId: string;
    isTrainer: boolean;
    programs: Program[];
    onStart?: (programId: string, dayId: string) => void;
    /** Scroll straight to the selected day's details (used when opened from the home card). */
    focusDetail?: boolean;
}) {
    const { t, locale } = useT();
    const WEEKDAYS = weekdayNames(locale);
    const todayKey = dateKey(new Date());
    const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
    const [entries, setEntries] = useState<Entry[]>([]);
    const [sessions, setSessions] = useState<SessionRow[]>([]);
    const [selected, setSelected] = useState(todayKey);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const detailRef = useRef<HTMLDivElement>(null);
    const focused = useRef(false);

    // Coach: schedule a whole program
    const [showPlanner, setShowPlanner] = useState(false);
    const [planProgram, setPlanProgram] = useState(programs[0]?.id || '');
    const [planStart, setPlanStart] = useState(todayKey);
    const [planWeeks, setPlanWeeks] = useState(8);
    const [planWeekdays, setPlanWeekdays] = useState<number[]>([1, 3, 5]);
    const [planReplace, setPlanReplace] = useState(true);

    // Coach: add one workout on the selected day
    const [addProgram, setAddProgram] = useState(programs[0]?.id || '');
    const [dayOptions, setDayOptions] = useState<{ id: string; title: string }[]>([]);
    const [addDay, setAddDay] = useState('');

    const gridStart = addDays(month, -((month.getDay() + 6) % 7)); // Monday on or before the 1st
    const gridEnd = addDays(gridStart, 41);
    const gridStartKey = dateKey(gridStart);
    const gridEndKey = dateKey(gridEnd);

    useEffect(() => {
        if (!programs.some(p => p.id === planProgram)) setPlanProgram(programs[0]?.id || '');
        if (!programs.some(p => p.id === addProgram)) setAddProgram(programs[0]?.id || '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [programs]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setMessage('');
        async function load() {
            if (!clientId) { setEntries([]); setSessions([]); setLoading(false); return; }
            const db = supabase();
            const [sched, sess] = await Promise.all([
                db.from('scheduled_workouts')
                    .select('id,program_id,workout_day_id,scheduled_date,notes,workout_days(title),programs(name)')
                    .eq('client_id', clientId)
                    .gte('scheduled_date', gridStartKey)
                    .lte('scheduled_date', gridEndKey)
                    .order('scheduled_date'),
                db.from('workout_sessions')
                    .select('id,name,workout_day_id,completed_at')
                    .eq('client_id', clientId)
                    .not('completed_at', 'is', null)
                    .gte('completed_at', addDays(gridStart, -1).toISOString())
                    .lte('completed_at', addDays(gridEnd, 2).toISOString())
            ]);
            if (!active) return;
            if (sched.error) setMessage(sched.error.message);
            if (sess.error) setMessage(sess.error.message);
            setEntries(((sched.data || []) as unknown as Entry[]).map(e => ({
                ...e,
                workout_days: one(e.workout_days as unknown as { title: string } | { title: string }[] | null),
                programs: one(e.programs as unknown as { name: string } | { name: string }[] | null)
            })));
            setSessions((sess.data || []) as SessionRow[]);
            setLoading(false);
        }
        void load();
        return () => { active = false; };
    }, [clientId, gridStartKey, gridEndKey, refresh]);

    useEffect(() => {
        let active = true;
        setDayOptions([]);
        setAddDay('');
        if (!addProgram) return;
        void supabase().from('workout_days').select('id,title').eq('program_id', addProgram).order('position').then(({ data }) => {
            if (!active) return;
            setDayOptions(data || []);
            setAddDay(data?.[0]?.id || '');
        });
        return () => { active = false; };
    }, [addProgram]);

    const doneDates = new Set(sessions.map(s => dateKey(new Date(s.completed_at))));
    const byDate = new Map<string, Entry[]>();
    for (const e of entries) byDate.set(e.scheduled_date, [...(byDate.get(e.scheduled_date) || []), e]);
    const sessionsByDate = new Map<string, SessionRow[]>();
    for (const s of sessions) {
        const k = dateKey(new Date(s.completed_at));
        sessionsByDate.set(k, [...(sessionsByDate.get(k) || []), s]);
    }

    const monthEntries = entries.filter(e => fromKey(e.scheduled_date).getMonth() === month.getMonth());
    const pastPlanned = monthEntries.filter(e => e.scheduled_date <= todayKey);
    const pastDone = pastPlanned.filter(e => doneDates.has(e.scheduled_date)).length;

    async function run(action: () => Promise<void>, success?: string) {
        setBusy(true);
        setMessage('');
        try {
            await action();
            if (success) setMessage(success);
            setRefresh(n => n + 1);
        } catch (error) {
            setMessage((error as { message?: string } | null)?.message || t('Something went wrong'));
        } finally {
            setBusy(false);
        }
    }

    const schedule = () => run(async () => {
        const { data, error } = await supabase().rpc('schedule_program', {
            p_program: planProgram,
            p_start: planStart,
            p_weeks: planWeeks,
            p_weekdays: planWeekdays.slice().sort(),
            p_replace: planReplace
        });
        if (error) throw error;
        setShowPlanner(false);
        const start = fromKey(planStart);
        setMonth(new Date(start.getFullYear(), start.getMonth(), 1));
        setSelected(planStart);
        setMessage(t('{count} workouts scheduled.', { count: Number(data) }));
    });

    const addOne = () => run(async () => {
        const { error } = await supabase().from('scheduled_workouts').insert({
            client_id: clientId,
            program_id: addProgram,
            workout_day_id: addDay,
            scheduled_date: selected
        });
        if (error) throw error;
    }, t('Workout added.'));

    const remove = (entry: Entry) => run(async () => {
        const { error } = await supabase().from('scheduled_workouts').delete().eq('id', entry.id);
        if (error) throw error;
    });

    const clearFuture = () => run(async () => {
        if (!window.confirm(t('Remove all planned workouts from the selected day onwards for this client?'))) return;
        const { error } = await supabase().from('scheduled_workouts').delete().eq('client_id', clientId).gte('scheduled_date', selected);
        if (error) throw error;
    }, t('Planned workouts removed.'));

    const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
    useEffect(() => {
        if (!focusDetail || loading || focused.current) return;
        focused.current = true;
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [focusDetail, loading]);

    const selectedEntries = byDate.get(selected) || [];
    const selectedSessions = sessionsByDate.get(selected) || [];
    const monthLabel = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const selectedLabel = fromKey(selected).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

    return (
        <section className="space-y-4">
            <div className="card space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3">
                    <div>
                        <p className="text-xs text-teal-400 font-semibold tracking-widest">HC PERFORMANCE</p>
                        <h2 className="text-2xl font-bold">{t('Training Calendar')}</h2>
                        {pastPlanned.length > 0 && (
                            <p className="text-sm text-slate-400">{t('This month: {done} of {total} planned workouts completed so far', { done: pastDone, total: pastPlanned.length })}</p>
                        )}
                    </div>
                    {isTrainer && <button className="btn" disabled={!programs.length} onClick={() => setShowPlanner(v => !v)}>
                        {showPlanner ? t('Close planner') : t('Schedule program')}
                    </button>}
                </div>

                {isTrainer && !programs.length && <p className="muted text-sm">{t('This client has no program yet. Create one in Workout Library or Programs first.')}</p>}

                {isTrainer && showPlanner && (
                    <div className="rounded-xl border border-teal-500/40 bg-slate-900 p-4 space-y-3">
                        <p className="text-sm text-slate-300">{t('The program days are placed in order on the selected weekdays and repeat until the end date.')}</p>
                        <div className="grid md:grid-cols-3 gap-3">
                            <div><label className="label">{t('Program')}</label>
                                <select value={planProgram} onChange={e => setPlanProgram(e.target.value)}>
                                    {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select></div>
                            <div><label className="label">{t('Start date')}</label>
                                <input type="date" value={planStart} onChange={e => setPlanStart(e.target.value)} /></div>
                            <div><label className="label">{t('Weeks')}</label>
                                <input type="number" min="1" max="52" value={planWeeks} onChange={e => setPlanWeeks(Number(e.target.value))} /></div>
                        </div>
                        <div>
                            <label className="label">{t('Training days')}</label>
                            <div className="grid grid-cols-7 gap-1">
                                {WEEKDAYS.map((label, i) => {
                                    const value = i + 1;
                                    const on = planWeekdays.includes(value);
                                    return (
                                        <button key={label} type="button" aria-pressed={on}
                                            onClick={() => setPlanWeekdays(prev => on ? prev.filter(x => x !== value) : [...prev, value])}
                                            className={`rounded-lg py-2 text-sm font-semibold border ${on ? 'bg-teal-400 text-slate-950 border-teal-300' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <label className="flex gap-2 items-center text-sm">
                            <input className="!w-auto" type="checkbox" checked={planReplace} onChange={e => setPlanReplace(e.target.checked)} />
                            {t("Replace this program's planned workouts from the start date")}
                        </label>
                        <button className="btn w-full" disabled={busy || !planProgram || !planStart || !planWeekdays.length || planWeeks < 1 || planWeeks > 52} onClick={schedule}>
                            {busy ? t('Scheduling...') : planWeeks === 1 ? t('Schedule 1 week') : t('Schedule {count} weeks', { count: planWeeks })}
                        </button>
                    </div>
                )}

                {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}

                <div className="flex items-center justify-between">
                    <button className="btn2" aria-label={t('Previous month')} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}><span className="inline-block rtl:rotate-180">‹</span></button>
                    <div className="text-center">
                        <p className="font-bold text-lg">{monthLabel}</p>
                        <button className="text-xs text-teal-400 underline" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(todayKey); }}>{t('Today')}</button>
                    </div>
                    <button className="btn2" aria-label={t('Next month')} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}><span className="inline-block rtl:rotate-180">›</span></button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
                    {WEEKDAYS.map(d => <div key={d}>{d}</div>)}
                </div>
                <div className={`grid grid-cols-7 gap-1 ${loading ? 'opacity-50' : ''}`}>
                    {days.map(day => {
                        const key = dateKey(day);
                        const inMonth = day.getMonth() === month.getMonth();
                        const list = byDate.get(key) || [];
                        const extra = !list.length && doneDates.has(key);
                        return (
                            <button key={key} type="button" onClick={() => setSelected(key)}
                                className={`min-h-[64px] md:min-h-[86px] rounded-lg border p-1 text-start align-top transition-colors
                                    ${selected === key ? 'border-teal-400' : 'border-slate-700'}
                                    ${inMonth ? 'bg-slate-800' : 'bg-slate-900 opacity-50'}`}>
                                <span className={`text-xs ${key === todayKey ? 'rounded-full bg-teal-400 text-slate-950 px-1.5 font-bold' : 'text-slate-400'}`}>{day.getDate()}</span>
                                <div className="mt-1 space-y-0.5">
                                    {list.slice(0, 2).map(e => (
                                        <div key={e.id} className={`truncate rounded border px-1 text-[10px] md:text-xs ${STATUS_STYLE[statusOf(e, doneDates, todayKey)]}`}>
                                            {e.workout_days?.title || t('Workout')}
                                        </div>
                                    ))}
                                    {list.length > 2 && <div className="text-[10px] text-slate-400">+{list.length - 2}</div>}
                                    {extra && <div className="truncate rounded border px-1 text-[10px] md:text-xs bg-green-500/20 text-green-300 border-green-500/40">✓ {t('Trained')}</div>}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                    {(['upcoming', 'today', 'done', 'missed'] as Status[]).map(s => (
                        <span key={s} className="flex items-center gap-1"><span className={`inline-block h-3 w-3 rounded border ${STATUS_STYLE[s]}`} />{t(STATUS_LABEL[s])}</span>
                    ))}
                </div>
            </div>

            <div ref={detailRef} className="card space-y-3 scroll-mt-4">
                <h3 className="text-lg font-bold">{selectedLabel}</h3>
                {!selectedEntries.length && !selectedSessions.length && <p className="muted text-sm">{t('No workout planned for this day.')}</p>}
                {selectedEntries.map(e => {
                    const status = statusOf(e, doneDates, todayKey);
                    return (
                        <div key={e.id} className="bg-slate-800 rounded-xl p-3 flex flex-wrap justify-between items-center gap-2">
                            <div>
                                <p className="font-semibold">{e.workout_days?.title || t('Workout')}</p>
                                <p className="text-xs text-slate-400">{e.programs?.name || t('Program')} · <span className={status === 'missed' ? 'text-amber-300' : status === 'done' ? 'text-green-300' : 'text-teal-300'}>{t(STATUS_LABEL[status])}</span></p>
                            </div>
                            <div className="flex gap-2">
                                {onStart && status !== 'done' && e.scheduled_date >= todayKey && (
                                    <button className="btn text-sm" onClick={() => onStart(e.program_id, e.workout_day_id)}>{t('Start workout')}</button>
                                )}
                                {isTrainer && <button className="btn2 text-sm" disabled={busy} onClick={() => remove(e)}>{t('Remove')}</button>}
                            </div>
                            <DayExercises dayId={e.workout_day_id} />
                        </div>
                    );
                })}
                {selectedSessions.map(s => (
                    <p key={s.id} className="text-sm text-green-300">✓ {t('Completed: {name} at {time}', { name: s.name || t('Workout'), time: new Date(s.completed_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}</p>
                ))}

                {isTrainer && programs.length > 0 && (
                    <div className="border-t border-slate-700 pt-3 space-y-2">
                        <p className="text-sm font-semibold">{t('Add a workout on this day')}</p>
                        <div className="grid md:grid-cols-3 gap-2">
                            <select value={addProgram} onChange={e => setAddProgram(e.target.value)}>
                                {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                            <select value={addDay} onChange={e => setAddDay(e.target.value)}>
                                {dayOptions.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
                            </select>
                            <button className="btn" disabled={busy || !addProgram || !addDay} onClick={addOne}>{t('Add')}</button>
                        </div>
                        {entries.some(e => e.scheduled_date >= selected) && (
                            <button className="text-xs text-red-400 underline" disabled={busy} onClick={clearFuture}>{t('Remove all planned workouts from this day onwards')}</button>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}

/** Exercise list of a workout day (name, sets × reps). */
function DayExercises({ dayId }: { dayId: string }) {
    const { t } = useT();
    const [rows, setRows] = useState<{ id: string; sets: number; reps: string; name: string }[] | null>(null);
    useEffect(() => {
        let active = true;
        supabase().from('workout_exercises').select('id,sets,reps,position,exercises(name)').eq('workout_day_id', dayId).order('position')
            .then(({ data }) => {
                if (!active) return;
                setRows(((data || []) as unknown as { id: string; sets: number; reps: string; exercises: { name: string } | { name: string }[] | null }[])
                    .map(r => ({ id: r.id, sets: r.sets, reps: r.reps, name: one(r.exercises)?.name || t('Exercise') })));
            });
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dayId]);
    if (!rows) return <p className="w-full text-xs text-slate-500">{t('Loading exercises...')}</p>;
    if (!rows.length) return null;
    return (
        <ol className="w-full space-y-1 border-t border-slate-700 pt-2">
            {rows.map((r, i) => (
                <li key={r.id} className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate"><span className="text-slate-500">{i + 1}.</span> {r.name}</span>
                    <span dir="ltr" className="shrink-0 text-slate-400">{r.sets} × {r.reps}</span>
                </li>
            ))}
        </ol>
    );
}

/** Student home card: today's planned workout (or the next one). */
export function TodayWorkout({ clientId, onStart, onOpenCalendar }: {
    clientId: string;
    onStart: (programId: string, dayId: string) => void;
    onOpenCalendar: () => void;
}) {
    const { t, locale } = useT();
    const [today, setToday] = useState<Entry[]>([]);
    const [next, setNext] = useState<Entry | null>(null);
    const [doneToday, setDoneToday] = useState(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let active = true;
        async function load() {
            const db = supabase();
            const todayKey = dateKey(new Date());
            const start = new Date(); start.setHours(0, 0, 0, 0);
            const [upcoming, sess] = await Promise.all([
                db.from('scheduled_workouts')
                    .select('id,program_id,workout_day_id,scheduled_date,notes,workout_days(title),programs(name)')
                    .eq('client_id', clientId)
                    .gte('scheduled_date', todayKey)
                    .order('scheduled_date')
                    .limit(10),
                db.from('workout_sessions').select('id', { count: 'exact', head: true })
                    .eq('client_id', clientId).not('completed_at', 'is', null).gte('completed_at', start.toISOString())
            ]);
            if (!active) return;
            const list = ((upcoming.data || []) as unknown as Entry[]).map(e => ({
                ...e,
                workout_days: one(e.workout_days as unknown as { title: string } | { title: string }[] | null),
                programs: one(e.programs as unknown as { name: string } | { name: string }[] | null)
            }));
            setToday(list.filter(e => e.scheduled_date === todayKey));
            setNext(list.find(e => e.scheduled_date > todayKey) || null);
            setDoneToday((sess.count ?? 0) > 0);
            setReady(true);
        }
        void load();
        return () => { active = false; };
    }, [clientId]);

    if (!ready || (!today.length && !next)) return null;

    return (
        <div className="card border-teal-500/40 space-y-3">
            <p className="text-xs text-teal-400 font-semibold tracking-widest">{t("TODAY'S WORKOUT")}</p>
            {today.length ? today.map(e => (
                <div key={e.id} className="flex flex-wrap justify-between items-center gap-3">
                    <div>
                        <p className="text-xl font-bold">{e.workout_days?.title || t('Workout')}</p>
                        <p className="text-sm text-slate-400">{e.programs?.name}</p>
                    </div>
                    {doneToday
                        ? <span className="text-green-300 font-semibold">✓ {t('Done today')}</span>
                        : <button className="btn" onClick={() => onStart(e.program_id, e.workout_day_id)}>{t('Start workout')}</button>}
                </div>
            )) : <p className="text-lg font-semibold">{t('Rest day')}</p>}
            {next && (
                <p className="text-sm text-slate-400">
                    {t('Next')}: <span className="text-slate-200">{next.workout_days?.title}</span> · {fromKey(next.scheduled_date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' })}
                </p>
            )}
            <button className="text-sm text-teal-400 underline" onClick={onOpenCalendar}>{t('Open calendar')}</button>
        </div>
    );
}
