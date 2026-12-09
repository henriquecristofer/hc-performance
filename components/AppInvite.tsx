'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, useT, type Lang } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';

const MESSAGES: Record<Lang, string> = {
    en: 'Hi {name}! 💪 Here is your access to the HC Performance app. Create your account with this link to see your program, your calendar and your progress, and to log the workouts you do on your own:\n{link}\n(The link is personal and works once.)',
    pt: 'Oi {name}! 💪 Aqui está seu acesso ao app HC Performance. Crie sua conta por este link para ver seu programa, seu calendário e sua evolução, e marcar os treinos que fizer sozinho(a):\n{link}\n(O link é pessoal e funciona uma vez.)',
    ar: 'مرحبًا {name}! 💪 هذا رابط دخولك إلى تطبيق HC Performance. أنشئ حسابك من خلاله لترى برنامجك وتقويمك وتقدمك، ولتسجّل التمارين التي تقوم بها بمفردك:\n{link}\n(الرابط شخصي ويعمل مرة واحدة.)'
};

/** Coach: invite an in-person client to the app. Their history moves to the new account. */
export default function AppInvite({ clientId, clientName, phone }: { clientId: string; clientName: string; phone: string }) {
    const { t } = useT();
    const [link, setLink] = useState('');
    const [lang, setLang] = useState<Lang>('en');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    async function create() {
        setBusy(true); setError(''); setCopied(false);
        const { data, error: e } = await supabase().rpc('create_app_invite', { p_client: clientId });
        setBusy(false);
        if (e) { console.error('create_app_invite', e); setError(e.message.includes('create_app_invite') ? `${t('This feature is not set up yet.')} (${e.message})` : t(e.message)); return; }
        setLink(`${window.location.origin}/login?invite=${String(data)}`);
    }

    const first = clientName.trim().split(/\s+/)[0] || '';
    const text = MESSAGES[lang].replace('{name}', first).replace('{link}', link);
    const number = waNumber(phone);

    return <div className="space-y-3 rounded-xl border border-teal-500/40 bg-teal-500/5 p-3">
        <p className="font-semibold">📲 {t('Give {name} access to the app', { name: first || t('the client') })}</p>
        <p className="text-sm text-slate-300">{t('Send a personal link. When the client creates an account with it, everything you recorded (workouts, program, calendar, InBody, notes, package) moves to their account. Then they can follow the program and log workouts done without you.')}</p>
        {!link
            ? <button className="btn" disabled={busy} onClick={() => void create()}>{busy ? t('Creating...') : `🔗 ${t('Create invite link')}`}</button>
            : <div className="space-y-2">
                <input readOnly value={link} onFocus={e => e.target.select()} className="text-sm" aria-label={t('Invite link')} />
                <div className="flex flex-wrap items-center gap-2">
                    <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                        {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                    </select>
                    <a className="btn text-sm" href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">💬 {number ? t('Send on WhatsApp') : t('Choose contact on WhatsApp')}</a>
                    <button className="btn2 text-sm" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? `✓ ${t('Copied')}` : t('Copy message')}</button>
                </div>
                <p className="text-xs text-slate-400">{t('Valid for 30 days and works once. Creating a new link cancels the old one.')}</p>
            </div>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
    </div>;
}
