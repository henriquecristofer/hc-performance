'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authHeaders } from '@/lib/apiAuth';
import { VAPID_PUBLIC_KEY } from '@/lib/push';
import { useT } from '@/lib/i18n';

type State = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on';
const DISMISS_KEY = 'hc-push-card-dismissed';

function keyBytes(base64: string) {
    const padded = (base64 + '='.repeat((4 - base64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(padded);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
}

async function currentSubscription() {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
}

async function saveSubscription(sub: PushSubscription, lang: string) {
    const json = sub.toJSON();
    const { error } = await supabase().rpc('save_push_subscription', {
        p_endpoint: sub.endpoint, p_p256dh: json.keys?.p256dh || '', p_auth: json.keys?.auth || '', p_lang: lang
    });
    if (error) throw error;
}

/** Turn phone reminders on/off. "sidebar" is a compact row; "card" is a home prompt shown until enabled. */
export default function PushToggle({ variant = 'sidebar' }: { variant?: 'sidebar' | 'card' }) {
    const { t, lang } = useT();
    const [state, setState] = useState<State>('loading');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const [dismissed, setDismissed] = useState(true);

    useEffect(() => {
        try { setDismissed(localStorage.getItem(DISMISS_KEY) === '1'); } catch { setDismissed(false); }
        const ua = navigator.userAgent;
        const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
        const standalone = window.matchMedia('(display-mode: standalone)').matches
            || (navigator as Navigator & { standalone?: boolean }).standalone === true;
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
            setState(ios && !standalone ? 'ios-install' : 'unsupported');
            return;
        }
        if (Notification.permission === 'denied') { setState('denied'); return; }
        currentSubscription()
            .then(sub => setState(sub && Notification.permission === 'granted' ? 'on' : 'off'))
            .catch(() => setState('off'));
    }, []);

    // Keep the reminder language in step with the app language.
    useEffect(() => {
        if (state !== 'on') return;
        currentSubscription().then(sub => sub && saveSubscription(sub, lang)).catch(() => { /* retried next time */ });
    }, [state, lang]);

    async function enable() {
        setBusy(true); setMsg('');
        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') { setState(permission === 'denied' ? 'denied' : 'off'); return; }
            const reg = await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.getSubscription()
                || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
            await saveSubscription(sub, lang);
            setState('on');
            setMsg(t('Reminders are on.'));
        } catch {
            setMsg(t('Could not turn on reminders. Try again.'));
        } finally { setBusy(false); }
    }

    async function disable() {
        setBusy(true); setMsg('');
        try {
            const sub = await currentSubscription();
            if (sub) {
                await supabase().rpc('delete_push_subscription', { p_endpoint: sub.endpoint });
                await sub.unsubscribe();
            }
            setState('off');
        } catch {
            setMsg(t('Could not turn off reminders. Try again.'));
        } finally { setBusy(false); }
    }

    async function test() {
        setBusy(true); setMsg('');
        try {
            const res = await fetch('/api/push/test', { method: 'POST', headers: await authHeaders() });
            const body = await res.json().catch(() => ({}));
            setMsg(res.ok ? t('Test sent. It should arrive in a few seconds.') : t(body.error || 'Something went wrong. Try again.'));
        } catch {
            setMsg(t('Something went wrong. Try again.'));
        } finally { setBusy(false); }
    }

    function dismiss() {
        try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
        setDismissed(true);
    }

    if (variant === 'card') {
        if (dismissed || (state !== 'off' && state !== 'ios-install')) return null;
        return <section className="card flex flex-wrap items-center gap-3">
            <span className="text-2xl" aria-hidden="true">🔔</span>
            <div className="min-w-0 flex-1">
                <p className="font-semibold">{t('Get reminders on your phone')}</p>
                <p className="muted text-sm">
                    {state === 'ios-install'
                        ? t('On iPhone, first add the app to your Home Screen (Share → Add to Home Screen), then open it from there.')
                        : t('Training days, weekly check-in and coach alerts. Once a day at most.')}
                </p>
                {msg && <p className="mt-1 text-sm text-teal-300">{msg}</p>}
            </div>
            <div className="flex gap-2">
                {state === 'off' && <button className="btn" onClick={enable} disabled={busy}>{t('Turn on')}</button>}
                <button className="btn2" onClick={dismiss}>{t('Not now')}</button>
            </div>
        </section>;
    }

    if (state === 'loading' || state === 'unsupported') return null;
    return <div className="space-y-1 px-3 text-sm text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true">🔔</span>
            {state === 'on' && <>
                <span className="text-teal-300">{t('Reminders on')}</span>
                <button className="underline" onClick={test} disabled={busy}>{t('Test')}</button>
                <button className="underline" onClick={disable} disabled={busy}>{t('Turn off')}</button>
            </>}
            {state === 'off' && <button className="underline text-slate-300" onClick={enable} disabled={busy}>{t('Turn on reminders')}</button>}
            {state === 'denied' && <span>{t('Notifications are blocked in your phone settings.')}</span>}
            {state === 'ios-install' && <span>{t('Add the app to your Home Screen to get reminders.')}</span>}
        </div>
        {msg && <p className="text-xs text-teal-300">{msg}</p>}
    </div>;
}
