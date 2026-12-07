'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

export const INVITE_STORAGE_KEY = 'hc-performance-invite';

export default function JoinCoach({
    hasCoach,
    onJoined
}: {
    hasCoach: boolean;
    onJoined: () => void;
}) {
    const { t } = useT();
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [success, setSuccess] = useState('');
    const autoTried = useRef(false);

    async function accept(value: string) {
        const clean = value.trim().toUpperCase();
        if (!clean) return;
        setBusy(true);
        setMessage('');
        try {
            const { data, error } = await supabase().rpc('accept_client_invite', { p_code: clean });
            if (error) throw error;
            try { localStorage.removeItem(INVITE_STORAGE_KEY); } catch { /* ignore */ }
            setSuccess(t("You are now connected to {name}.", { name: String(data) }));
            setCode('');
            onJoined();
        } catch (error) {
            try { localStorage.removeItem(INVITE_STORAGE_KEY); } catch { /* ignore */ }
            setMessage((error as { message?: string } | null)?.message || t('Unable to accept invite.'));
        } finally {
            setBusy(false);
        }
    }

    // Invite saved by the login page (the athlete arrived through an invite link).
    useEffect(() => {
        if (autoTried.current) return;
        autoTried.current = true;
        let saved = '';
        try { saved = localStorage.getItem(INVITE_STORAGE_KEY) || ''; } catch { /* ignore */ }
        if (saved) {
            setCode(saved);
            void accept(saved);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (success) {
        return (
            <div className="card border-teal-500/50">
                <p className="font-bold text-teal-400">✓ {success}</p>
                <p className="muted text-sm mt-1">{t('Your coach can now assign your training program.')}</p>
            </div>
        );
    }

    if (hasCoach && !busy && !message) return null;

    return (
        <div className="card space-y-3">
            <h2 className="text-xl font-bold">{hasCoach ? t('Join another coach') : t('Connect with your coach')}</h2>
            <p className="muted text-sm">{t('Enter the invite code your coach sent you.')}</p>
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void accept(code); }}>
                <input
                    placeholder={t("Invite code")}
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    className="font-mono uppercase"
                    maxLength={20}
                    autoCapitalize="characters"
                />
                <button className="btn whitespace-nowrap" disabled={busy || !code.trim()}>
                    {busy ? t('Joining...') : t('Join')}
                </button>
            </form>
            {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}
        </div>
    );
}
