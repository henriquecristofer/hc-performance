'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT, type TFunction } from '@/lib/i18n';

type Student = { id: string; full_name: string };

type SessionRow = {
    id: string;
    client_id: string;
    started_at: string;
    completed_at: string;
    energy_before: number | null;
    fatigue_after: number | null;
    set_logs: { exercise_id: string; weight_kg: number; reps: number }[];
};

type Period = 7 | 30 | 90;

const DAY = 24 * 60 * 60 * 1000;

function average(values: number[]) {
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function volumeOf(session: SessionRow) {
    return (session.set_logs || []).reduce((t, s) => t + Number(s.weight_kg) * Number(s.reps), 0);
}

/** Local calendar date as YYYY-MM-DD. */
function localKey(date: Date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function daysAgoLabel(days: number | null, t: TFunction) {
    if (days === null) return t('Never');
    if (days === 0) return t('Today');
    if (days === 1) return t('Yesterday');
    return t('{count} days ago', { count: days });
}

function summarize(clientSessions: SessionRow[], period: Period, now: number, schedule: string[], t: TFunction) {
    const start = now - period * DAY;
    const prevStart = now - 2 * period * DAY;
    const inPeriod = clientSessions.filter(s => Date.parse(s.completed_at) >= start);
    const inPrevious = clientSessions.filter(s => {
        const t = Date.parse(s.completed_at);
        return t >= prevStart && t < start;
    });

    const last = clientSessions.reduce<number | null>((best, s) => {
        const t = Date.parse(s.completed_at);
        return best === null || t > best ? t : best;
    }, null);
    const daysSinceLast = last === null ? null : Math.floor((now - last) / DAY);

    const energy = average(inPeriod.map(s => s.energy_before).filter((v): v is number => typeof v === 'number'));
    const fatigue = average(inPeriod.map(s => s.fatigue_after).filter((v): v is number => typeof v === 'number'));

    const volume = inPeriod.reduce((t, s) => t + volumeOf(s), 0);
    const previousVolume = inPrevious.reduce((t, s) => t + volumeOf(s), 0);

    // Personal records: best weight in the period beats the best weight before the period.
    const bestBefore = new Map<string, number>();
    const bestDuring = new Map<string, number>();
    for (const s of clientSessions) {
        const target = Date.parse(s.completed_at) >= start ? bestDuring : bestBefore;
        for (const set of s.set_logs || []) {
            target.set(set.exercise_id, Math.max(target.get(set.exercise_id) ?? 0, Number(set.weight_kg)));
        }
    }
    let records = 0;
    bestDuring.forEach((weight, exerciseId) => {
        const before = bestBefore.get(exerciseId);
        if (before !== undefined && weight > before) records++;
    });

    // Adherence: planned workouts (calendar) in the period, up to today, that have a completed workout on that date.
    const todayKey = localKey(new Date(now));
    const periodStartKey = localKey(new Date(start));
    const trainedDates = new Set(clientSessions.map(s => localKey(new Date(s.completed_at))));
    // Today's planned workout only counts once it is done (the day is not over yet).
    const planned = schedule.filter(d => d > periodStartKey && (d < todayKey || (d === todayKey && trainedDates.has(d))));
    const plannedDone = planned.filter(d => trainedDates.has(d)).length;
    const adherence = planned.length ? Math.round(plannedDone / planned.length * 100) : null;

    const flags: string[] = [];
    if (adherence !== null && planned.length >= 3 && adherence < 60) flags.push(t('Adherence {pct}% ({done}/{total} planned)', { pct: adherence, done: plannedDone, total: planned.length }));
    if (daysSinceLast === null) flags.push(t('No completed workouts yet'));
    else if (daysSinceLast >= 7) flags.push(t('No workout in {count} days', { count: daysSinceLast }));
    if (fatigue !== null && fatigue >= 4) flags.push(t('High reported fatigue'));
    if (energy !== null && energy <= 2) flags.push(t('Low reported energy'));
    if (inPeriod.length >= 2 && inPrevious.length >= 2 && previousVolume > 0 && volume < previousVolume * 0.6) {
        flags.push(t('Volume down >40% vs previous period'));
    }

    return {
        sessions: inPeriod.length,
        perWeek: inPeriod.length / (period / 7),
        daysSinceLast,
        energy,
        fatigue,
        volume,
        volumeChange: previousVolume > 0 ? ((volume - previousVolume) / previousVolume) * 100 : null,
        records,
        adherence,
        planned: planned.length,
        plannedDone,
        flags
    };
}

export default function CoachIntelligence({
    students,
    onOpenClient
}: {
    students: Student[];
    onOpenClient: (clientId: string) => void;
}) {
    const { t, locale } = useT();
    const [sessions, setSessions] = useState<SessionRow[]>([]);
    const [schedule, setSchedule] = useState<{ client_id: string; scheduled_date: string }[]>([]);
    const [period, setPeriod] = useState<Period>(30);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [filter, setFilter] = useState('');

    const ids = students.map(s => s.id).join(',');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setMessage('');

        async function load() {
            if (!ids) {
                setSessions([]);
                setLoading(false);
                return;
            }
            try {
                // All completed sessions are needed: older sessions are the baseline for new records.
                const rows: SessionRow[] = [];
                const pageSize = 500;
                for (let offset = 0; ; offset += pageSize) {
                    const { data, error } = await supabase()
                        .from('workout_sessions')
                        .select('id,client_id,started_at,completed_at,energy_before,fatigue_after,set_logs(exercise_id,weight_kg,reps)')
                        .in('client_id', ids.split(','))
                        .not('completed_at', 'is', null)
                        .order('completed_at', { ascending: false })
                        .order('id', { ascending: false })
                        .range(offset, offset + pageSize - 1);
                    if (!active) return;
                    if (error) throw error;
                    const page = (data || []) as unknown as SessionRow[];
                    rows.push(...page);
                    if (page.length < pageSize) break;
                }
                if (active) setSessions(rows);

                // Calendar entries for adherence. Optional: the dashboard still works without them.
                const since = localKey(new Date(Date.now() - 91 * DAY));
                const { data: planned } = await supabase()
                    .from('scheduled_workouts')
                    .select('client_id,scheduled_date')
                    .in('client_id', ids.split(','))
                    .gte('scheduled_date', since)
                    .lte('scheduled_date', localKey(new Date()))
                    .limit(5000);
                if (active) setSchedule(planned || []);
            } catch (error) {
                if (active) setMessage((error as { message?: string } | null)?.message || t('Unable to load client activity.'));
            } finally {
                if (active) setLoading(false);
            }
        }

        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ids, refresh]);

    const now = Date.now();
    const scheduleOf = (clientId: string) => schedule.filter(s => s.client_id === clientId).map(s => s.scheduled_date);
    const rows = students
        .map(student => ({
            student,
            stats: summarize(sessions.filter(s => s.client_id === student.id), period, now, scheduleOf(student.id), t)
        }))
        .filter(row => !filter || row.student.full_name.toLowerCase().includes(filter.toLowerCase()))
        .sort((a, b) =>
            b.stats.flags.length - a.stats.flags.length ||
            (a.stats.daysSinceLast ?? Infinity) - (b.stats.daysSinceLast ?? Infinity)
        );

    const all = students.map(s => summarize(sessions.filter(x => x.client_id === s.id), period, now, scheduleOf(s.id), t));
    const activeClients = all.filter(s => s.sessions > 0).length;
    const totalSessions = all.reduce((t, s) => t + s.sessions, 0);
    const needAttention = all.filter(s => s.flags.length > 0).length;
    const totalRecords = all.reduce((t, s) => t + s.records, 0);

    return (
        <section className="card space-y-5">
            <div className="flex flex-wrap justify-between items-start gap-3">
                <div>
                    <p className="text-xs text-teal-400 font-semibold tracking-widest">HC PERFORMANCE</p>
                    <h2 className="text-2xl font-bold">{t('Client insights')}</h2>
                    <p className="text-sm text-slate-400">{t('Client activity, check-ins and progress at a glance.')}</p>
                </div>
                <button type="button" className="btn2" disabled={loading} onClick={() => setRefresh(n => n + 1)}>{t('Refresh')}</button>
            </div>

            <div className="grid grid-cols-3 gap-2">
                {([7, 30, 90] as Period[]).map(p => (
                    <button key={p} type="button" onClick={() => setPeriod(p)}
                        className={`rounded-lg p-2 text-sm font-semibold ${period === p ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                        {t('{count} days', { count: p })}
                    </button>
                ))}
            </div>

            {!students.length && <p className="muted">{t('No clients yet. Create an invite above to add your first client.')}</p>}
            {loading && students.length > 0 && <p className="text-slate-400">{t('Loading client activity...')}</p>}
            {message && <p className="text-yellow-400">{message}</p>}

            {!loading && !message && students.length > 0 && <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        ['Active clients', `${activeClients}/${students.length}`],
                        ['Sessions', String(totalSessions)],
                        ['Need attention', String(needAttention)],
                        ['New records', String(totalRecords)]
                    ].map(([label, value]) => (
                        <div key={label} className="bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-400">{t(label)}</p>
                            <p className={`text-2xl font-bold mt-1 ${label === 'Need attention' && needAttention > 0 ? 'text-amber-400' : 'text-teal-400'}`}>{value}</p>
                        </div>
                    ))}
                </div>

                {students.length > 5 && <input placeholder={t('Search client...')} value={filter} onChange={e => setFilter(e.target.value)} />}

                <div className="space-y-3">
                    {rows.map(({ student, stats }) => (
                        <button key={student.id} type="button" onClick={() => onOpenClient(student.id)}
                            className={`w-full text-start rounded-xl p-4 border transition-colors hover:border-teal-400 ${stats.flags.length ? 'border-amber-500/50 bg-slate-800' : 'border-slate-700 bg-slate-800'}`}>
                            <div className="flex flex-wrap justify-between gap-2">
                                <p className="font-bold text-lg">{student.full_name || t('Unnamed client')}</p>
                                <p className="text-sm text-slate-400">{t('Last workout')}: <span className="text-slate-200">{daysAgoLabel(stats.daysSinceLast, t)}</span></p>
                            </div>

                            <div className="grid grid-cols-3 md:grid-cols-7 gap-2 mt-3 text-center">
                                {[
                                    ['Sessions', String(stats.sessions)],
                                    ['Per week', stats.perWeek.toFixed(1)],
                                    ['Energy', stats.energy === null ? '—' : `${stats.energy.toFixed(1)}/5`],
                                    ['Fatigue', stats.fatigue === null ? '—' : `${stats.fatigue.toFixed(1)}/5`],
                                    ['Volume', `${Math.round(stats.volume).toLocaleString(locale)} kg`],
                                    ['Records', String(stats.records)],
                                    ['Adherence', stats.adherence === null ? '—' : `${stats.adherence}%`]
                                ].map(([label, value]) => (
                                    <div key={label} className="bg-slate-900 rounded-lg p-2">
                                        <p className="text-[11px] text-slate-400">{t(label)}</p>
                                        <p className="font-bold text-sm">{value}</p>
                                    </div>
                                ))}
                            </div>

                            {stats.volumeChange !== null && (
                                <p className={`text-xs mt-2 ${stats.volumeChange >= 0 ? 'text-teal-400' : 'text-amber-400'}`}>
                                    {t('Volume {change}% vs previous {count} days', { change: `${stats.volumeChange >= 0 ? '+' : ''}${stats.volumeChange.toFixed(0)}`, count: period })}
                                    <span className="text-slate-500"> · {t('volume depends on the exercises and sets performed')}</span>
                                </p>
                            )}

                            {stats.flags.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                    {stats.flags.map(flag => (
                                        <span key={flag} className="text-xs rounded-full border border-amber-500/50 bg-amber-500/10 text-amber-300 px-3 py-1">{flag}</span>
                                    ))}
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                <p className="text-xs text-slate-500">
                    {t('Attention indicators are simple reminders based on logged data, not a diagnosis. Check in with the client before changing their program.')}
                </p>
            </>}
        </section>
    );
}
