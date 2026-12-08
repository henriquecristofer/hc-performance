'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { authHeaders } from '@/lib/apiAuth';
import { clientCancelMessage, shortDate, type CancelResult } from '@/lib/cancelMessage';
import { dateKey } from './TrainingCalendar';

/** Hours from now until the session (session time read as the device's local time). */
function hoursUntil(date: string, time: string) {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = (time || '00:00').split(':').map(Number);
    return (new Date(y, m - 1, d, hh, mm).getTime() - Date.now()) / 3600000;
}

/**
 * Cancel a session. Coach: records it and gets a WhatsApp / email message ready for the client.
 * Client: cancels in the app; the coach gets a notification.
 */
export default function CancelSession({ clientId, isCoach, noticeHours = 24, defaultDate, defaultTime, onDone, onClose }: {
    clientId: string;
    isCoach: boolean;
    noticeHours?: number;
    defaultDate?: string;
    defaultTime?: string | null;
    onDone?: (r: CancelResult) => void;
    onClose?: () => void;
}) {
    const { t, lang } = useT();
    const [date, setDate] = useState(defaultDate || dateKey(new Date()));
    const [time, setTime] = useState((defaultTime || '').slice(0, 5));
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<CancelResult | null>(null);
    const [contact, setContact] = useState<{ phone: string | null; email: string | null }>({ phone: null, email: null });
    const [copied, setCopied] = useState(false);
    const [notified, setNotified] = useState(0);

    useEffect(() => {
        if (!isCoach) return;
        void supabase().rpc('get_client_info', { p_client: clientId }).then(({ data }) => {
            const row = (Array.isArray(data) ? data[0] : data) as { phone: string | null; email: string | null; login_email: string | null } | undefined;
            if (row) setContact({ phone: row.phone, email: row.email || row.login_email });
        });
    }, [clientId, isCoach]);

    const hours = hoursUntil(date, time);
    const late = hours < noticeHours;

    async function submit() {
        if (!isCoach && !time) { setError(t('Choose the session time.')); return; }
        if (!isCoach && hours < 0) { setError(t('This session has already started. Talk to your coach.')); return; }
        const confirmText = late
            ? t('This is less than {hours}h before the session. It will be counted as a session given. Cancel anyway?', { hours: noticeHours })
            : t('Cancel the session on {date}?', { date: shortDate(date) + (time ? ` ${time}` : '') });
        if (!window.confirm(confirmText)) return;
        setBusy(true); setError('');
        try {
            const res = await fetch('/api/sessions/cancel', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ clientId, date, time: time || null, note }) });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || t('Something went wrong'));
            setResult(json.result as CancelResult);
            setNotified(Number(json.notified || 0));
            onDone?.(json.result as CancelResult);
        } catch (e) {
            setError((e as { message?: string } | null)?.message || t('Something went wrong'));
        } finally {
            setBusy(false);
        }
    }

    if (result) {
        const text = clientCancelMessage(result, lang);
        const wa = contact.phone ? contact.phone.replace(/[^\d]/g, '') : '';
        const tone = result.reason === 'on_time' ? 'border-green-500/50 bg-green-500/10' : 'border-amber-500/60 bg-amber-500/10';
        return <div className={`space-y-3 rounded-xl border p-4 ${tone}`}>
            <p className="font-semibold">{result.reason === 'on_time' ? `✓ ${t('Cancelled on time')}` : `⚠️ ${t('Late cancellation: counted as a session given')}`}</p>
            <p className="whitespace-pre-wrap text-sm">{clientCancelMessage(result, lang, false)}</p>
            {isCoach ? <>
                <p className="text-xs text-slate-400">{notified > 0 ? t('The client received a notification on the phone.') : t('Send the message to the client:')}</p>
                <div className="flex flex-wrap gap-2">
                    <a className="btn text-sm" href={wa.length >= 8 ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
                    <a className="btn2 text-sm" href={`mailto:${contact.email || ''}?subject=${encodeURIComponent(t('Session cancelled'))}&body=${encodeURIComponent(text)}`}>✉️ {t('Email')}</a>
                    <button className="btn2 text-sm" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true)).catch(() => undefined); }}>{copied ? `✓ ${t('Copied')}` : t('Copy')}</button>
                    {onClose && <button className="btn2 text-sm" onClick={onClose}>{t('Close')}</button>}
                </div>
                {!wa && <p className="text-xs text-slate-500">{t('Tip: save the client phone in the Info tab to open WhatsApp straight in their chat.')}</p>}
            </> : <>
                <p className="text-xs text-slate-400">{t('Your coach has been notified.')}</p>
                {onClose && <button className="btn2 text-sm" onClick={onClose}>{t('Close')}</button>}
            </>}
        </div>;
    }

    return <div className="space-y-3 rounded-xl border border-red-500/40 bg-slate-900 p-4">
        <p className="font-semibold">❌ {t('Cancel a session')}</p>
        <div className="grid grid-cols-2 gap-2">
            <div><label className="label">{t('Session date')}</label><input type="date" value={date} min={isCoach ? undefined : dateKey(new Date())} onChange={e => setDate(e.target.value)} /></div>
            <div><label className="label">{t('Session time')}</label><input type="time" value={time} onChange={e => setTime(e.target.value)} /></div>
        </div>
        {(time || isCoach) && hours >= 0 && <p className={`text-sm ${late ? 'text-amber-300' : 'text-green-300'}`}>
            {late
                ? t('Less than {hours}h before the session: it will be counted as a session given.', { hours: noticeHours })
                : t('Within the cancellation period ({hours}h before): it will not be counted.', { hours: noticeHours })}
        </p>}
        {isCoach && hours < 0 && <p className="text-sm text-amber-300">{t('This session time has passed: it will be counted as a late cancellation.')}</p>}
        <textarea rows={2} maxLength={500} placeholder={t('Reason (optional)')} value={note} onChange={e => setNote(e.target.value)} />
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
            <button className="rounded-lg bg-red-500/80 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || !date} onClick={() => void submit()}>{busy ? t('Please wait...') : t('Cancel session')}</button>
            {onClose && <button className="btn2 text-sm" disabled={busy} onClick={onClose}>{t('Back')}</button>}
        </div>
    </div>;
}

