'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';
import CancelSession from './CancelSession';

export type PackageRow = {
    id: string;
    client_id: string;
    name: string;
    total_sessions: number;
    used_before: number;
    starts_on: string;
    expires_on: string | null;
    price: number | null;
    currency: string;
    notes: string | null;
    description: string | null;
    cancel_notice_hours: number;
    free_cancellations: number | null;
    status: 'active' | 'closed';
    created_at: string;
    package_usage: { id: string; session_id: string | null; used_on: string; note: string | null }[];
};

export const PACKAGE_SELECT = 'id,client_id,name,total_sessions,used_before,starts_on,expires_on,price,currency,notes,description,cancel_notice_hours,free_cancellations,status,created_at,package_usage(id,session_id,used_on,note)';

export const NOTICE_OPTIONS = [0, 2, 6, 12, 24, 48];
type Cancellation = { id: string; class_date: string; session_time: string | null; late: boolean | null; usage_id: string | null; package_id: string | null; note: string | null };

export function packageUsed(p: PackageRow) { return p.used_before + (p.package_usage?.length || 0); }
export function packageLeft(p: PackageRow) { return Math.max(0, p.total_sessions - packageUsed(p)); }
export function daysUntil(date: string) {
    const [y, m, d] = date.split('-').map(Number);
    const end = new Date(y, m - 1, d).getTime();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return Math.round((end - today.getTime()) / 86400000);
}

const emptyForm = () => ({ id: '', name: '', total: '12', usedBefore: '0', startsOn: dateKey(new Date()), expiresOn: '', price: '', currency: 'QAR', notes: '', description: '', notice: '24', free: '' });

