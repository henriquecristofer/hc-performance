'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';
import { DEFAULT_GOALS, metGoal, type HabitGoals, type HabitLog } from './Habits';

type SetLog = { exercise_id: string; weight_kg: number; reps: number };
type Session = { completed_at: string; set_logs: SetLog[] };
type Stats = {
    workouts: number; weekStreak: number; bestWeekStreak: number; prs: number; tonnes: number;
    checkins: number; inbody: number; water7: number; sleep7: number; steps7: number;
    lastPr: { ex: string; prev: number; now: number; date: string } | null;
};
type Badge = { id: string; icon: string; label: string; value: number; target: number };

/** Monday of the week, as YYYY-MM-DD. */
function weekOf(date: Date) {
    const d = new Date(date);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return dateKey(d);
}

/** Longest run of consecutive days meeting one habit goal. */
function bestRun(logs: HabitLog[], goals: HabitGoals, key: 'water_l' | 'steps' | 'sleep_h') {
    const days = new Set(logs.filter(l => metGoal(l, goals, key)).map(l => l.day));
    let best = 0;
    for (const day of days) {
        const prev = new Date(`${day}T12:00:00`); prev.setDate(prev.getDate() - 1);
        if (days.has(dateKey(prev))) continue;
        let run = 0;
        const d = new Date(`${day}T12:00:00`);
        while (days.has(dateKey(d))) { run++; d.setDate(d.getDate() + 1); }
        best = Math.max(best, run);
    }
    return best;
}

function computeStats(sessions: Session[], checkins: number, inbody: number, habits: HabitLog[], goals: HabitGoals): Stats {
    const best = new Map<string, number>();
    let prs = 0, kg = 0;
    let lastPr: Stats['lastPr'] = null;
    for (const s of sessions) {
        const top = new Map<string, number>();
        for (const l of s.set_logs || []) {
            const w = Number(l.weight_kg), r = Number(l.reps);
            kg += w * r;
            if (w > (top.get(l.exercise_id) ?? 0)) top.set(l.exercise_id, w);
        }
        for (const [ex, w] of top) {
            const prev = best.get(ex);
            if (prev !== undefined && prev > 0 && w > prev) { prs++; lastPr = { ex, prev, now: w, date: s.completed_at }; }
            if (prev === undefined || w > prev) best.set(ex, w);
        }
    }
    // Weeks in a row with at least one workout.
    const weeks = new Set(sessions.map(s => weekOf(new Date(s.completed_at))));
    const stepBack = (key: string) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() - 7); return dateKey(d); };
    let cursor = weekOf(new Date());
    if (!weeks.has(cursor)) cursor = stepBack(cursor);
    let weekStreak = 0;
    while (weeks.has(cursor)) { weekStreak++; cursor = stepBack(cursor); }
    let bestWeekStreak = 0;
    for (const w of weeks) {
        if (weeks.has(stepBack(w))) continue;
        let run = 0, k = w;
        while (weeks.has(k)) { run++; const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() + 7); k = dateKey(d); }
        bestWeekStreak = Math.max(bestWeekStreak, run);
    }
    return {
        workouts: sessions.length, weekStreak, bestWeekStreak, prs, tonnes: Math.floor(kg / 1000),
        checkins, inbody,
        water7: bestRun(habits, goals, 'water_l'), sleep7: bestRun(habits, goals, 'sleep_h'), steps7: bestRun(habits, goals, 'steps'),
        lastPr
    };
}

function badgesFor(s: Stats, t: (k: string, v?: Record<string, string | number>) => string): Badge[] {
    const list: Badge[] = [];
    const add = (id: string, icon: string, value: number, targets: number[], label: (n: number) => string) =>
        targets.forEach(n => list.push({ id: `${id}-${n}`, icon, label: label(n), value, target: n }));
    add('workouts', '🏋️', s.workouts, [1, 10, 25, 50, 100, 250], n => n === 1 ? t('First workout') : t('{count} workouts', { count: n }));
    add('weeks', '🔥', s.bestWeekStreak, [4, 8, 12, 26], n => t('{count} weeks in a row', { count: n }));
    add('prs', '🏆', s.prs, [1, 10, 25, 50], n => n === 1 ? t('First personal record') : t('{count} personal records', { count: n }));
    add('tonnes', '💪', s.tonnes, [10, 50, 100, 500], n => t('{count} tonnes lifted', { count: n }));
    add('checkins', '📸', s.checkins, [1, 4, 12], n => n === 1 ? t('First check-in') : t('{count} weekly check-ins', { count: n }));
    add('inbody', '📊', s.inbody, [1, 3, 6], n => n === 1 ? t('First InBody test') : t('{count} InBody tests', { count: n }));
    add('water', '💧', s.water7, [7], () => t('7 days hitting the water goal'));
    add('steps', '👟', s.steps7, [7], () => t('7 days hitting the steps goal'));
    add('sleep', '😴', s.sleep7, [7], () => t('7 nights of good sleep'));
    return list;
}

