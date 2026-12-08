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

    async function load() {
        const db = supabase();
        const { data: isAdmin } = await db.rpc('is_admin');
        if (!isAdmin) { setAdmin(false); return; }
        setAdmin(true);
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
                <p className="text-sm text-slate-300">{t('{count} active clients', { count: c.clients })}</p>
            </div>)}
        </div>
    </section>;
}
