'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { INVITE_STORAGE_KEY } from '@/components/JoinCoach';
import { useT, LanguageSwitcher } from '@/lib/i18n';

type Mode = 'signin' | 'signup' | 'reset';

export default function Login() {
    const router = useRouter();
    const { t } = useT();
    const [mode, setMode] = useState<Mode>('signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [invited, setInvited] = useState(false);

    // Invite links look like /login?invite=CODE. Keep the code until the athlete is signed in;
    // the dashboard accepts it automatically.
    useEffect(() => {
        const code = new URLSearchParams(window.location.search).get('invite');
        if (!code || !/^[A-Za-z0-9]{6,20}$/.test(code)) return;
        try { localStorage.setItem(INVITE_STORAGE_KEY, code.toUpperCase()); } catch { /* ignore */ }
        setInvited(true);
        setMode('signup');
    }, []);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMessage('');
        try {
            const db = supabase();
            if (mode === 'reset') {
                const { error } = await db.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/reset-password`
                });
                if (error) throw error;
                setMessage(t('If an account exists for this email, a reset link has been sent.'));
                return;
            }
            if (mode === 'signup') {
                // New accounts are always athletes. Coach accounts are promoted by the administrator.
                const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/login` } });
                if (error) throw error;
                if (!data.session) { setMessage(t('Check your email to confirm your account, then sign in.')); return; }
                router.replace('/student');
                return;
            }
            const { error } = await db.auth.signInWithPassword({ email, password });
            if (error) throw error;
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw new Error(t('Authentication failed'));
            const { data: profile, error: pError } = await db.from('profiles').select('role').eq('id', user.id).single();
            if (pError) throw pError;
            router.replace(profile.role === 'trainer' ? '/trainer' : '/student');
        } catch (err) {
            const raw = (err as { message?: string } | null)?.message || '';
            setMessage(raw === 'Invalid login credentials' ? t('Wrong email or password.') : raw || t('Something went wrong'));
        } finally {
            setBusy(false);
        }
    }

    function switchMode(next: Mode) { setMode(next); setMessage(''); }

    const title = mode === 'signup' ? t('Create account') : mode === 'reset' ? t('Reset password') : t('Welcome back');
    const action = mode === 'signup' ? t('Create account') : mode === 'reset' ? t('Send reset link') : t('Sign in');

    return <main className="max-w-md mx-auto p-6 pt-16">
        <LanguageSwitcher className="mb-4 justify-end" />
        <div className="card">
            <p className="text-mint text-xs tracking-widest">HC PERFORMANCE</p>
            <h1 className="text-3xl font-bold my-5">{title}</h1>
            {invited && <p className="rounded-xl border border-teal-500/50 bg-teal-500/10 p-3 text-sm text-teal-200 mb-4">
                {t('You have been invited by your coach.')} {mode === 'signup' ? t('Create your account to get started.') : t('Sign in to accept the invite.')}
            </p>}
            <form onSubmit={submit} className="space-y-4">
                {mode === 'signup' && <div><label className="label">{t('Full name')}</label><input value={name} onChange={e => setName(e.target.value)} autoComplete="name" required /></div>}
                <div><label className="label">{t('Email')}</label><input type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></div>
                {mode !== 'reset' && <div><label className="label">{t('Password')}</label><input type="password" dir="ltr" minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required /></div>}
                <button className="btn w-full" disabled={busy}>{busy ? t('Please wait...') : action}</button>
            </form>
            {message && <p role="status" className="text-amber-200 text-sm mt-4">{message}</p>}
            <div className="mt-5 flex flex-col gap-2 items-start">
                {mode === 'signin' && <>
                    <button className="text-mint underline" onClick={() => switchMode('signup')}>{t('New here? Create an account')}</button>
                    <button className="text-slate-400 underline text-sm" onClick={() => switchMode('reset')}>{t('Forgot your password?')}</button>
                </>}
                {mode !== 'signin' && <button className="text-mint underline" onClick={() => switchMode('signin')}>{t('Back to sign in')}</button>}
            </div>
        </div>
    </main>;
}
