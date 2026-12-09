'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';

export type HabitGoals = { water_l: number; steps: number; sleep_h: number };
export type HabitLog = { day: string; water_l: number | null; steps: number | null; sleep_h: number | null };
type Field = 'water_l' | 'steps' | 'sleep_h';

export const DEFAULT_GOALS: HabitGoals = { water_l: 2.5, steps: 8000, sleep_h: 7 };
const FIELDS: { key: Field; icon: string; label: string; unit: string }[] = [
    { key: 'water_l', icon: '💧', label: 'Water', unit: 'L' },
    { key: 'steps', icon: '👟', label: 'Steps', unit: '' },
    { key: 'sleep_h', icon: '😴', label: 'Sleep', unit: 'h' }
];

/** True when the day's value reached the goal. */
export function metGoal(log: HabitLog | undefined, goals: HabitGoals, key: Field) {
    const v = log?.[key];
    return v != null && Number(v) >= Number(goals[key]);
}

/** Days in a row (ending today, or yesterday when today is still empty) with at least 2 of the 3 goals met. */
export function habitStreak(logs: HabitLog[], goals: HabitGoals) {
    const byDay = new Map(logs.map(l => [l.day, l]));
    const good = (key: string) => FIELDS.filter(f => metGoal(byDay.get(key), goals, f.key)).length >= 2;
    const d = new Date();
    if (!good(dateKey(d))) d.setDate(d.getDate() - 1);
    let count = 0;
    while (good(dateKey(d))) { count++; d.setDate(d.getDate() - 1); }
    return count;
}