/** Coach: the client's session packages (used / left), manual adjustments and renewals. */
export default function SessionPackages({ clientId, clientName }: { clientId: string; clientName: string }) {
    const { t, locale } = useT();
    const [packages, setPackages] = useState<PackageRow[] | null>(null);
    const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [cancelFor, setCancelFor] = useState('');
    const [cancellations, setCancellations] = useState<Cancellation[]>([]);

    useEffect(() => {
        let active = true;
        supabase().from('class_logs').select('id,class_date,session_time,late,usage_id,package_id,note').eq('client_id', clientId).eq('status', 'cancelled')
            .not('package_id', 'is', null).order('class_date', { ascending: false })
            .then(({ data }) => { if (active) setCancellations((data || []) as Cancellation[]); });
        return () => { active = false; };
    }, [clientId, refresh]);

    useEffect(() => {
        let active = true;
        supabase().from('session_packages').select(PACKAGE_SELECT).eq('client_id', clientId).order('created_at', { ascending: false })
            .then(({ data, error }) => {
                if (!active) return;
                if (error) { setMessage(error.message); setPackages([]); return; }
                setPackages((data || []) as unknown as PackageRow[]);
            });
        return () => { active = false; };
    }, [clientId, refresh]);

    const fmtDate = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }); };

    async function run(action: () => PromiseLike<{ error: { message: string } | null }>) {
        setBusy(true); setMessage('');
        const { error } = await action();
        setBusy(false);
        if (error) setMessage(error.message); else setRefresh(r => r + 1);
        return !error;
    }

    async function createPackage() {
        if (!form) return;
        const total = Math.round(Number(form.total));
        const usedBefore = Math.round(Number(form.usedBefore) || 0);
        if (!(total >= 1 && total <= 500) || usedBefore < 0 || usedBefore > total) { setMessage(t('Check the number of sessions.')); return; }
        const free = form.free.trim() === '' ? null : Math.round(Number(form.free));
        if (free !== null && !(free >= 0 && free <= 500)) { setMessage(t('Check the number of cancellations.')); return; }
        const values = {
            name: form.name.trim() || t('{count} sessions', { count: total }),
            total_sessions: total,
            used_before: usedBefore,
            starts_on: form.startsOn || dateKey(new Date()),
            expires_on: form.expiresOn || null,
            price: form.price.trim() ? Number(form.price.replace(',', '.')) : null,
            currency: form.currency.trim().toUpperCase() || 'QAR',
            notes: form.notes.trim() || null,
            description: form.description.trim() || null,
            cancel_notice_hours: Number(form.notice) || 0,
            free_cancellations: free
        };
        const ok = await run(() => form.id
            ? supabase().from('session_packages').update(values).eq('id', form.id)
            : supabase().from('session_packages').insert({ client_id: clientId, ...values }));
        if (ok) setForm(null);
    }

    const freeUsed = (id: string) => cancellations.filter(c => c.package_id === id && c.late === false && !c.usage_id).length;
    const formFrom = (p: PackageRow) => ({
        id: p.id, name: p.name, total: String(p.total_sessions), usedBefore: String(p.used_before), startsOn: p.starts_on,
        expiresOn: p.expires_on || '', price: p.price !== null ? String(p.price) : '', currency: p.currency, notes: p.notes || '',
        description: p.description || '', notice: String(p.cancel_notice_hours ?? 24), free: p.free_cancellations === null ? '' : String(p.free_cancellations)
    });

    const active = (packages || []).filter(p => p.status === 'active');
    const closed = (packages || []).filter(p => p.status === 'closed');

    const card = (p: PackageRow) => {
        const used = packageUsed(p);
        const left = packageLeft(p);
        const pct = Math.min(100, Math.round(used / p.total_sessions * 100));
        const expiresIn = p.expires_on ? daysUntil(p.expires_on) : null;
        const low = left <= 2;
        const usage = [...(p.package_usage || [])].sort((a, b) => b.used_on.localeCompare(a.used_on));
        return (
            <div key={p.id} className={`rounded-xl border p-4 space-y-3 ${p.status === 'active' ? (low ? 'border-amber-500/60 bg-amber-500/5' : 'border-teal-500/40 bg-slate-900') : 'border-slate-700 bg-slate-900 opacity-80'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <p className="font-bold text-lg">{p.name}</p>
                        <p className="text-xs text-slate-400">
                            {t('Started {date}', { date: fmtDate(p.starts_on) })}
                            {p.expires_on && <> · <span className={expiresIn !== null && expiresIn <= 7 ? 'text-amber-300' : ''}>{expiresIn !== null && expiresIn < 0 ? t('Expired {date}', { date: fmtDate(p.expires_on) }) : t('Expires {date}', { date: fmtDate(p.expires_on) })}</span></>}
                            {p.price !== null && <> · <span dir="ltr">{Number(p.price).toLocaleString(locale)} {p.currency}</span></>}
                        </p>
                    </div>
                    <div className="text-end">
                        <p className={`text-3xl font-extrabold ${low ? 'text-amber-300' : 'text-teal-300'}`}>{left}</p>
                        <p className="text-xs text-slate-400">{t('sessions left')}</p>
                    </div>
                </div>
                <div>
                    <div className="h-2 rounded-full bg-slate-700"><div className={`h-2 rounded-full ${low ? 'bg-amber-400' : 'bg-teal-400'}`} style={{ width: `${pct}%` }} /></div>
                    <p className="mt-1 text-xs text-slate-400">{t('{used} of {total} used', { used, total: p.total_sessions })}{p.used_before > 0 ? ` · ${t('{count} before the app', { count: p.used_before })}` : ''}</p>
                </div>
                {p.description && <p className="text-sm text-slate-200 whitespace-pre-wrap">{p.description}</p>}
                <p className="text-xs text-slate-400">📋 {t('Cancel at least {hours}h before', { hours: p.cancel_notice_hours })} · {p.free_cancellations === null ? t('No limit of cancellations') : t('{used} of {total} cancellations used', { used: freeUsed(p.id), total: p.free_cancellations })}</p>
                {p.notes && <p className="text-sm text-slate-400 whitespace-pre-wrap">🔒 {p.notes}</p>}

                {p.status === 'active' && cancelFor === p.id && <CancelSession clientId={clientId} isCoach noticeHours={p.cancel_notice_hours}
                    onDone={() => setRefresh(r => r + 1)} onClose={() => setCancelFor('')} />}
                {p.status === 'active' && (
                    <div className="flex flex-wrap gap-2">
                        {cancelFor !== p.id && <button className="btn2 text-sm" disabled={busy} onClick={() => setCancelFor(p.id)}>❌ {t('Cancel a session')}</button>}
                        <button className="btn2 text-sm" disabled={busy} onClick={() => { setForm(formFrom(p)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>✏️ {t('Edit')}</button>
                        <button className="btn2 text-sm" disabled={busy || left <= 0} onClick={() => void run(() => supabase().from('package_usage').insert({ package_id: p.id, used_on: dateKey(new Date()), note: t('Manual') }))}>
                            + {t('Count a session')}
                        </button>
                        <button className="btn2 text-sm" disabled={busy} onClick={() => { if (window.confirm(t('Close this package?'))) void run(() => supabase().from('session_packages').update({ status: 'closed' }).eq('id', p.id)); }}>
                            {t('Close package')}
                        </button>
                        {left <= 2 && <button className="btn text-sm" disabled={busy} onClick={() => setForm({ ...formFrom(p), id: '', usedBefore: '0', startsOn: dateKey(new Date()), expiresOn: '' })}>↻ {t('Renew')}</button>}
                    </div>
                )}
                {p.status === 'closed' && (
                    <button className="text-xs text-teal-400 underline" disabled={busy} onClick={() => void run(() => supabase().from('session_packages').update({ status: 'active' }).eq('id', p.id))}>{t('Reopen')}</button>
                )}

                {cancellations.some(c => c.package_id === p.id) && (
                    <details>
                        <summary className="cursor-pointer text-sm text-slate-300">{t('Cancellations ({count})', { count: cancellations.filter(c => c.package_id === p.id).length })}</summary>
                        <ul className="mt-2 space-y-1">
                            {cancellations.filter(c => c.package_id === p.id).map(c => (
                                <li key={c.id} className="text-sm">
                                    {fmtDate(c.class_date)}{c.session_time ? ` · ${c.session_time.slice(0, 5)}` : ''} · <span className={c.late || c.usage_id ? 'text-amber-300' : 'text-green-300'}>
                                        {c.late ? t('Late (counted)') : c.usage_id ? t('Limit reached (counted)') : t('On time (not counted)')}
                                    </span>
                                    {c.note && <span className="text-slate-400"> · {c.note}</span>}
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
                {usage.length > 0 && (
                    <details>
                        <summary className="cursor-pointer text-sm text-slate-300">{t('Sessions used ({count})', { count: usage.length })}</summary>
                        <ul className="mt-2 space-y-1">
                            {usage.map(u => (
                                <li key={u.id} className="flex items-center justify-between gap-2 text-sm">
                                    <span>{fmtDate(u.used_on)} <span className="text-slate-400">· {u.session_id ? t('Workout logged') : (u.note || t('Manual'))}</span></span>
                                    {p.status === 'active' && <button className="text-slate-500 hover:text-red-400" aria-label={t('Remove')} disabled={busy}
                                        onClick={() => { if (window.confirm(t('Give this session back to the package?'))) void run(() => supabase().from('package_usage').delete().eq('id', u.id)); }}>✕</button>}
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
            </div>
        );
    };

    return (
        <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-xl font-bold">{t('Session packages')}</h2>
                    <p className="text-sm text-slate-400">{t('In-person sessions you finish in the app are counted automatically. Only you see this.')}</p>
                </div>
                {!form && <button className="btn" onClick={() => setForm(emptyForm())}>+ {t('New package')}</button>}
            </div>

            {form && (
                <div className="rounded-xl border border-teal-500/40 bg-slate-900 p-4 space-y-3">
                    <p className="font-semibold">{form.id ? t('Edit package') : t('New package for {name}', { name: clientName || t('this client') })}</p>
                    <div className="grid gap-3 md:grid-cols-2">
                        <div><label className="label">{t('Name (optional)')}</label><input value={form.name} placeholder={t('e.g. 12 sessions – January')} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><label className="label">{t('Sessions')}</label><input type="number" min={1} max={500} value={form.total} onChange={e => setForm({ ...form, total: e.target.value })} /></div>
                            <div><label className="label">{t('Already used')}</label><input type="number" min={0} value={form.usedBefore} onChange={e => setForm({ ...form, usedBefore: e.target.value })} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><label className="label">{t('Start date')}</label><input type="date" value={form.startsOn} onChange={e => setForm({ ...form, startsOn: e.target.value })} /></div>
                            <div><label className="label">{t('Expires (optional)')}</label><input type="date" value={form.expiresOn} onChange={e => setForm({ ...form, expiresOn: e.target.value })} /></div>
                        </div>
                        <div className="grid grid-cols-[1fr_90px] gap-2">
                            <div><label className="label">{t('Price (optional)')}</label><input inputMode="decimal" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></div>
                            <div><label className="label">{t('Currency')}</label><input value={form.currency} maxLength={8} onChange={e => setForm({ ...form, currency: e.target.value })} /></div>
                        </div>
                    </div>
                    <div><label className="label">{t('Description for the client (sessions, price, what is included)')}</label><textarea rows={3} maxLength={2000} value={form.description} placeholder={t('e.g. 10 personal training sessions of 60 min, valid for 2 months.')} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
                    <div className="grid gap-3 md:grid-cols-2">
                        <div><label className="label">{t('Cancellation notice')}</label>
                            <select value={form.notice} onChange={e => setForm({ ...form, notice: e.target.value })}>
                                {NOTICE_OPTIONS.map(h => <option key={h} value={h}>{h === 0 ? t('No minimum notice') : t('{hours}h before', { hours: h })}</option>)}
                            </select>
                        </div>
                        <div><label className="label">{t('Cancellations allowed on time')}</label><input type="number" min={0} max={500} placeholder={t('No limit')} value={form.free} onChange={e => setForm({ ...form, free: e.target.value })} /></div>
                    </div>
                    <p className="text-xs text-slate-400">{t('Cancelled within the notice: not counted (up to the allowed number). Cancelled later: counted as a session given. The client sees the description and the policy in the app.')}</p>
                    <div><label className="label">{t('Private notes (only you)')}</label><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
                    <div className="flex gap-2">
                        <button className="btn" disabled={busy} onClick={createPackage}>{busy ? t('Saving...') : t('Save package')}</button>
                        <button className="btn2" disabled={busy} onClick={() => setForm(null)}>{t('Cancel')}</button>
                    </div>
                </div>
            )}

            {packages === null && <p className="muted">{t('Loading...')}</p>}
            {packages?.length === 0 && !form && <p className="muted">{t('No package yet. Create one to track paid sessions.')}</p>}
            {active.map(card)}
            {closed.length > 0 && (
                <details>
                    <summary className="cursor-pointer text-sm text-slate-400">{t('Closed packages ({count})', { count: closed.length })}</summary>
                    <div className="mt-3 space-y-3">{closed.map(card)}</div>
                </details>
            )}
            {message && <p className="text-sm text-amber-300">{message}</p>}
        </section>
    );
}
