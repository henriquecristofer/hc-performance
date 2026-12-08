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
    const [coachRequest, setCoachRequest] = useState<'pending' | 'approved' | 'declined' | ''>('');

    useEffect(() => {
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) return;
            const { data } = await db.from('coach_requests').select('status').eq('user_id', user.id).maybeSingle();
            if (data?.status) setCoachRequest(data.status as 'pending' | 'approved' | 'declined');
        })();
    }, []);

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

    if (coachRequest === 'pending' || coachRequest === 'approved') return (
        <div className="card space-y-3">
            <h2 className="text-xl font-bold">⏳ {t('Coach account waiting for approval')}</h2>
            <p className="muted text-sm">{coachRequest === 'approved'
                ? t('Your coach account was approved. Close and open the app again to enter the coach area.')
                : t('HC Performance will review your coach account. After approval, close and open the app again to enter the coach area.')}</p>
        </div>
    );
    if (coachRequest === 'declined') return (
        <div className="card space-y-3">
            <h2 className="text-xl font-bold">{t('Coach account not approved')}</h2>
            <p className="muted text-sm">{t('Contact HC Performance for more information.')}</p>
        </div>
    );

    if (hasCoach && !busy && !message) return null;

    return (
        <div className="card space-y-3">
            <h2 className="text-xl font-bold">⏳ {t('Waiting for approval')}</h2>
            <p className="muted text-sm">{busy ? t('Joining...') : t('Your account is waiting for your coach to approve it. Your training will appear here as soon as it is ready.')}</p>
            {message && <p role="status" className="text-amber-200 text-sm">{message}</p>}
        </div>
    );
}
