'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

type Pending = { client_id: string; full_name: string; email: string | null; created_at: string };

/** New athletes who created an account and wait for the coach to approve them. */
export default function PendingApprovals({ onChanged }: { onChanged: () => void }) {
    const { t, locale } = useT();
    const [items, setItems] = useState<Pending[]>([]);
    const [busy, setBusy] = useState('');
    const [message, setMessage] = useState('');

    async function load() {
        const { data, error } = await supabase().rpc('pending_clients');
        if (!error) setItems((data || []) as Pending[]);
    }
    useEffect(() => { void load(); }, []);

    async function decide(item: Pending, approve: boolean) {
        const name = item.full_name || item.email || t('Unnamed client');
        if (!approve && !window.confirm(t('Decline {name}? They will not see your programs.', { name }))) return;
        setBusy(item.client_id);
        setMessage('');
        const { error } = await supabase().rpc('set_client_status', { p_client: item.client_id, p_status: approve ? 'active' : 'inactive' });
        setBusy('');
        if (error) { setMessage(error.message); return; }
        if (approve) setMessage(t('{name} approved. Open the client to build their program.', { name }));
        await load();
        onChanged();
    }

    if (!items.length && !message) return null;
    return <section className="card space-y-3 border-teal-500/50">
        {items.length > 0 && <>
            <div>
                <h2 className="text-lg font-bold">🆕 {t('New athletes waiting for approval')}</h2>
                <p className="muted text-sm">{t('They created an account. Approve to see their data and build their program.')}</p>
            </div>
            {items.map(item => <div key={item.client_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
                <div className="min-w-0">
                    <p className="truncate font-semibold">{item.full_name || t('Unnamed client')}</p>
                    <p className="truncate text-xs text-slate-400" dir="ltr">{item.email}</p>
                    <p className="text-xs text-slate-500">{t('Signed up {date}', { date: new Date(item.created_at).toLocaleDateString(locale) })}</p>
                </div>
                <div className="flex gap-2">
                    <button className="btn text-sm" disabled={busy === item.client_id} onClick={() => void decide(item, true)}>✓ {t('Approve')}</button>
                    <button className="btn2 text-sm" disabled={busy === item.client_id} onClick={() => void decide(item, false)}>{t('Decline')}</button>
                </div>
            </div>)}
        </>}
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </section>;
}
