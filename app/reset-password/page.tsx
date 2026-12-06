'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
    const router = useRouter();
    const [ready, setReady] = useState(false);
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const db = supabase();
        // The recovery link signs the user in; wait for that session before allowing a new password.
        const { data: { subscription } } = db.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY' || session) setReady(true);
        });
        void db.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
        return () => subscription.unsubscribe();
    }, []);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        if (password !== confirm) { setMessage('Passwords do not match.'); return; }
        setBusy(true);
        setMessage('');
        try {
            const { error } = await supabase().auth.updateUser({ password });
            if (error) throw error;
            await supabase().auth.signOut();
            setMessage('Password updated. Redirecting to sign in...');
            setTimeout(() => router.replace('/login'), 1500);
        } catch (err) {
            setMessage(err instanceof Error ? err.message : 'Unable to update password');
        } finally {
            setBusy(false);
        }
    }

    return <main className="max-w-md mx-auto p-6 pt-16">
        <div className="card">
            <p className="text-mint text-xs tracking-widest">HC PERFORMANCE</p>
            <h1 className="text-3xl font-bold my-5">Choose a new password</h1>
            {!ready
                ? <p className="muted">Validating your reset link... If nothing happens, request a new link from the sign-in page.</p>
                : <form onSubmit={submit} className="space-y-4">
                    <div><label className="label">New password</label><input type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required /></div>
                    <div><label className="label">Confirm password</label><input type="password" minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required /></div>
                    <button className="btn w-full" disabled={busy}>{busy ? 'Please wait...' : 'Update password'}</button>
                </form>}
            {message && <p role="status" className="text-amber-200 text-sm mt-4">{message}</p>}
        </div>
    </main>;
}
