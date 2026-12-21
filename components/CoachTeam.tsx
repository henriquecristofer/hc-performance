'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Request = { user_id: string; full_name: string; email: string | null; created_at: string };
type Coach = { coach_id: string; full_name: string; email: string | null; clients: number; since: string };

/**
 * Administrator only (the first coach): approve new coaches and see the team.
 * compact = only the pending requests (used on the Today screen).
 */
export default function CoachTeam({ compact = false }: { compact?: boolean }) {
    const { t, locale } = useT();
    const [admin, setAdmin] = useState(false);
    const [requests, setRequests] = useState<Request[]>([]);
    const [coaches, setCoaches] = useState<Coach[]>([]);
    const [busy, setBusy] = useState('');
    const [message, setMessage] = useState('');
    const [copied, setCopied] = useState(false);
    const [inviting, setInviting] = useState(false);
    const [me, setMe] = useState('');
    // Removing a coach: who it is and who receives their clients.
    const [removing, setRemoving] = useState<Coach | null>(null);
    const [moveTo, setMoveTo] = useState('');

    async function load() {
        const db = supabase();
        const { data: isAdmin } = await db.rpc('is_admin');
        if (!isAdmin) { setAdmin(false); return; }
        setAdmin(true);
        const { data: { user } } = await db.auth.getUser();
        setMe(user?.id || '');
        const [r, c] = await Promise.all([db.rpc('admin_coach_requests'), compact ? Promise.resolve({ data: [] }) : db.rpc('admin_coaches')]);
        setRequests((r.data || []) as Request[]);
        setCoaches((c.data || []) as Coach[]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, []);

    async function decide(item: Request, approve: boolean) {
        const name = item.full_name || item.email || t('Coach');
        if (!approve && !window.confirm(t('Decline {name} as a coach?', { name }))) return;
        setBusy(item.user_id); setMessage('');
        const { error } = await supabase().rpc('decide_coach_request', { p_user: item.user_id, p_approve: approve });
        setBusy('');
        if (error) { setMessage(error.message); return; }
        if (approve) setMessage(t('{name} is now a coach. Ask them to close and open the app again.', { name }));
        await load();
    }

    async function removeCoach() {
        if (!removing) return;
        const name = removing.full_name || removing.email || t('Coach');
        const target = coaches.find(c => c.coach_id === (moveTo || me));
        if (!window.confirm(t('Remove {name} as a coach? Their {count} clients, programs and templates move to {to}. This cannot be undone here.', { name, count: removing.clients, to: target?.full_name || t('you') }))) return;
        setBusy(removing.coach_id); setMessage('');
        const { error } = await supabase().rpc('admin_remove_coach', { p_coach: removing.coach_id, p_move_to: moveTo || me });
        setBusy('');
        if (error) { setMessage(error.message); return; }
        setMessage(t('{name} is no longer a coach. Their clients now belong to {to}.', { name, to: target?.full_name || t('you') }));
        setRemoving(null);
        await load();
    }

    const signupLink = typeof window === 'undefined' ? '' : `${window.location.origin}/login`;
    async function copy() {
        try { await navigator.clipboard.writeText(signupLink); setCopied(true); } catch { /* ignore */ }
    }
    const waText = encodeURIComponent(t('Hi! Create your coach account on HC Performance: open {link}, tap "Create an account" and tick "I\'m a coach".', { link: signupLink }));

    if (!admin) return null;
    if (compact && !requests.length && !message) return null;

    const requestList = requests.length > 0 && <div className="space-y-2">
        <h2 className="text-lg font-bold">🧑‍🏫 {t('New coaches waiting for approval')}</h2>
        {requests.map(item => <div key={item.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
            <div className="min-w-0">
                <p className="truncate font-semibold">{item.full_name || t('Coach')}</p>
                <p className="truncate text-xs text-slate-400" dir="ltr">{item.email}</p>
                <p className="text-xs text-slate-500">{t('Signed up {date}', { date: new Date(item.created_at).toLocaleDateString(locale) })}</p>
            </div>
            <div className="flex gap-2">
                <button className="btn text-sm" disabled={busy === item.user_id} onClick={() => void decide(item, true)}>✓ {t('Approve')}</button>
                <button className="btn2 text-sm" disabled={busy === item.user_id} onClick={() => void decide(item, false)}>{t('Decline')}</button>
            </div>
        </div>)}
    </div>;

    if (compact) return <section className="card space-y-3 border-teal-500/50">
        {requestList}
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </section>;

    return <section className="card space-y-4">
        <div>
            <h2 className="text-xl font-bold">🧑‍🏫 {t('Coach team')}</h2>
            <p className="muted text-sm">{t('Other coaches can use the app with the HC Performance brand. Each coach sees only their own clients.')}</p>
        </div>
        <button className={inviting ? 'btn' : 'btn2'} onClick={() => setInviting(!inviting)}>+ {t('Invite a coach')}</button>
        {inviting && <div className="rounded-xl bg-slate-800 p-3 space-y-2">
            <p className="text-xs text-slate-400">{t('Send this link. The coach creates an account, ticks "I\'m a coach" and waits for your approval.')}</p>
            <div className="flex flex-wrap gap-2">
                <button className="btn2 text-sm" onClick={() => void copy()}>{copied ? `✓ ${t('Copied')}` : t('Copy link')}</button>
                <a className="btn2 text-sm" href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer">{t('Send via WhatsApp')}</a>
            </div>
        </div>}
        {requestList}
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
        <div className="space-y-2">
            <p className="text-sm font-semibold">{t('Coaches')} ({coaches.length})</p>
            {coaches.map(c => <div key={c.coach_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
                <div className="min-w-0">
                    <p className="truncate font-semibold">{c.full_name || t('Coach')}</p>
                    <p className="truncate text-xs text-slate-400" dir="ltr">{c.email}</p>
                </div>
                <div className="flex items-center gap-3">
                    <p className="text-sm text-slate-300">{t('{count} active clients', { count: c.clients })}</p>
                    {c.coach_id === me
                        ? <span className="rounded-full bg-teal-500/15 px-2 py-1 text-xs text-teal-300">{t('Administrator')}</span>
                        : <button className="rounded-lg border border-red-500/50 px-3 py-1 text-sm text-red-400" onClick={() => { setRemoving(c); setMoveTo(me); setMessage(''); }}>{t('Remove')}</button>}
                </div>
                {removing?.coach_id === c.coach_id && <div className="w-full space-y-2 rounded-lg border border-red-500/40 bg-slate-900 p-3">
                    <p className="text-sm">{t('Remove {name} as a coach. They lose access to the coach area. Nothing is deleted: their clients, programs, history and templates move to the coach you choose.', { name: c.full_name || c.email || t('Coach') })}</p>
                    <label className="label" htmlFor="move-to">{t('Move their clients to')}</label>
                    <select id="move-to" value={moveTo} onChange={e => setMoveTo(e.target.value)}>
                        {coaches.filter(o => o.coach_id !== c.coach_id).map(o => <option key={o.coach_id} value={o.coach_id}>{o.full_name || o.email}{o.coach_id === me ? ` (${t('you')})` : ''}</option>)}
                    </select>
                    <div className="flex flex-wrap gap-2">
                        <button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white" disabled={busy === c.coach_id} onClick={() => void removeCoach()}>{busy === c.coach_id ? t('Please wait...') : t('Remove coach')}</button>
                        <button className="btn2 text-sm" onClick={() => setRemoving(null)}>{t('Cancel')}</button>
                    </div>
                </div>}
            </div>)}
        </div>
    </section>;
}
