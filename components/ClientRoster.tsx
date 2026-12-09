'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { dateKey } from './TrainingCalendar';
import { useT, type TFunction } from '@/lib/i18n';

type Student = { id: string; full_name: string; paused?: boolean };
type Card = {
    id: string;
    name: string;
    managed: boolean;
    lastWorkout: string | null;
    today: string[];
    trainedToday: boolean;
    paused: boolean;
};

function initials(name: string) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function daysAgo(iso: string | null, t: TFunction) {
    if (!iso) return t('No workouts yet');
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const d = new Date(iso); d.setHours(0, 0, 0, 0);
    const diff = Math.round((start.getTime() - d.getTime()) / 86400000);
    if (diff <= 0) return t('Trained today');
    if (diff === 1) return t('Last workout yesterday');
    return t('Last workout {count} days ago', { count: diff });
}

export default function ClientRoster({ students, onOpen, onManage }: {
    students: Student[];
    onOpen: (clientId: string) => void;
    onManage: () => void;
}) {
    const { t } = useT();
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');

    useEffect(() => {
        let active = true;
        async function load() {
            setLoading(true);
            setError('');
            const ids = students.map(s => s.id);
            if (!ids.length) { setCards([]); setLoading(false); return; }
            try {
                const db = supabase();
                const todayKey = dateKey(new Date());
                const [profiles, sessions, planned] = await Promise.all([
                    db.from('profiles').select('id,is_managed').in('id', ids),
                    db.from('workout_sessions').select('client_id,completed_at')
                        .in('client_id', ids).not('completed_at', 'is', null)
                        .order('completed_at', { ascending: false }).limit(1000),
                    db.from('scheduled_workouts').select('client_id,workout_days(title)')
                        .in('client_id', ids).eq('scheduled_date', todayKey)
                ]);
                if (profiles.error) throw profiles.error;
                if (sessions.error) throw sessions.error;
                // The calendar table is optional; ignore its errors.

                const managed: Record<string, boolean> = {};
                for (const p of profiles.data || []) managed[p.id] = Boolean(p.is_managed);
                const last: Record<string, string> = {};
                for (const s of sessions.data || []) if (!last[s.client_id]) last[s.client_id] = s.completed_at;
                const today: Record<string, string[]> = {};
                for (const row of (planned.data || []) as { client_id: string; workout_days: { title: string } | { title: string }[] | null }[]) {
                    const day = Array.isArray(row.workout_days) ? row.workout_days[0] : row.workout_days;
                    (today[row.client_id] ||= []).push(day?.title || t('Workout'));
                }
                const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

                if (!active) return;
                setCards(students.map(s => ({
                    id: s.id,
                    name: s.full_name || t('Unnamed client'),
                    managed: managed[s.id] || false,
                    lastWorkout: last[s.id] || null,
                    today: today[s.id] || [],
                    trainedToday: Boolean(last[s.id] && Date.parse(last[s.id]) >= todayStart.getTime()),
                    paused: Boolean(s.paused)
                })));
            } catch (e) {
                if (active) setError((e as { message?: string } | null)?.message || t('Unable to load clients'));
            } finally {
                if (active) setLoading(false);
            }
        }
        void load();
        return () => { active = false; };
    }, [students, t]);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = q ? cards.filter(c => c.name.toLowerCase().includes(q)) : cards;
        // Clients with a workout planned today come first.
        // Paused clients go last.
        return [...list].sort((a, b) => Number(a.paused) - Number(b.paused) || Number(b.today.length > 0) - Number(a.today.length > 0) || a.name.localeCompare(b.name));
    }, [cards, search]);

    if (!students.length) return <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t('No clients yet')}</h2>
        <p className="muted">{t('Invite a client or add an in-person client to get started.')}</p>
        <button className="btn" onClick={onManage}>{t('Go to Clients & Invites')}</button>
    </section>;

    return <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
            <input className="!w-auto flex-1 min-w-[200px]" placeholder={t('Search client...')} value={search} onChange={e => setSearch(e.target.value)} />
            <button className="btn2" onClick={onManage}>+ {t('Add client')}</button>
        </div>
        {error && <p className="text-sm text-amber-200">{error}</p>}
        {loading && <p className="muted text-sm">{t('Loading...')}</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map(c => <button key={c.id} onClick={() => onOpen(c.id)}
                className="card text-start transition-colors hover:border-teal-400/60 focus:border-teal-400 flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-400/15 text-lg font-bold text-teal-300">{initials(c.name)}</span>
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold">{c.name}</span>
                    <span className="block text-xs text-slate-400">{c.managed ? t('In-person') : t('App account')} · {daysAgo(c.lastWorkout, t)}</span>
                    {c.paused
                        ? <span className="mt-1 block text-xs font-semibold text-slate-400">⏸ {t('On pause')}</span>
                        : c.trainedToday
                        ? <span className="mt-1 block text-xs font-semibold text-emerald-300">✓ {t('Done today')}</span>
                        : c.today.length
                            ? <span className="mt-1 block truncate text-xs font-semibold text-amber-300">{t('Today')}: {c.today.join(', ')}</span>
                            : <span className="mt-1 block text-xs text-slate-500">{t('Nothing planned today')}</span>}
                </span>
            </button>)}
        </div>
        {!loading && !visible.length && <p className="muted text-sm">{t('No client matches "{search}".', { search })}</p>}
    </section>;
}