/** Achievements: medals for consistency, records and habits. Computed from the client's data. */
export default function Achievements({ clientId, compact = false, celebrate = false, onOpen }: {
    clientId: string;
    /** Home card: count, newest medal and the next one. */
    compact?: boolean;
    /** Client's own view: show medals they have not seen yet. */
    celebrate?: boolean;
    onOpen?: () => void;
}) {
    const { t } = useT();
    const [stats, setStats] = useState<Stats | null>(null);
    const [names, setNames] = useState<Record<string, string>>({});
    const [fresh, setFresh] = useState<Badge[]>([]);
    const seenKey = `hc-achievements-seen:${clientId}`;

    useEffect(() => {
        let active = true;
        void (async () => {
            const db = supabase();
            const [sess, checks, body, habits, goals] = await Promise.all([
                db.from('workout_sessions').select('completed_at,set_logs(exercise_id,weight_kg,reps)').eq('client_id', clientId)
                    .not('completed_at', 'is', null).order('completed_at', { ascending: true }).limit(1000),
                db.from('weekly_checkins').select('id', { count: 'exact', head: true }).eq('client_id', clientId),
                db.from('body_assessments').select('id', { count: 'exact', head: true }).eq('client_id', clientId),
                db.from('habit_logs').select('day,water_l,steps,sleep_h').eq('client_id', clientId).order('day').limit(1000),
                db.from('habit_goals').select('water_l,steps,sleep_h').eq('client_id', clientId).maybeSingle()
            ]);
            if (!active || sess.error) return;
            const g = goals.data ? { water_l: Number(goals.data.water_l), steps: Number(goals.data.steps), sleep_h: Number(goals.data.sleep_h) } : DEFAULT_GOALS;
            const s = computeStats((sess.data || []) as Session[], checks.count || 0, body.count || 0, habits.error ? [] : (habits.data || []) as HabitLog[], g);
            setStats(s);
            if (s.lastPr) {
                const { data } = await db.from('exercises').select('id,name').eq('id', s.lastPr.ex);
                if (active) setNames(Object.fromEntries((data || []).map(e => [e.id, e.name])));
            }
        })();
        return () => { active = false; };
    }, [clientId]);

    const badges = useMemo(() => stats ? badgesFor(stats, t) : [], [stats, t]);
    const unlocked = badges.filter(b => b.value >= b.target);
    const next = badges.filter(b => b.value < b.target).sort((a, b) => b.value / b.target - a.value / a.target)[0];

    // New medals since the client last looked.
    useEffect(() => {
        if (!celebrate || !stats) return;
        try {
            const raw = localStorage.getItem(seenKey);
            if (raw === null) { localStorage.setItem(seenKey, JSON.stringify(unlocked.map(b => b.id))); return; }
            const seen = new Set(JSON.parse(raw) as string[]);
            setFresh(unlocked.filter(b => !seen.has(b.id)));
        } catch { /* ignore */ }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [celebrate, stats]);

    function dismiss() {
        try { localStorage.setItem(seenKey, JSON.stringify(unlocked.map(b => b.id))); } catch { /* ignore */ }
        setFresh([]);
    }

    if (!stats) return null;
    if (compact && !stats.workouts && !unlocked.length) return null;

    const nextBox = next && <div className="space-y-1 rounded-xl bg-slate-800 p-3">
        <p className="text-xs text-slate-400">{t('Next achievement')}</p>
        <p className="font-semibold">{next.icon} {next.label}</p>
        <div className="h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full bg-teal-400" style={{ width: `${Math.min(100, next.value / next.target * 100)}%` }} /></div>
        <p className="text-xs text-slate-400" dir="ltr">{next.value} / {next.target}</p>
    </div>;

    const celebration = fresh.length > 0 && <div className="rounded-xl border border-teal-400 bg-teal-400/10 p-3">
        <p className="font-bold text-teal-200">🎉 {fresh.length === 1 ? t('New achievement!') : t('{count} new achievements!', { count: fresh.length })}</p>
        <p className="mt-1 text-sm">{fresh.map(b => `${b.icon} ${b.label}`).join(' · ')}</p>
        <button className="mt-2 text-sm text-teal-300 underline" onClick={dismiss}>{t('Nice!')}</button>
    </div>;

    if (compact) return <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🏆 {t('Achievements')}</h2>
            <span className="text-sm text-slate-400">{unlocked.length} / {badges.length}</span>
        </div>
        {celebration}
        {stats.weekStreak > 0 && <p className="text-sm">🔥 {t('{count} weeks in a row training', { count: stats.weekStreak })}</p>}
        {nextBox}
        {onOpen && <button className="text-sm text-teal-400 underline" onClick={onOpen}>{t('See all achievements')}</button>}
    </section>;

    return <section className="card space-y-4">
        <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🏆 {t('Achievements')}</h2>
            <span className="text-sm text-slate-400">{t('{count} of {total} unlocked', { count: unlocked.length, total: badges.length })}</span>
        </div>
        {celebration}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([['🏋️', stats.workouts, t('Workouts')], ['🔥', stats.weekStreak, t('Weeks in a row')], ['🏆', stats.prs, t('Personal records')], ['💪', stats.tonnes, t('Tonnes lifted')]] as const).map(([icon, v, label]) =>
                <div key={label} className="rounded-xl bg-slate-800 p-3 text-center">
                    <p className="text-2xl font-bold">{icon} {v}</p>
                    <p className="text-xs text-slate-400">{label}</p>
                </div>)}
        </div>
        {stats.lastPr && <p className="text-sm">🏆 {t('Latest record')}: <strong>{names[stats.lastPr.ex] || t('Exercise')}</strong> <span dir="ltr">{stats.lastPr.prev} → {stats.lastPr.now} kg</span></p>}
        {nextBox}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {badges.map(b => {
                const done = b.value >= b.target;
                return <div key={b.id} className={`rounded-xl border p-3 text-center ${done ? 'border-teal-400/60 bg-teal-400/10' : 'border-slate-700 opacity-50'}`}>
                    <p className={`text-2xl ${done ? '' : 'grayscale'}`}>{b.icon}</p>
                    <p className="mt-1 text-sm font-semibold leading-tight">{b.label}</p>
                    {!done && <p className="mt-1 text-xs text-slate-400" dir="ltr">{Math.min(b.value, b.target)} / {b.target}</p>}
                </div>;
            })}
        </div>
    </section>;
}
