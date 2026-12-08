'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Link = { client_id: string; status: 'active' | 'inactive'; full_name: string; is_managed: boolean };

function errorMessage(error: unknown, fallback: string) {
    return (error as { message?: string } | null)?.message || fallback;
}

export function appLink(coachId?: string) {
    return coachId ? `${window.location.origin}/login?coach=${coachId}` : `${window.location.origin}/login`;
}

export default function ClientManager({
    onChanged,
    onOpenClient
}: {
    onChanged: () => void;
    onOpenClient: (clientId: string) => void;
}) {
    const { t } = useT();
    const [links, setLinks] = useState<Link[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [copied, setCopied] = useState(false);
    const [inPersonName, setInPersonName] = useState('');
    const [myId, setMyId] = useState('');
    const [adding, setAdding] = useState<'' | 'app' | 'inperson'>('');
    const [search, setSearch] = useState('');
    const [showInactive, setShowInactive] = useState(false);

    async function load() {
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) return;
        setMyId(user.id);

        const tc = await db.from('trainer_clients').select('client_id,status').eq('trainer_id', user.id).neq('status', 'pending');
        if (tc.error) { setMessage(tc.error.message); return; }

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

    const link = typeof window === 'undefined' || !myId ? '' : appLink(myId);
    const whatsappText = encodeURIComponent(
        t('Hi! Create your account on HC Performance to see your training program and log your workouts: {link}', { link })
    );

    const q = search.trim().toLowerCase();
    const match = (l: Link) => !q || l.full_name.toLowerCase().includes(q);
    const active = links.filter(l => l.status === 'active' && match(l));
    const inactive = links.filter(l => l.status !== 'active' && match(l));

    const row = (l: Link) => (
        <div key={l.client_id} className="flex flex-wrap justify-between items-center gap-2 py-3 border-b border-slate-700 last:border-0">
            <div>
                {l.status === 'active'
                    ? <button className="font-semibold hover:text-mint text-start" onClick={() => onOpenClient(l.client_id)}>{l.full_name}</button>
                    : <p className="font-semibold text-slate-500">{l.full_name}</p>}
                <p className="text-xs text-slate-500">{l.is_managed ? t('In-person (no account)') : t('App account')}</p>
            </div>
            <div className="flex gap-2">
                {l.is_managed && <button className="btn2 text-sm" disabled={busy} onClick={() => void rename(l)}>{t('Rename')}</button>}
                {l.status === 'active'
                    ? <button className="btn2 text-sm" disabled={busy} onClick={() => void setStatus(l, 'inactive')}>{t('Deactivate')}</button>
                    : <button className="btn2 text-sm" disabled={busy} onClick={() => void setStatus(l, 'active')}>{t('Reactivate')}</button>}
            </div>
        </div>
    );

    return (
        <section className="space-y-4">
            <div className="card space-y-3">
                <div className="flex flex-wrap gap-2">
                    <button className={adding === 'app' ? 'btn' : 'btn2'} onClick={() => { setAdding(adding === 'app' ? '' : 'app'); setMessage(''); }}>+ {t('Invite client')}</button>
                    <button className={adding === 'inperson' ? 'btn' : 'btn2'} onClick={() => { setAdding(adding === 'inperson' ? '' : 'inperson'); setMessage(''); }}>+ {t('In-person client')}</button>
                </div>

                {adding === 'app' && <div className="space-y-3 rounded-xl bg-slate-800 p-3">
                    <p className="muted text-sm">{t('Send this link. When the client creates an account, they appear in your client list automatically. No code needed.')}</p>
                    <input readOnly dir="ltr" value={link} onFocus={e => e.target.select()} />
                    <div className="flex flex-wrap gap-2">
                        <button className="btn" onClick={() => void copy(link)}>{copied ? `✓ ${t('Copied')}` : t('Copy link')}</button>
                        <a className="btn2 inline-block" href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noopener noreferrer">{t('Send via WhatsApp')}</a>
                    </div>
                </div>}

                {adding === 'inperson' && <div className="space-y-3 rounded-xl bg-slate-800 p-3">
                    <p className="muted text-sm">{t('For clients who will not use the app. You run and log their workouts from your account.')}</p>
                    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void addInPerson(); }}>
                        <input placeholder={t('Client full name')} value={inPersonName} maxLength={120} onChange={e => setInPersonName(e.target.value)} />
                        <button className="btn whitespace-nowrap" disabled={busy || !inPersonName.trim()}>{t('Add client')}</button>
                    </form>
                </div>}
                {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}
            </div>

            <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-bold">{t('Clients')} <span className="text-base font-normal text-slate-400">({links.filter(l => l.status === 'active').length})</span></h2>
                    {links.length > 6 && <input className="!w-auto md:!w-64" placeholder={t('Search client...')} value={search} onChange={e => setSearch(e.target.value)} />}
                </div>
                {!links.length && <p className="muted">{t('No clients yet. Tap "Invite client" to add your first client.')}</p>}
                {active.map(row)}
                {links.length > 0 && !active.length && <p className="muted text-sm">{t('No active clients found.')}</p>}

                {inactive.length > 0 && <div className="pt-2">
                    <button className="text-sm text-slate-400 underline" onClick={() => setShowInactive(!showInactive)}>
                        {showInactive ? t('Hide inactive clients') : t('Show inactive clients ({count})', { count: inactive.length })}
                    </button>
                    {showInactive && <div className="mt-2">{inactive.map(row)}</div>}
                </div>}
            </div>
        </section>
    );
}
