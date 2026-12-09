'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { PACKAGE_SELECT, packageUsed, packageLeft, type PackageRow } from './SessionPackages';
import CancelSession from './CancelSession';

type Program = { id: string; name: string };

type Entry = {
    id: string;
    program_id: string | null;
    workout_day_id: string | null;
    title: string | null;
    scheduled_date: string;
    start_time: string | null;
    notes: string | null;
    workout_days: { title: string } | null;
    programs: { name: string } | null;
};

type SessionRow = { id: string; name: string | null; workout_day_id: string | null; completed_at: string; logged_by: string | null };

type ClassStatus = 'done' | 'missed' | 'cancelled';
type ClassLog = { id: string; class_date: string; status: ClassStatus; note: string | null; usage_id: string | null };
const CLASS_LABEL: Record<ClassStatus, string> = { done: 'Class done', missed: 'Client missed', cancelled: 'Cancelled' };
const CLASS_ICON: Record<ClassStatus, string> = { done: '✓', missed: '✗', cancelled: '⊘' };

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
    // Coach: class log and package summary
    const [classLogs, setClassLogs] = useState<ClassLog[]>([]);
    const [packages, setPackages] = useState<PackageRow[]>([]);
    const [upcoming, setUpcoming] = useState(0);
    const [doneThisMonth, setDoneThisMonth] = useState(0);
    const detailRef = useRef<HTMLDivElement>(null);
    const focused = useRef(false);

    // Coach: schedule a whole program
    const [showPlanner, setShowPlanner] = useState(false);
    const [planProgram, setPlanProgram] = useState(programs[0]?.id || '');
    const [planStart, setPlanStart] = useState(todayKey);
    const [planWeeks, setPlanWeeks] = useState(8);
    const [planWeekdays, setPlanWeekdays] = useState<number[]>([1, 3, 5]);
    const [planReplace, setPlanReplace] = useState(true);
    const [planTime, setPlanTime] = useState('');
    // Cancel a session (coach or client)
    const [cancelDate, setCancelDate] = useState('');
    const [noticeHours, setNoticeHours] = useState(24);

    // Coach: add one workout on the selected day
    const [addProgram, setAddProgram] = useState(programs[0]?.id || '');
    const [dayOptions, setDayOptions] = useState<{ id: string; title: string }[]>([]);
    const [addDay, setAddDay] = useState('');
    const [addTime, setAddTime] = useState('');
    // Coach: book a session without a workout
    const [bookTime, setBookTime] = useState('');
    const [bookTitle, setBookTitle] = useState('');
    const [bookWeeks, setBookWeeks] = useState(4);
    const [bookDays, setBookDays] = useState<number[]>([]); // 1 = Monday ... 7 = Sunday
    const weekdayOf = (key: string) => ((fromKey(key).getDay() + 6) % 7) + 1;
    // Start with the weekday of the selected day.
    useEffect(() => { setBookDays(prev => prev.length ? prev : [weekdayOf(selected)]); }, [selected]);

    // Client: notice hours of their package (coach: from the loaded packages).
    useEffect(() => {
        if (isTrainer) return;
        void supabase().rpc('my_packages').then(({ data }) => {
            const first = (data || [])[0] as { cancel_notice_hours?: number } | undefined;
            if (first?.cancel_notice_hours !== undefined) setNoticeHours(first.cancel_notice_hours);
        });
    }, [isTrainer, refresh]);
    useEffect(() => { if (isTrainer && packages[0]) setNoticeHours(packages[0].cancel_notice_hours ?? 24); }, [isTrainer, packages]);
    useEffect(() => { setCancelDate(''); }, [selected]);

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
                    .select('id,program_id,workout_day_id,scheduled_date,start_time,title,notes,workout_days(title),programs(name)')
                    .eq('client_id', clientId)
                    .gte('scheduled_date', gridStartKey)
                    .lte('scheduled_date', gridEndKey)
                    .order('scheduled_date'),
                db.from('workout_sessions')
                    .select('id,name,workout_day_id,completed_at,logged_by')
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
            if (isTrainer) {
                const monthStart = dateKey(new Date(month.getFullYear(), month.getMonth(), 1));
                const monthEnd = dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0));
                const [logs, packs, next, doneMonth] = await Promise.all([
                    db.from('class_logs').select('id,class_date,status,note,usage_id').eq('client_id', clientId)
                        .gte('class_date', gridStartKey).lte('class_date', gridEndKey),
                    db.from('session_packages').select(PACKAGE_SELECT).eq('client_id', clientId).eq('status', 'active').order('created_at'),
                    db.from('scheduled_workouts').select('id', { count: 'exact', head: true }).eq('client_id', clientId).gte('scheduled_date', dateKey(new Date())),
                    db.from('class_logs').select('id', { count: 'exact', head: true }).eq('client_id', clientId).eq('status', 'done')
                        .gte('class_date', monthStart).lte('class_date', monthEnd)
                ]);
                if (!active) return;
                setClassLogs((logs.data || []) as ClassLog[]);
                setPackages((packs.data || []) as unknown as PackageRow[]);
                setUpcoming(next.count ?? 0);
                setDoneThisMonth(doneMonth.count ?? 0);
            }
            setLoading(false);
        }
        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

    const logByDate = new Map(classLogs.map(l => [l.class_date, l]));
    const doneDates = new Set([
        ...sessions.map(s => dateKey(new Date(s.completed_at))),
        ...classLogs.filter(l => l.status === 'done').map(l => l.class_date)
    ]);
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
        if (planTime) {
            await supabase().from('scheduled_workouts').update({ start_time: planTime })
                .eq('client_id', clientId).eq('program_id', planProgram).gte('scheduled_date', planStart).is('start_time', null);
        }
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
            scheduled_date: selected,
            start_time: addTime || null
        });
        if (error) throw error;
    }, t('Workout added.'));

    // Every chosen weekday from the selected day, for the chosen number of weeks.
    const bookDates = (() => {
        const out: string[] = [];
        const start = fromKey(selected);
        for (let i = 0; i < bookWeeks * 7; i++) {
            const d = addDays(start, i);
            if (bookDays.includes(((d.getDay() + 6) % 7) + 1)) out.push(dateKey(d));
        }
        return out;
    })();

    const book = () => {
        if (!bookTime && !window.confirm(t('No time chosen. The cancellation deadline needs the session time. Book anyway?'))) return;
        return bookNow();
    };
    const bookNow = () => run(async () => {
        const taken = new Set(entries.filter(e => !e.program_id && e.start_time?.slice(0, 5) === (bookTime || undefined)).map(e => e.scheduled_date));
        const rows = bookDates.filter(d => !taken.has(d)).map(d => ({
            client_id: clientId,
            scheduled_date: d,
            start_time: bookTime || null,
            title: bookTitle.trim() || null
        }));
        if (!rows.length) return;
        const { error } = await supabase().from('scheduled_workouts').insert(rows);
        if (error) throw error;
        setBookTitle('');
    }, bookDates.length > 1 ? t('{count} sessions booked.', { count: bookDates.length }) : t('Session booked.'));

    const setTime = (entry: Entry, time: string) => run(async () => {
        const { error } = await supabase().from('scheduled_workouts').update({ start_time: time || null }).eq('id', entry.id);
        if (error) throw error;
    });

    const moveTo = (entry: Entry, date: string) => run(async () => {
        const { error } = await supabase().from('scheduled_workouts').update({ scheduled_date: date }).eq('id', entry.id);
        if (error) throw error;
        setSelected(date);
        setMonth(new Date(fromKey(date).getFullYear(), fromKey(date).getMonth(), 1));
    }, t('Session moved.'));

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

                {isTrainer && <ClassSummary packages={packages} upcoming={upcoming} doneThisMonth={doneThisMonth} />}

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
                        <div className="max-w-[200px]"><label className="label">{t('Session time (optional)')}</label>
                            <input type="time" value={planTime} onChange={e => setPlanTime(e.target.value)} /></div>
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
                        const log = isTrainer ? logByDate.get(key) : undefined;
                        const extra = !list.length && doneDates.has(key) && !log;
                        return (
                            <button key={key} type="button" onClick={() => setSelected(key)}
                                className={`min-h-[64px] md:min-h-[86px] rounded-lg border p-1 text-start align-top transition-colors
                                    ${selected === key ? 'border-teal-400' : 'border-slate-700'}
                                    ${inMonth ? 'bg-slate-800' : 'bg-slate-900 opacity-50'}`}>
                                <span className={`text-xs ${key === todayKey ? 'rounded-full bg-teal-400 text-slate-950 px-1.5 font-bold' : 'text-slate-400'}`}>{day.getDate()}</span>
                                <div className="mt-1 space-y-0.5">
                                    {list.slice(0, 2).map(e => (
                                        <div key={e.id} className={`truncate rounded border px-1 text-[10px] md:text-xs ${STATUS_STYLE[statusOf(e, doneDates, todayKey)]}`}>
                                            {e.start_time ? `${e.start_time.slice(0, 5)} ` : ''}{e.workout_days?.title || e.title || t('Session')}
                                        </div>
                                    ))}
                                    {list.length > 2 && <div className="text-[10px] text-slate-400">+{list.length - 2}</div>}
                                    {extra && <div className="truncate rounded border px-1 text-[10px] md:text-xs bg-green-500/20 text-green-300 border-green-500/40">✓ {t('Trained')}</div>}
                                    {log && <div className={`truncate rounded border px-1 text-[10px] md:text-xs ${log.status === 'done' ? 'bg-green-500/20 text-green-300 border-green-500/40' : log.status === 'missed' ? 'bg-red-500/15 text-red-300 border-red-500/40' : 'bg-slate-700 text-slate-300 border-slate-600'}`}>{CLASS_ICON[log.status]} {t(log.status === 'done' ? 'Class' : CLASS_LABEL[log.status])}{log.note ? ' 📝' : ''}</div>}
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
                                <p className="font-semibold">{e.start_time && <span className="text-teal-300">🕒 {e.start_time.slice(0, 5)} · </span>}{e.workout_days?.title || e.title || t('Session')}</p>
                                <p className="text-xs text-slate-400">{e.program_id ? (e.programs?.name || t('Program')) : `📅 ${t('Booked session')}`} · <span className={status === 'missed' ? 'text-amber-300' : status === 'done' ? 'text-green-300' : 'text-teal-300'}>{t(STATUS_LABEL[status])}</span></p>
                            </div>
                            <div className="flex gap-2">
                                {onStart && e.program_id && e.workout_day_id && status !== 'done' && e.scheduled_date >= todayKey && (
                                    <button className="btn text-sm" onClick={() => onStart(e.program_id!, e.workout_day_id!)}>{t('Start workout')}</button>
                                )}
                                {isTrainer && <input type="time" aria-label={t('Session time')} className="!w-auto !py-1 text-sm" defaultValue={(e.start_time || '').slice(0, 5)}
                                    onBlur={ev => { if (ev.target.value !== (e.start_time || '').slice(0, 5)) setTime(e, ev.target.value); }} />}
                                {isTrainer && <input type="date" aria-label={t('Move to another day')} title={t('Move to another day')} className="!w-auto !py-1 text-sm" disabled={busy} value={e.scheduled_date}
                                    onChange={ev => { if (ev.target.value && ev.target.value !== e.scheduled_date) void moveTo(e, ev.target.value); }} />}
                                {isTrainer && <button className="btn2 text-sm" disabled={busy} onClick={() => remove(e)}>{t('Remove')}</button>}
                            </div>
                            {e.workout_day_id && <DayExercises dayId={e.workout_day_id} />}
                        </div>
                    );
                })}
                {selectedSessions.map(s => (
                    <p key={s.id} className="text-sm text-green-300">✓ {t('Completed: {name} at {time}', { name: s.name || t('Workout'), time: new Date(s.completed_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}</p>
                ))}

                {selectedEntries.length > 0 && (isTrainer || selected >= todayKey) && !doneDates.has(selected) && (cancelDate === selected
                    ? <CancelSession key={selected} clientId={clientId} isCoach={isTrainer} noticeHours={noticeHours} defaultDate={selected}
                        defaultTime={selectedEntries.find(x => x.start_time)?.start_time || null}
                        onDone={() => setRefresh(n => n + 1)} onClose={() => setCancelDate('')} />
                    : <button className="btn2 text-sm" onClick={() => setCancelDate(selected)}>❌ {t('Cancel this session')}</button>)}

                {isTrainer && <ClassLogForm
                    key={`${clientId}:${selected}:${logByDate.get(selected)?.id || 'new'}`}
                    clientId={clientId}
                    date={selected}
                    log={logByDate.get(selected)}
                    alreadyCounted={selectedSessions.some(s => s.logged_by && s.logged_by !== clientId)}
                    hasPackage={packages.length > 0}
                    future={selected > todayKey}
                    onSaved={() => setRefresh(n => n + 1)}
                />}

                {isTrainer && (
                    <div className="border-t border-slate-700 pt-3 space-y-2">
                        <p className="text-sm font-semibold">📅 {t('Book a session (no workout needed)')}</p>
                        <div>
                            <label className="label">{t('Days of the week')}</label>
                            <div className="grid grid-cols-7 gap-1">
                                {WEEKDAYS.map((label, i) => {
                                    const value = i + 1;
                                    const on = bookDays.includes(value);
                                    return <button key={label} type="button" aria-pressed={on}
                                        onClick={() => setBookDays(prev => on ? prev.filter(x => x !== value) : [...prev, value])}
                                        className={`rounded-lg py-2 text-sm font-semibold border ${on ? 'bg-teal-400 text-slate-950 border-teal-300' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>{label}</button>;
                                })}
                            </div>
                        </div>
                        <div className="grid gap-2 grid-cols-2 md:grid-cols-[120px_1fr_170px]">
                            <div><label className="label">{t('Time')}</label><input type="time" value={bookTime} onChange={e => setBookTime(e.target.value)} /></div>
                            <div><label className="label">{t('For how long')}</label>
                                <select value={bookWeeks} onChange={e => setBookWeeks(Number(e.target.value))}>
                                    {[1, 2, 3, 4, 6, 8, 10, 12, 16, 26].map(n => <option key={n} value={n}>{n === 1 ? t('1 week') : t('{count} weeks', { count: n })}</option>)}
                                </select>
                            </div>
                            <div className="col-span-2 md:col-span-1"><label className="label">{t('Title (optional)')}</label><input placeholder={t('e.g. Personal training')} maxLength={120} value={bookTitle} onChange={e => setBookTitle(e.target.value)} /></div>
                        </div>
                        <p className="text-xs text-slate-400">{bookDates.length
                            ? t('{count} sessions from {from} to {to}.', { count: bookDates.length, from: fromKey(bookDates[0]).toLocaleDateString(locale, { day: 'numeric', month: 'short' }), to: fromKey(bookDates[bookDates.length - 1]).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) })
                            : t('Choose at least one day of the week.')}</p>
                        <button className="btn w-full sm:w-auto" disabled={busy || !bookDates.length} onClick={book}>📅 {t('Book {count} sessions', { count: bookDates.length })}</button>
                    </div>
                )}

                {isTrainer && programs.length > 0 && (
                    <div className="border-t border-slate-700 pt-3 space-y-2">
                        <p className="text-sm font-semibold">{t('Add a workout on this day')}</p>
                        <div className="grid md:grid-cols-4 gap-2">
                            <select value={addProgram} onChange={e => setAddProgram(e.target.value)}>
                                {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                            <select value={addDay} onChange={e => setAddDay(e.target.value)}>
                                {dayOptions.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
                            </select>
                            <input type="time" aria-label={t('Session time')} value={addTime} onChange={e => setAddTime(e.target.value)} />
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
                    .select('id,program_id,workout_day_id,scheduled_date,start_time,title,notes,workout_days(title),programs(name)')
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
                        <p className="text-xl font-bold">{e.workout_days?.title || e.title || t('Session')}</p>
                        <p className="text-sm text-slate-400">{e.programs?.name}</p>
                    </div>
                    {doneToday
                        ? <span className="text-green-300 font-semibold">✓ {t('Done today')}</span>
                        : e.program_id && e.workout_day_id
                            ? <button className="btn" onClick={() => onStart(e.program_id!, e.workout_day_id!)}>{t('Start workout')}</button>
                            : e.start_time ? <span className="text-teal-300 font-semibold">🕒 {e.start_time.slice(0, 5)}</span> : null}
                </div>
            )) : <p className="text-lg font-semibold">{t('Rest day')}</p>}
            {next && (
                <p className="text-sm text-slate-400">
                    {t('Next')}: <span className="text-slate-200">{next.workout_days?.title || next.title || t('Session')}</span> · {fromKey(next.scheduled_date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' })}
                </p>
            )}
            <button className="text-sm text-teal-400 underline" onClick={onOpenCalendar}>{t('Open calendar')}</button>
        </div>
    );
}


/** Coach: package and class counts at the top of the client's calendar. */
function ClassSummary({ packages, upcoming, doneThisMonth }: { packages: PackageRow[]; upcoming: number; doneThisMonth: number }) {
    const { t } = useT();
    const p = packages[0];
    const total = p?.total_sessions || 0;
    const used = p ? packageUsed(p) : 0;
    const left = p ? packageLeft(p) : 0;
    const Box = ({ label, value, tone = '' }: { label: string; value: string | number; tone?: string }) => (
        <div className="rounded-xl bg-slate-800 p-3 text-center">
            <p className={`text-2xl font-bold ${tone}`}>{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );
    return <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
        <p className="text-sm font-semibold">💳 {p ? `${p.name}` : t('No active package')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {p && <Box label={t('Sessions booked')} value={total} />}
            {p && <Box label={t('Sessions done')} value={used} tone="text-green-300" />}
            {p && <Box label={t('Sessions left')} value={left} tone={left <= 2 ? 'text-amber-300' : 'text-teal-300'} />}
            <Box label={t('Scheduled from today')} value={upcoming} />
            {!p && <Box label={t('Classes done this month')} value={doneThisMonth} tone="text-green-300" />}
        </div>
        {p && p.total_sessions > 0 && <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-teal-400" style={{ width: `${Math.min(100, (used / total) * 100)}%` }} />
        </div>}
        {!p && <p className="text-xs text-slate-500">{t('Create a package in the client\'s Package tab to count sessions automatically.')}</p>}
        {packages.length > 1 && <p className="text-xs text-slate-500">{t('{count} active packages. Sessions count on the oldest first.', { count: packages.length })}</p>}
    </div>;
}

/** Coach: note the class of the selected day (done / missed / cancelled + what was trained). */
function ClassLogForm({ clientId, date, log, alreadyCounted, hasPackage, future, onSaved }: {
    clientId: string;
    date: string;
    log?: ClassLog;
    alreadyCounted: boolean;
    hasPackage: boolean;
    future: boolean;
    onSaved: () => void;
}) {
    const { t } = useT();
    const [open, setOpen] = useState(!!log);
    const [status, setStatus] = useState<ClassStatus>(log?.status || 'done');
    const [note, setNote] = useState(log?.note || '');
    const [count, setCount] = useState(log ? !!log.usage_id : hasPackage && !alreadyCounted);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function save() {
        setBusy(true); setError('');
        const { error: e } = await supabase().rpc('save_class_log', {
            p_client: clientId, p_date: date, p_status: status, p_note: note, p_count: status === 'done' && count
        });
        setBusy(false);
        if (e) { setError(e.message); return; }
        onSaved();
    }

    async function remove() {
        if (!log || !window.confirm(t('Delete the note for this class?'))) return;
        setBusy(true);
        const { error: e } = await supabase().rpc('delete_class_log', { p_id: log.id });
        setBusy(false);
        if (e) { setError(e.message); return; }
        onSaved();
    }

    if (!open) return <div className="border-t border-slate-700 pt-3">
        <button className="btn2 w-full sm:w-auto" onClick={() => setOpen(true)}>📝 {future ? t('Add a note for this day') : t('Log this class')}</button>
    </div>;

    return <div className="space-y-3 border-t border-slate-700 pt-3">
        <p className="text-sm font-semibold">📝 {t('Class log')}</p>
        <div className="grid grid-cols-3 gap-2">
            {(['done', 'missed', 'cancelled'] as ClassStatus[]).map(v => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}
                className={`rounded-xl border px-2 py-2 text-sm font-semibold ${status === v
                    ? v === 'done' ? 'border-green-400 bg-green-500/20 text-green-200' : v === 'missed' ? 'border-red-400 bg-red-500/15 text-red-200' : 'border-slate-400 bg-slate-700 text-slate-100'
                    : 'border-slate-700 bg-slate-800 text-slate-400'}`}>
                {CLASS_ICON[v]} {t(CLASS_LABEL[v])}
            </button>)}
        </div>
        <textarea rows={4} maxLength={3000} value={note} onChange={e => setNote(e.target.value)}
            placeholder={t('What was trained, how the client felt, loads, anything to remember...')} />
        {status === 'done' && hasPackage && <label className="flex items-start gap-2 text-sm">
            <input className="!w-auto mt-1" type="checkbox" checked={count} onChange={e => setCount(e.target.checked)} />
            <span>{t('Count this class on the package')}
                {alreadyCounted && !log?.usage_id && <span className="block text-xs text-amber-300">{t('A workout you logged in the app on this day was already counted.')}</span>}
            </span>
        </label>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={busy} onClick={() => void save()}>{busy ? t('Please wait...') : t('Save')}</button>
            {log && <button className="rounded-lg border border-red-500/50 px-4 py-2 text-sm text-red-400" disabled={busy} onClick={() => void remove()}>{t('Delete')}</button>}
            {!log && <button className="btn2" onClick={() => setOpen(false)}>{t('Cancel')}</button>}
        </div>
    </div>;
}
