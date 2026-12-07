'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Invite = {
    id: string;
    code: string;
    created_at: string;
    expires_at: string;
    used_at: string | null;
    revoked: boolean;
};

type Link = { client_id: string; status: 'active' | 'inactive'; full_name: string; is_managed: boolean };

function errorMessage(error: unknown, fallback: string) {
    return (error as { message?: string } | null)?.message || fallback;
}

export function inviteLink(code: string) {
    return `${window.location.origin}/login?invite=${code}`;
}

export default function ClientManager({
    onChanged,
    onOpenClient
}: {
    onChanged: () => void;
    onOpenClient: (clientId: string) => void;
}) {
    const { t, locale } = useT();
    const [invites, setInvites] = useState<Invite[]>([]);
    const [links, setLinks] = useState<Link[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [newCode, setNewCode] = useState('');
    const [copied, setCopied] = useState(false);
    const [inPersonName, setInPersonName] = useState('');

    async function load() {
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) return;

        const [inv, tc] = await Promise.all([
            db.from('client_invites')
                .select('id,code,created_at,expires_at,used_at,revoked')
                .order('created_at', { ascending: false })
                .limit(50),
            db.from('trainer_clients')
                .select('client_id,status')
                .eq('trainer_id', user.id)
        ]);

        if (inv.error) { setMessage(inv.error.message); return; }
        if (tc.error) { setMessage(tc.error.message); return; }
        setInvites(inv.data || []);

        const ids = (tc.data || []).map(x => x.client_id);
        const names: Record<string, string> = {};
        const managed: Record<string, boolean> = {};
        if (ids.length) {
            const { data: people, error } = await db.from('profiles').select('id,full_name,is_managed').in('id', ids);
            if (error) { setMessage(error.message); return; }
            for (const p of people || []) { names[p.id] = p.full_name; managed[p.id] = Boolean(p.is_managed); }
        }
        setLinks(
            (tc.data || [])
                .map(x => ({ client_id: x.client_id, status: x.status as Link['status'], full_name: names[x.client_id] || t('Unnamed client'), is_managed: managed[x.client_id] || false }))
                .sort((a, b) => a.status.localeCompare(b.status) || a.full_name.localeCompare(b.full_name))
        );
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, []);

    async function createInvite() {
        setBusy(true);
        setMessage('');
        setCopied(false);
        try {
            const { data, error } = await supabase().rpc('create_client_invite');
            if (error) throw error;
            setNewCode(String(data));
            await load();
        } catch (error) {
            setMessage(errorMessage(error, t('Unable to create invite.')));
        } finally {
            setBusy(false);
        }
    }

    async function addInPerson() {
        if (!inPersonName.trim()) return;
        setBusy(true);
        setMessage('');
        try {
            const { error } = await supabase().rpc('create_managed_client', { p_name: inPersonName });
            if (error) throw error;
            setMessage(t('{name} added. Open the client in My Clients to give them a program and start training.', { name: inPersonName.trim() }));
            setInPersonName('');
            await load();
            onChanged();
        } catch (error) {
            setMessage(errorMessage(error, t('Unable to add client.')));
        } finally {
            setBusy(false);
        }
    }

    async function rename(link: Link) {
        const name = window.prompt(t('Client name'), link.full_name);
        if (!name || !name.trim() || name.trim() === link.full_name) return;
        setBusy(true);
        const { error } = await supabase().rpc('rename_managed_client', { p_client: link.client_id, p_name: name });
        if (error) setMessage(error.message);
        await load();
        onChanged();
        setBusy(false);
    }

    async function revokeInvite(invite: Invite) {
        if (!window.confirm(t('Cancel invite {code}?', { code: invite.code }))) return;
        setBusy(true);
        const { error } = await supabase().from('client_invites').update({ revoked: true }).eq('id', invite.id);
        if (error) setMessage(error.message);
        if (invite.code === newCode) setNewCode('');
        await load();
        setBusy(false);
    }

    async function setStatus(link: Link, status: Link['status']) {
        if (status === 'inactive' && !window.confirm(
            t('Deactivate {name}? Their data is kept, but you will no longer see it until you reactivate them.', { name: link.full_name })
        )) return;
        setBusy(true);
        setMessage('');
        const { error } = await supabase().rpc('set_client_status', { p_client: link.client_id, p_status: status });
        if (error) setMessage(error.message);
        await load();
        onChanged();
        setBusy(false);
    }

    async function copy(text: string) {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
        } catch {
            setMessage(t('Copy failed. Select the link and copy it manually.'));
        }
    }

    const now = Date.now();
    const openInvites = invites.filter(i => !i.used_at && !i.revoked && Date.parse(i.expires_at) > now);
    const link = newCode ? inviteLink(newCode) : '';
    const whatsappText = encodeURIComponent(
        t('Hi! Here is your invite to HC Performance, where you will find your training program and log your workouts: {link}', { link })
    );

    return (
        <section className="space-y-5">
            <div className="card space-y-4">
                <div className="flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h2 className="text-xl font-bold">{t('Invite a client')}</h2>
                        <p className="muted text-sm mt-1">{t('Each invite link works once and expires in 14 days.')}</p>
                    </div>
                    <button className="btn" disabled={busy} onClick={createInvite}>
                        {busy ? t('Please wait...') : `+ ${t('New invite')}`}
                    </button>
                </div>

                {newCode && (
                    <div className="rounded-xl border border-teal-500/50 bg-teal-500/10 p-4 space-y-3">
                        <p className="text-sm text-teal-300 font-semibold">{t('Invite created. Send this link to your client:')}</p>
                        <input readOnly dir="ltr" value={link} onFocus={e => e.target.select()} />
                        <div className="flex flex-wrap gap-2">
                            <button className="btn" onClick={() => void copy(link)}>{copied ? `✓ ${t('Copied')}` : t('Copy link')}</button>
                            <a className="btn2 inline-block" href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noopener noreferrer">
                                {t('Send via WhatsApp')}
                            </a>
                        </div>
                        <p className="text-xs text-slate-400">
                            {t('Invite code')}: <span className="font-mono text-slate-200">{newCode}</span> — {t('the client can also type it in their dashboard.')}
                        </p>
                    </div>
                )}

                {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}

                {openInvites.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-sm font-semibold">{t('Pending invites')}</p>
                        {openInvites.map(invite => (
                            <div key={invite.id} className="bg-slate-800 rounded-xl p-3 flex flex-wrap justify-between items-center gap-2">
                                <div>
                                    <p className="font-mono">{invite.code}</p>
                                    <p className="text-xs text-slate-400">{t('Expires {date}', { date: new Date(invite.expires_at).toLocaleDateString(locale) })}</p>
                                </div>
                                <div className="flex gap-2">
                                    <button className="btn2 text-sm" onClick={() => void copy(inviteLink(invite.code))}>{t('Copy link')}</button>
                                    <button className="rounded-lg border border-red-500/50 px-3 py-2 text-sm text-red-400" disabled={busy} onClick={() => void revokeInvite(invite)}>{t('Cancel')}</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="card space-y-3">
                <h2 className="text-xl font-bold">{t('Add an in-person client')}</h2>
                <p className="muted text-sm">{t('For clients who will not use the app. You run and log their workouts from your account.')}</p>
                <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void addInPerson(); }}>
                    <input placeholder={t('Client full name')} value={inPersonName} maxLength={120} onChange={e => setInPersonName(e.target.value)} />
                    <button className="btn whitespace-nowrap" disabled={busy || !inPersonName.trim()}>{t('Add client')}</button>
                </form>
            </div>

            <div className="card space-y-3">
                <h2 className="text-xl font-bold">{t('Clients')}</h2>
                {!links.length && <p className="muted">{t('No clients yet. Create an invite above to add your first client.')}</p>}
                {links.map(l => (
                    <div key={l.client_id} className="flex flex-wrap justify-between items-center gap-2 py-3 border-b border-slate-700 last:border-0">
                        <div>
                            {l.status === 'active'
                                ? <button className="font-semibold hover:text-mint text-start" onClick={() => onOpenClient(l.client_id)}>{l.full_name}</button>
                                : <p className="font-semibold text-slate-500">{l.full_name}</p>}
                            <p className={`text-xs ${l.status === 'active' ? 'text-teal-400' : 'text-slate-500'}`}>
                                {l.status === 'active' ? t('Active') : t('Inactive')} · {l.is_managed ? t('In-person (no account)') : t('App account')}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {l.is_managed && <button className="btn2 text-sm" disabled={busy} onClick={() => void rename(l)}>{t('Rename')}</button>}
                            {l.status === 'active'
                                ? <button className="btn2 text-sm" disabled={busy} onClick={() => void setStatus(l, 'inactive')}>{t('Deactivate')}</button>
                                : <button className="btn2 text-sm" disabled={busy} onClick={() => void setStatus(l, 'active')}>{t('Reactivate')}</button>}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
