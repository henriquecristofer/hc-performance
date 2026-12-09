'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';

type Student = { id: string; full_name: string; paused?: boolean };
type Row = { id: string; clientId: string; date: string; time: string; title: string; program: string; programId: string | null; dayId: string | null };
type Status = 'done' | 'missed' | 'today' | 'upcoming';

const STYLE: Record<Status, string> = {
    done: 'bg-green-500/20 text-green-300 border-green-500/40',
    missed: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    today: 'bg-teal-400 text-slate-950 border-teal-300',
    upcoming: 'bg-teal-500/10 text-teal-300 border-teal-500/30'
};
const LABEL: Record<Status, string> = { done: 'Done', missed: 'Missed', today: 'Today', upcoming: 'Planned' };

function one<T>(value: T | T[] | null | undefined): T | null {
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

function fromKey(key: string) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** Coach: one calendar with every client. Tap a day to see who trains and at what time. */
export default function CoachCalendar({ students, onOpenClient, onStart }: {
    students: Student[];
    onOpenClient: (clientId: string) => void;
    onStart: (clientId: string, programId: string, dayId: string) => void;
}) {
    const { t, locale } = useT();
    const todayKey = dateKey(new Date());
    const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
    const [selected, setSelected] = useState(todayKey);
    const [rows, setRows] = useState<Row[]>([]);
    const [doneKeys, setDoneKeys] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [showPaused, setShowPaused] = useState(false);
    const [busy, setBusy] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const detailRef = useRef<HTMLDivElement>(null);

    const visible = students.filter(s => showPaused || !s.paused);
    const idKey = visible.map(s => s.id).join(',');
    const nameOf = (id: string) => students.find(s => s.id === id)?.full_name || t('Unnamed client');
    const firstName = (id: string) => nameOf(id).trim().split(/\s+/)[0];

    // Monday-first grid covering the month.
    const days = useMemo(() => {
        const start = new Date(month);
        start.setDate(1 - ((start.getDay() + 6) % 7));
        const end = new Date(month.getFullYear(), month.getMonth() + 1, 0);
        end.setDate(end.getDate() + (7 - ((end.getDay() + 6) % 7) - 1));
        const list: Date[] = [];
        for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) list.push(new Date(d));
        return list;
    }, [month]);
    const gridStart = dateKey(days[0]);
    const gridEnd = dateKey(days[days.length - 1]);

    useEffect(() => {
        let active = true;
        void (async () => {
            const ids = idKey ? idKey.split(',') : [];
            if (!ids.length) { setRows([]); setDoneKeys(new Set()); setLoading(false); return; }
            setLoading(true);
            const db = supabase();
            const from = fromKey(gridStart);
            const to = fromKey(gridEnd); to.setDate(to.getDate() + 1);
            const [sched, sess] = await Promise.all([
                db.from('scheduled_workouts').select('id,client_id,scheduled_date,start_time,title,program_id,workout_day_id,workout_days(title),programs(name)')
                    .in('client_id', ids).gte('scheduled_date', gridStart).lte('scheduled_date', gridEnd).limit(5000),
                db.from('workout_sessions').select('client_id,completed_at').in('client_id', ids).not('completed_at', 'is', null)
                    .gte('completed_at', from.toISOString()).lt('completed_at', to.toISOString()).limit(5000)
            ]);
            if (!active) return;
            if (sched.error) { setMessage(sched.error.message); setLoading(false); return; }
            setMessage('');
            setRows(((sched.data || []) as unknown as { id: string; client_id: string; scheduled_date: string; start_time: string | null; title: string | null; program_id: string | null; workout_day_id: string | null; workout_days: { title: string } | { title: string }[] | null; programs: { name: string } | { name: string }[] | null }[])
                .map(r => ({ id: r.id, clientId: r.client_id, date: r.scheduled_date, time: r.start_time ? r.start_time.slice(0, 5) : '', title: one(r.workout_days)?.title || r.title || t('Session'), program: one(r.programs)?.name || '', programId: r.program_id, dayId: r.workout_day_id })));
            setDoneKeys(new Set(((sess.data || []) as { client_id: string; completed_at: string }[]).map(s => `${s.client_id}|${dateKey(new Date(s.completed_at))}`)));
            setLoading(false);
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idKey, gridStart, gridEnd, refresh]);

    /** Move one session to another day (keeps its time). */
    async function moveTo(r: Row, date: string) {
        if (!date || date === r.date) return;
        setBusy(true); setMessage('');
        const { error } = await supabase().from('scheduled_workouts').update({ scheduled_date: date }).eq('id', r.id);
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        const d = fromKey(date);
        setSelected(date);
        setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
        setMessage(t('{name} moved to {date}.', { name: firstName(r.clientId), date: d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }) }));
        setRefresh(x => x + 1);
    }

    /** Save the time of one session, and optionally of the client's next sessions on the same weekday. */
    async function saveTime(r: Row, value: string) {
        if (value === r.time) return;
        setBusy(true); setMessage('');
        const db = supabase();
        const time = value || null;
        let ids = [r.id];
        const weekday = fromKey(r.date).toLocaleDateString(locale, { weekday: 'long' });
        if (value && window.confirm(t('Use {time} for all of {name}\'s next sessions on {weekday}?', { time: value, name: firstName(r.clientId), weekday }))) {
            const { data, error } = await db.from('scheduled_workouts').select('id,scheduled_date').eq('client_id', r.clientId).gte('scheduled_date', r.date).limit(1000);
            if (error) { setBusy(false); setMessage(error.message); return; }
            const day = fromKey(r.date).getDay();
            ids = ((data || []) as { id: string; scheduled_date: string }[]).filter(x => fromKey(x.scheduled_date).getDay() === day).map(x => x.id);
        }
        const { error } = await db.from('scheduled_workouts').update({ start_time: time }).in('id', ids);
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setMessage(ids.length > 1 ? t('Time saved for {count} sessions.', { count: ids.length }) : t('Time saved.'));
        setRefresh(x => x + 1);
    }

    const sortRows = (a: Row, b: Row) => (a.time || '99').localeCompare(b.time || '99') || nameOf(a.clientId).localeCompare(nameOf(b.clientId));
    const byDate = useMemo(() => {
        const map = new Map<string, Row[]>();
        for (const r of rows) map.set(r.date, [...(map.get(r.date) || []), r]);
        for (const list of map.values()) list.sort(sortRows);
        return map;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, students]);

    const statusOf = (r: Row): Status => doneKeys.has(`${r.clientId}|${r.date}`) ? 'done' : r.date < todayKey ? 'missed' : r.date === todayKey ? 'today' : 'upcoming';

    const monthKey = dateKey(month).slice(0, 7);
    const monthRows = rows.filter(r => r.date.startsWith(monthKey));
    const monthClients = new Set(monthRows.map(r => r.clientId)).size;
    const selectedRows = byDate.get(selected) || [];
    const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }));
    const pausedCount = students.filter(s => s.paused).length;

    function pick(key: string) {
        setSelected(key);
        // On phones the list is below the calendar: scroll to it.
        if (window.innerWidth < 1024) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }

    return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card space-y-3">
            <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">HC Performance</p>
                <h2 className="text-2xl font-bold">{t('All clients')}</h2>
                <p className="muted text-sm">{t('{count} sessions planned this month · {clients} clients', { count: monthRows.length, clients: monthClients })}</p>
            </div>
            {pausedCount > 0 && <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" className="!w-auto" checked={showPaused} onChange={e => setShowPaused(e.target.checked)} />
                {t('Show paused clients ({count})', { count: pausedCount })}
            </label>}
            {message && <p role="status" className="text-sm text-amber-200">{message}</p>}

            <div className="flex items-center justify-between">
                <button className="btn2" aria-label={t('Previous month')} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}><span className="inline-block rtl:rotate-180">‹</span></button>
                <div className="text-center">
                    <p className="text-lg font-bold">{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</p>
                    <button className="text-xs text-teal-400 underline" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(todayKey); }}>{t('Today')}</button>
                </div>
                <button className="btn2" aria-label={t('Next month')} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}><span className="inline-block rtl:rotate-180">›</span></button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400">{weekdays.map(d => <div key={d}>{d}</div>)}</div>
            <div className={`grid grid-cols-7 gap-1 ${loading ? 'opacity-50' : ''}`}>
                {days.map(day => {
                    const key = dateKey(day);
                    const list = byDate.get(key) || [];
                    const inMonth = day.getMonth() === month.getMonth();
                    return <button key={key} type="button" onClick={() => pick(key)}
                        className={`min-h-[70px] md:min-h-[104px] rounded-lg border p-1 text-start align-top transition-colors ${selected === key ? 'border-teal-400' : 'border-slate-700'} ${inMonth ? 'bg-slate-800' : 'bg-slate-900 opacity-50'}`}>
                        <div className="flex items-center justify-between">
                            <span className={`text-xs ${key === todayKey ? 'rounded-full bg-teal-400 px-1.5 font-bold text-slate-950' : 'text-slate-400'}`}>{day.getDate()}</span>
                            {list.length > 0 && <span className="rounded-full bg-slate-700 px-1.5 text-[10px] font-semibold text-slate-200 md:hidden">{list.length}</span>}
                        </div>
                        <div className="mt-1 hidden space-y-0.5 md:block">
                            {list.slice(0, 3).map(r => <div key={r.id} className={`truncate rounded border px-1 text-xs ${STYLE[statusOf(r)]}`}>
                                {r.time ? `${r.time} ` : ''}{firstName(r.clientId)}
                            </div>)}
                            {list.length > 3 && <div className="text-[10px] text-slate-400">+{list.length - 3}</div>}
                        </div>
                        {/* Phones: one dot per client */}
                        <div className="mt-1 flex flex-wrap gap-0.5 md:hidden">
                            {list.slice(0, 6).map(r => <span key={r.id} className={`h-1.5 w-1.5 rounded-full border ${STYLE[statusOf(r)]}`} />)}
                        </div>
                    </button>;
                })}
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                {(['upcoming', 'today', 'done', 'missed'] as Status[]).map(s => <span key={s} className="flex items-center gap-1"><span className={`inline-block h-3 w-3 rounded border ${STYLE[s]}`} />{t(LABEL[s])}</span>)}
            </div>
        </section>

        <section ref={detailRef} className="card h-fit scroll-mt-4 space-y-3">
            <div>
                <h3 className="text-lg font-bold capitalize">{fromKey(selected).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                <p className="muted text-sm">{selectedRows.length ? t('{count} clients training', { count: selectedRows.length }) : t('No workout planned for this day.')}</p>
            </div>
            {selectedRows.map(r => {
                const status = statusOf(r);
                return <div key={r.id} className="space-y-2 rounded-xl bg-slate-800 p-3">
                    <div className="flex items-start gap-3">
                        <input type="time" aria-label={t('Session time')} disabled={busy} key={`${r.id}-${r.time}`} defaultValue={r.time}
                            className={`!w-[104px] !px-2 !py-1 text-base font-bold ${r.time ? 'text-teal-300' : 'text-slate-400'}`}
                            onBlur={e => void saveTime(r, e.target.value)} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{nameOf(r.clientId)}</p>
                            <p className="truncate text-xs text-slate-400">{r.title}{r.program ? ` · ${r.program}` : ''} · <span className={status === 'done' ? 'text-green-300' : status === 'missed' ? 'text-amber-300' : 'text-teal-300'}>{t(LABEL[status])}</span></p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {r.programId && r.dayId && status !== 'done' && r.date === todayKey &&
                            <button className="btn text-sm" onClick={() => onStart(r.clientId, r.programId!, r.dayId!)}>▶ {t('Start workout')}</button>}
                        <label className="btn2 flex items-center gap-1 text-sm">↔ {t('Move day')}
                            <input type="date" aria-label={t('Move to another day')} className="!w-auto !border-0 !bg-transparent !p-0 text-sm" disabled={busy} value={r.date}
                                onChange={e => void moveTo(r, e.target.value)} />
                        </label>
                        <button className="btn2 text-sm" onClick={() => onOpenClient(r.clientId)}>📅 {t('Open client calendar')}</button>
                    </div>
                </div>;
            })}
            {selectedRows.some(r => !r.time) && <p className="text-xs text-slate-400">{t('Tip: type the time next to each client. The calendar puts them in order, earliest first.')}</p>}
        </section>
    </div>;
}
