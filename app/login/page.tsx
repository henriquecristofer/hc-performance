'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { INVITE_STORAGE_KEY } from '@/components/JoinCoach';
import { useT, LanguageSwitcher } from '@/lib/i18n';
import InstagramLink from '@/components/InstagramLink';

type Mode = 'signin' | 'signup' | 'reset';

const REMEMBER_KEY = 'hc-performance-remember-email';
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
    const [asCoach, setAsCoach] = useState(false);
    const [coachId, setCoachId] = useState('');
    const [coachName, setCoachName] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(true);

    // "Remember me": the email is kept on this device (never the password; the browser's password manager keeps that).
    useEffect(() => {
        try {
            const saved = localStorage.getItem(REMEMBER_KEY);
            if (saved === '') setRemember(false);
            else if (saved) setEmail(e => e || saved);
        } catch { /* ignore */ }
    }, []);

    // Invite links look like /login?invite=CODE. Keep the code until the athlete is signed in;
    // the dashboard accepts it automatically.
    useEffect(() => {
        const code = new URLSearchParams(window.location.search).get('invite');
        if (!code || !/^[A-Za-z0-9]{6,20}$/.test(code)) return;
        try { localStorage.setItem(INVITE_STORAGE_KEY, code.toUpperCase()); } catch { /* ignore */ }
        setInvited(true);
        setMode('signup');
    }, []);

    // Coach sign-up links look like /login?coach=<id>: the athlete joins that coach.
    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get('coach') || '';
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
        setCoachId(id);
        setMode('signup');
        void supabase().rpc('coach_public_name', { p_coach: id }).then(({ data }) => { if (typeof data === 'string' && data) setCoachName(data); });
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
                // New accounts are athletes. A coach account waits for the administrator's approval.
                const meta: Record<string, string> = { full_name: name.trim() };
                if (asCoach) meta.requested_role = 'coach';
                else if (coachId) meta.coach = coachId;
                const { data, error } = await db.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: `${window.location.origin}/login` } });
                if (error) throw error;
                if (!data.session) { setMessage(t('Check your email to confirm your account, then sign in.')); return; }
                router.replace('/student');
                return;
            }
            const { error } = await db.auth.signInWithPassword({ email, password });
            if (error) throw error;
            try { localStorage.setItem(REMEMBER_KEY, remember ? email.trim() : ''); } catch { /* ignore */ }
            // Ask the browser to offer saving the password (Chrome / Android).
            const w = window as unknown as { PasswordCredential?: new (d: { id: string; password: string }) => Credential };
            if (remember && w.PasswordCredential && navigator.credentials?.store) {
                try { await navigator.credentials.store(new w.PasswordCredential({ id: email.trim(), password })); } catch { /* ignore */ }
            }
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw new Error(t('Authentication failed'));
            const { data: profile, error: pError } = await db.from('profiles').select('role').eq('id', user.id).single();
            if (pError) throw pError;
            // Back to the page that sent them here (e.g. a workout PDF link), only inside this site.
            const next = new URLSearchParams(window.location.search).get('next') || '';
            router.replace(next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : profile.role === 'trainer' ? '/trainer' : '/student');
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

    return <main className="min-h-screen">
        <div className="relative h-56 md:h-80 overflow-hidden">
            <img src="/brand/banner.jpg" alt="Henrique Cristofer · Private personal training · Doha, Qatar" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-ink" />
            <div className="absolute top-3 end-3 rounded-lg bg-black/60 px-2 py-1 backdrop-blur"><LanguageSwitcher /></div>
        </div>
        <div className="relative max-w-md mx-auto px-6 pb-10 -mt-8">
        <div className="card">
            <img src="/brand/wordmark.png" alt="HC Performance" className="mx-auto h-auto w-44" />
            <h1 className="text-3xl font-bold my-5">{title}</h1>
            {invited && <p className="rounded-xl border border-teal-500/50 bg-teal-500/10 p-3 text-sm text-teal-200 mb-4">
                {t('You have been invited by your coach.')} {mode === 'signup' ? t('Create your account to get started.') : t('Sign in to accept the invite.')}
            </p>}
            {coachName && mode === 'signup' && !asCoach && <p className="rounded-xl border border-teal-500/50 bg-teal-500/10 p-3 text-sm text-teal-200 mb-4">
                🏋️ {t('You will train with {name}.', { name: coachName })}
            </p>}
            <form onSubmit={submit} className="space-y-4" method="post" action="#" autoComplete="on">
                {mode === 'signup' && <div><label className="label">{t('Full name')}</label><input id="name" name="name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required /></div>}
                <div><label className="label">{t('Email')}</label><input id="email" name="email" type="email" dir="ltr" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required /></div>
                {mode !== 'reset' && <div><label className="label" htmlFor="password">{t('Password')}</label>
                    <div className="relative">
                        <input id="password" name="password" type={showPassword ? 'text' : 'password'} dir="ltr" minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required className="!pe-12" />
                        <button type="button" className="absolute inset-y-0 end-0 px-3 text-lg" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? t('Hide password') : t('Show password')} aria-pressed={showPassword}>{showPassword ? '🙈' : '👁'}</button>
                    </div>
                </div>}
                {mode === 'signin' && <label className="flex items-center gap-2 text-sm text-slate-300">
                    <input className="!w-auto" type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                    {t('Remember me on this device')}
                </label>}
                {mode === 'signup' && !coachId && <label className="flex items-start gap-2 text-sm">
                    <input className="!w-auto mt-1" type="checkbox" checked={asCoach} onChange={e => setAsCoach(e.target.checked)} />
                    <span>{t("I'm a coach")}<span className="block text-xs text-slate-400">{t('Your coach account will be active after approval by HC Performance.')}</span></span>
                </label>}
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
        <div className="mt-6 text-center"><InstagramLink /></div>
        </div>
    </main>;
}
