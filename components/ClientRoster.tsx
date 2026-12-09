'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { dateKey } from './TrainingCalendar';
import { useT, type TFunction } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';

type Student = { id: string; full_name: string; paused?: boolean };
type Card = {
    id: string;
    name: string;
    managed: boolean;
    lastWorkout: string | null;
    today: string[];
    /** Earliest start time today ("07:00"), or "" when no time is set. */
    todayTime: string;
    trainedToday: boolean;
    paused: boolean;
    blocked: boolean;
    phone: string;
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

export default function ClientRoster({ students, onOpen, onManage, onChanged }: {
    students: Student[];
    onOpen: (clientId: string, section?: 'Info') => void;
    onManage: () => void;
    /** Reload the client list after pausing, archiving or removing a client. */
    onChanged: () => void;
}) {
    const { t } = useT();
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [menu, setMenu] = useState('');
    const [busy, setBusy] = useState(false);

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
                const { data: { user } } = await db.auth.getUser();
                const [profiles, sessions, planned, links, info] = await Promise.all([
                    db.from('profiles').select('id,is_managed').in('id', ids),
                    db.from('workout_sessions').select('client_id,completed_at')
                        .in('client_id', ids).not('completed_at', 'is', null)
                        .order('completed_at', { ascending: false }).limit(1000),
                    db.from('scheduled_workouts').select('client_id,start_time,workout_days(title)')
                        .in('client_id', ids).eq('scheduled_date', todayKey),
                    db.from('trainer_clients').select('client_id,access_blocked').eq('trainer_id', user?.id || '').in('client_id', ids),
                    db.from('client_info').select('client_id,phone').in('client_id', ids)
                ]);
                const blocked = new Set(((links.data || []) as { client_id: string; access_blocked: boolean }[]).filter(x => x.access_blocked).map(x => x.client_id));
                const phones = new Map(((info.data || []) as { client_id: string; phone: string | null }[]).map(x => [x.client_id, x.phone || '']));
                if (profiles.error) throw profiles.error;
                if (sessions.error) throw sessions.error;
                // The calendar table is optional; ignore its errors.

                const managed: Record<string, boolean> = {};
                for (const p of profiles.data || []) managed[p.id] = Boolean(p.is_managed);
                const last: Record<string, string> = {};
                for (const s of sessions.data || []) if (!last[s.client_id]) last[s.client_id] = s.completed_at;
                const today: Record<string, string[]> = {};
                const firstTime: Record<string, string> = {};
                const plannedRows = ((planned.data || []) as { client_id: string; start_time: string | null; workout_days: { title: string } | { title: string }[] | null }[])
                    .slice().sort((a, b) => (a.start_time || '99').localeCompare(b.start_time || '99'));
                for (const row of plannedRows) {
                    const day = Array.isArray(row.workout_days) ? row.workout_days[0] : row.workout_days;
                    const time = row.start_time ? row.start_time.slice(0, 5) : '';
                    (today[row.client_id] ||= []).push(`${time ? `🕒 ${time} ` : ''}${day?.title || t('Workout')}`);
                    if (time && !firstTime[row.client_id]) firstTime[row.client_id] = time;
                }
                const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

                if (!active) return;
                setCards(students.map(s => ({
                    id: s.id,
                    name: s.full_name || t('Unnamed client'),
                    managed: managed[s.id] || false,
                    lastWorkout: last[s.id] || null,
                    today: today[s.id] || [],
                    todayTime: firstTime[s.id] || '',
                    trainedToday: Boolean(last[s.id] && Date.parse(last[s.id]) >= todayStart.getTime()),
                    paused: Boolean(s.paused),
                    blocked: blocked.has(s.id),
                    phone: phones.get(s.id) || ''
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
        // Clients with a workout planned today come first, earliest time first.
        // Paused clients go last.
        return [...list].sort((a, b) => Number(a.paused) - Number(b.paused) || Number(b.today.length > 0) - Number(a.today.length > 0)
            || (a.today.length && b.today.length ? (a.todayTime || '99').localeCompare(b.todayTime || '99') : 0) || a.name.localeCompare(b.name));
    }, [cards, search]);

    async function act(c: Card, action: 'pause' | 'block' | 'archive' | 'remove') {
        setMenu('');
        if (action === 'pause' && !c.paused && !window.confirm(t('Pause {name}? They will not appear in "Training today", WhatsApp reminders or alerts, and will not get workout reminders until you turn them back on.', { name: c.name }))) return;
        if (action === 'block' && !c.blocked && !window.confirm(t('Block {name}? They will not be able to use the app until you unblock them. Their data is kept.', { name: c.name }))) return;
        if (action === 'archive' && !window.confirm(t('Archive {name}? They leave your client list and calendar. You can reactivate them in "Manage clients" (inactive clients). Nothing is deleted.', { name: c.name }))) return;
        if (action === 'remove' && !window.confirm(t('Remove {name} for good? You lose access to this client and they disappear from every list. Future calendar workouts are deleted. This cannot be undone.', { name: c.name }))) return;
        setBusy(true); setError('');
        const db = supabase();
        const { error: e } = action === 'pause' ? await db.rpc('set_client_paused', { p_client: c.id, p_paused: !c.paused })
            : action === 'block' ? await db.rpc('set_client_access', { p_client: c.id, p_blocked: !c.blocked })
            : action === 'archive' ? await db.rpc('set_client_status', { p_client: c.id, p_status: 'inactive' })
            : await db.rpc('remove_client', { p_client: c.id });
        setBusy(false);
        if (e) { setError(e.message); return; }
        if (action === 'block') setCards(list => list.map(x => x.id === c.id ? { ...x, blocked: !c.blocked } : x));
        else onChanged();
    }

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
            {visible.map(c => <div key={c.id} className="relative">
                <button onClick={() => onOpen(c.id)}
                className="card w-full h-full text-start transition-colors hover:border-teal-400/60 focus:border-teal-400 flex items-center gap-4 pe-12">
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
                    {c.blocked && <span className="mt-1 block text-xs font-semibold text-red-300">🔒 {t('Access blocked')}</span>}
                </span>
            </button>
                <button type="button" aria-label={t('Options for {name}', { name: c.name })} aria-expanded={menu === c.id} disabled={busy}
                    onClick={() => setMenu(m => m === c.id ? '' : c.id)}
                    className="absolute end-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-xl leading-none text-slate-400 hover:bg-slate-800 hover:text-slate-100">⋮</button>
                {menu === c.id && <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenu('')} aria-hidden="true" />
                    <div role="menu" className="absolute end-2 top-12 z-20 w-60 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1 text-sm shadow-xl">
                        <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => { setMenu(''); onOpen(c.id); }}>👤 {t('Open client')}</button>
                        {waNumber(c.phone) && <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => { setMenu(''); window.open(`https://wa.me/${waNumber(c.phone)}`, '_blank', 'noopener'); }}>💬 {t('WhatsApp')}</button>}
                        <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => void act(c, 'pause')}>{c.paused ? `▶️ ${t('Resume training')}` : `⏸ ${t('Pause (travel, holiday)')}`}</button>
                        {c.managed && <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => { setMenu(''); onOpen(c.id, 'Info'); }}>📲 {t('Invite to the app')}</button>}
                        {!c.managed && <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => void act(c, 'block')}>{c.blocked ? `🔓 ${t('Unblock access')}` : `🔒 ${t('Block app access')}`}</button>}
                        <button role="menuitem" className="block w-full px-4 py-2.5 text-start hover:bg-slate-800" onClick={() => void act(c, 'archive')}>🗃️ {t('Archive (inactive)')}</button>
                        <button role="menuitem" className="block w-full border-t border-slate-800 px-4 py-2.5 text-start text-red-300 hover:bg-red-500/10" onClick={() => void act(c, 'remove')}>🗑️ {t('Remove client')}</button>
                    </div>
                </>}
            </div>)}
        </div>
        {!loading && !visible.length && <p className="muted text-sm">{t('No client matches "{search}".', { search })}</p>}
    </section>;
}