type MyPackage = {
    id: string; name: string; description: string | null; total_sessions: number; sessions_left: number;
    starts_on: string; expires_on: string | null; price: number | null; currency: string;
    cancel_notice_hours: number; free_cancellations: number | null; free_used: number;
};

/** Student: their package (sessions left, valid until, description, cancellation policy) and a cancel button. */
export function MyPackageCard({ clientId }: { clientId: string }) {
    const { t, locale } = useT();
    const [packs, setPacks] = useState<MyPackage[]>([]);
    const [cancelling, setCancelling] = useState(false);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        void supabase().rpc('my_packages').then(({ data }) => setPacks((data || []) as MyPackage[]));
    }, [refresh]);

    if (!packs.length) return null;
    const p = packs[0];
    const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    const freeLeft = p.free_cancellations === null ? null : Math.max(0, p.free_cancellations - p.free_used);

    return <section className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
            <div>
                <p className="text-xs font-semibold tracking-widest text-teal-400">{t('MY PACKAGE')}</p>
                <p className="text-lg font-bold">{p.name}</p>
                {p.expires_on && <p className="text-sm text-slate-400">{t('Valid until {date}', { date: fmt(p.expires_on) })}</p>}
            </div>
            <div className="text-end">
                <p className={`text-3xl font-extrabold ${p.sessions_left <= 2 ? 'text-amber-300' : 'text-teal-300'}`}>{p.sessions_left}</p>
                <p className="text-xs text-slate-400">{t('of {total} sessions left', { total: p.total_sessions })}</p>
            </div>
        </div>
        {p.description && <p className="whitespace-pre-wrap text-sm text-slate-300">{p.description}</p>}
        <div className="rounded-xl bg-slate-800 p-3 text-sm">
            <p className="font-semibold">📋 {t('Cancellation policy')}</p>
            <p className="text-slate-300">{t('Cancel at least {hours}h before the session. Later cancellations are counted as a session given.', { hours: p.cancel_notice_hours })}</p>
            {freeLeft !== null && <p className="text-slate-300">{t('Cancellations left in this package: {count} of {total}', { count: freeLeft, total: p.free_cancellations ?? 0 })}</p>}
        </div>
        {cancelling
            ? <CancelSession clientId={clientId} isCoach={false} noticeHours={p.cancel_notice_hours} onDone={() => setRefresh(n => n + 1)} onClose={() => setCancelling(false)} />
            : <button className="btn2 text-sm" onClick={() => setCancelling(true)}>❌ {t('Cancel a session')}</button>}
    </section>;
}