/** Daily habits: water, steps and sleep. Client logs them; the coach sees them and sets the goals. */
export default function Habits({ clientId, coach = false, compact = false, onOpen }: {
    clientId: string;
    coach?: boolean;
    /** Home card: today only. */
    compact?: boolean;
    onOpen?: () => void;
}) {
    const { t, locale } = useT();
    const todayKey = dateKey(new Date());
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = dateKey(yesterday);
    const [ready, setReady] = useState(false);
    const [missing, setMissing] = useState(false);
    const [goals, setGoals] = useState<HabitGoals>(DEFAULT_GOALS);
    const [goalForm, setGoalForm] = useState<HabitGoals>(DEFAULT_GOALS);
    const [logs, setLogs] = useState<HabitLog[]>([]);
    const [day, setDay] = useState(todayKey);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        void (async () => {
            const db = supabase();
            const since = new Date(); since.setDate(since.getDate() - 30);
            const [g, l] = await Promise.all([
                db.from('habit_goals').select('water_l,steps,sleep_h').eq('client_id', clientId).maybeSingle(),
                db.from('habit_logs').select('day,water_l,steps,sleep_h').eq('client_id', clientId).gte('day', dateKey(since)).order('day')
            ]);
            if (!active) return;
            if (l.error) { setMissing(true); setReady(true); return; }
            const goal = g.data ? { water_l: Number(g.data.water_l), steps: Number(g.data.steps), sleep_h: Number(g.data.sleep_h) } : DEFAULT_GOALS;
            setGoals(goal); setGoalForm(goal);
            setLogs((l.data || []) as HabitLog[]);
            setReady(true);
        })();
        return () => { active = false; };
    }, [clientId]);

    const current = logs.find(l => l.day === day) || { day, water_l: null, steps: null, sleep_h: null };
    const streak = useMemo(() => habitStreak(logs, goals), [logs, goals]);

    async function save(patch: Partial<HabitLog>) {
        const next = { ...current, ...patch };
        setLogs(list => [...list.filter(l => l.day !== day), next].sort((a, b) => a.day.localeCompare(b.day)));
        const { error } = await supabase().from('habit_logs').upsert({ client_id: clientId, day, water_l: next.water_l, steps: next.steps, sleep_h: next.sleep_h, updated_at: new Date().toISOString() }, { onConflict: 'client_id,day' });
        setMessage(error ? error.message : '');
    }

    async function saveGoals() {
        setBusy(true);
        const { error } = await supabase().from('habit_goals').upsert({ client_id: clientId, ...goalForm, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setGoals(goalForm);
        setMessage(t('Goals saved.'));
    }

    if (!ready || missing) return null;

    const water = Number(current.water_l || 0);
    const bar = (value: number, goal: number) => <div className="h-2 overflow-hidden rounded-full bg-slate-700">
        <div className={`h-full rounded-full ${value >= goal ? 'bg-green-400' : 'bg-teal-400'}`} style={{ width: `${Math.min(100, goal ? value / goal * 100 : 0)}%` }} />
    </div>;
    const last7 = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return dateKey(d); });
    const byDay = new Map(logs.map(l => [l.day, l]));
    const fmt = (n: number, digits = 1) => n.toLocaleString(locale, { maximumFractionDigits: digits });

    return <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
                <h2 className="text-lg font-bold">✅ {t('Daily habits')}</h2>
                <p className="muted text-sm">{streak > 0 ? `🔥 ${t('{count} days in a row hitting your goals', { count: streak })}` : t('Hit at least 2 of the 3 goals to start a streak.')}</p>
            </div>
            {!compact && <div className="inline-flex gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1">
                {([[todayKey, t('Today')], [yesterdayKey, t('Yesterday')]] as const).map(([k, label]) =>
                    <button key={k} onClick={() => setDay(k)} aria-pressed={day === k}
                        className={`rounded-lg px-3 py-1 text-sm ${day === k ? 'bg-teal-400/20 font-semibold text-teal-200' : 'text-slate-300'}`}>{label}</button>)}
            </div>}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2 rounded-xl bg-slate-800 p-3">
                <p className="text-sm font-semibold">💧 {t('Water')}</p>
                <p className="text-2xl font-bold" dir="ltr">{fmt(water, 2)} <span className="text-sm font-normal text-slate-400">/ {fmt(goals.water_l, 2)} L</span></p>
                {bar(water, goals.water_l)}
                <div className="flex gap-1">
                    <button className="btn2 !px-2 text-sm" aria-label={t('Remove 250 ml')} disabled={water <= 0} onClick={() => void save({ water_l: Math.max(0, Math.round((water - 0.25) * 100) / 100) })}>−</button>
                    <button className="btn2 flex-1 !px-2 text-sm" onClick={() => void save({ water_l: Math.min(15, Math.round((water + 0.25) * 100) / 100) })}>+250 ml</button>
                    <button className="btn2 flex-1 !px-2 text-sm" onClick={() => void save({ water_l: Math.min(15, Math.round((water + 0.5) * 100) / 100) })}>+500 ml</button>
                </div>
            </div>
            <div className="space-y-2 rounded-xl bg-slate-800 p-3">
                <label className="block text-sm font-semibold" htmlFor={`steps-${day}`}>👟 {t('Steps')}</label>
                <div className="flex items-baseline gap-2">
                    <input id={`steps-${day}`} key={`steps-${day}-${current.steps}`} type="number" inputMode="numeric" min={0} max={100000} step={100} placeholder="0"
                        defaultValue={current.steps ?? ''} className="!py-1 text-xl font-bold"
                        onBlur={e => { const v = e.target.value === '' ? null : Math.min(100000, Math.max(0, Math.round(Number(e.target.value)))); if (v !== current.steps) void save({ steps: v }); }} />
                    <span className="shrink-0 text-sm text-slate-400">/ {fmt(goals.steps, 0)}</span>
                </div>
                {bar(Number(current.steps || 0), goals.steps)}
                <p className="text-xs text-slate-400">{t('See the number in your phone health app.')}</p>
            </div>
            <div className="space-y-2 rounded-xl bg-slate-800 p-3">
                <p className="text-sm font-semibold">😴 {t('Sleep (last night)')}</p>
                <div className="flex items-center gap-2">
                    <button className="btn2 !px-3" aria-label={t('Less sleep')} onClick={() => void save({ sleep_h: Math.max(0, Number(current.sleep_h ?? goals.sleep_h) - 0.5) })}>−</button>
                    <p className="flex-1 text-center text-2xl font-bold" dir="ltr">{current.sleep_h == null ? '--' : fmt(Number(current.sleep_h))} <span className="text-sm font-normal text-slate-400">/ {fmt(goals.sleep_h)} h</span></p>
                    <button className="btn2 !px-3" aria-label={t('More sleep')} onClick={() => void save({ sleep_h: Math.min(24, Number(current.sleep_h ?? goals.sleep_h - 0.5) + 0.5) })}>+</button>
                </div>
                {bar(Number(current.sleep_h || 0), goals.sleep_h)}
            </div>
        </div>

        {!compact && <div className="space-y-2">
            <p className="text-sm font-semibold">{t('Last 7 days')}</p>
            <div className="grid grid-cols-7 gap-1 text-center">
                {last7.map(k => {
                    const log = byDay.get(k);
                    return <div key={k} className={`rounded-lg border p-1 ${k === todayKey ? 'border-teal-400' : 'border-slate-700'}`}>
                        <p className="text-[11px] text-slate-400">{new Date(`${k}T12:00:00`).toLocaleDateString(locale, { weekday: 'short' })}</p>
                        <div className="mt-1 flex flex-col items-center text-sm leading-tight">
                            {FIELDS.map(f => <span key={f.key} className={metGoal(log, goals, f.key) ? '' : 'opacity-20 grayscale'} title={t(f.label)}>{f.icon}</span>)}
                        </div>
                    </div>;
                })}
            </div>
            <p className="text-xs text-slate-400">{FIELDS.map(f => `${f.icon} ${t('{count}/7 days', { count: last7.filter(k => metGoal(byDay.get(k), goals, f.key)).length })}`).join(' · ')}</p>
        </div>}

        {compact && onOpen && <button className="text-sm text-teal-400 underline" onClick={onOpen}>{t('See the last 7 days')}</button>}

        {coach && !compact && <details className="rounded-xl border border-slate-700 p-3">
            <summary className="cursor-pointer text-sm font-semibold">🎯 {t('Goals for this client')}</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="text-sm">💧 {t('Water (L per day)')}<input type="number" min={0.5} max={10} step={0.25} value={goalForm.water_l} onChange={e => setGoalForm(g => ({ ...g, water_l: Number(e.target.value) }))} /></label>
                <label className="text-sm">👟 {t('Steps per day')}<input type="number" min={1000} max={50000} step={500} value={goalForm.steps} onChange={e => setGoalForm(g => ({ ...g, steps: Number(e.target.value) }))} /></label>
                <label className="text-sm">😴 {t('Sleep (hours)')}<input type="number" min={4} max={12} step={0.5} value={goalForm.sleep_h} onChange={e => setGoalForm(g => ({ ...g, sleep_h: Number(e.target.value) }))} /></label>
            </div>
            <p className="mt-2 text-xs text-slate-400">{t('Tip for water: about 35 ml per kg of body weight, more on hot days and training days.')}</p>
            <button className="btn mt-3 text-sm" disabled={busy || !(goalForm.water_l >= 0.5 && goalForm.water_l <= 10 && goalForm.steps >= 1000 && goalForm.steps <= 50000 && goalForm.sleep_h >= 4 && goalForm.sleep_h <= 12)} onClick={() => void saveGoals()}>{t('Save goals')}</button>
        </details>}

        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </section>;
}
