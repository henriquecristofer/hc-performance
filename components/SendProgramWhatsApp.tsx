'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, PDF_LANG_STORAGE_KEY, useT, type Lang } from '@/lib/i18n';
import { THEMES, motivationText, themeFor, type Theme } from '@/lib/motivation';
import { waNumber } from './WhatsAppReminders';

const LINK_LINE: Record<Lang, string> = {
    en: '📄 Your workout (PDF): {url}',
    pt: '📄 Seu treino (PDF): {url}',
    ar: '📄 تمرينك (PDF): {url}',
};

/** Coach: send the program to the client on WhatsApp - motivational message + link to the workout PDF. */
export default function SendProgramWhatsApp({ programId, programName, clientId }: { programId: string; programName: string; clientId: string }) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const [phone, setPhone] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lang, setLang] = useState<Lang>('en');
    const [theme, setTheme] = useState<Theme>(themeFor(null, programName));
    const [index, setIndex] = useState(0);
    const [text, setText] = useState('');
    const [edited, setEdited] = useState(false);

    useEffect(() => {
        const saved = window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (saved === 'en' || saved === 'pt' || saved === 'ar') setLang(saved);
    }, []);
    useEffect(() => { setTheme(themeFor(null, programName)); setEdited(false); setIndex(0); }, [programName]);
    useEffect(() => {
        if (!open) return;
        let active = true;
        void (async () => {
            const db = supabase();
            const [info, person] = await Promise.all([
                db.from('client_info').select('phone').eq('client_id', clientId).maybeSingle(),
                db.from('profiles').select('full_name').eq('id', clientId).maybeSingle()
            ]);
            if (!active) return;
            setPhone((info.data as { phone: string | null } | null)?.phone || '');
            setFirstName((person.data?.full_name || '').trim().split(/\s+/)[0] || '');
        })();
        return () => { active = false; };
    }, [open, clientId]);

    const url = typeof window === 'undefined' ? '' : `${window.location.origin}/print?program=${programId}&lang=${lang}`;
    useEffect(() => {
        if (edited || !open) return;
        setText(`${motivationText(theme, index, lang, firstName || null)}\n\n${LINK_LINE[lang].replace('{url}', url)}`);
    }, [theme, index, lang, firstName, url, edited, open]);

    const number = waNumber(phone);
    function send() {
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(text.trim())}`, '_blank', 'noopener');
    }

    if (!open) return <button type="button" className="btn2 text-sm" onClick={() => setOpen(true)}>📲 {t('Send on WhatsApp')}</button>;

    return <div className="w-full space-y-3 rounded-xl border border-teal-500/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">📲 {t('Send on WhatsApp')}</h3>
            <button type="button" className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
        </div>
        <div className="flex flex-wrap gap-2">
            <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => { setLang(e.target.value as Lang); setEdited(false); }}>
                {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            <select className="!w-auto text-sm" value={theme} aria-label={t('Theme')} onChange={e => { setTheme(e.target.value as Theme); setIndex(0); setEdited(false); }}>
                {THEMES.map(th => <option key={th} value={th}>{t(th)}</option>)}
            </select>
            <button type="button" className="btn2 text-sm" onClick={() => { setIndex(i => i + 1); setEdited(false); }}>🔄 {t('Another message')}</button>
        </div>
        <textarea rows={6} maxLength={1500} value={text} onChange={e => { setText(e.target.value); setEdited(true); }} />
        <button type="button" className="btn" disabled={!text.trim()} onClick={send}>💬 {number ? t('Open WhatsApp chat') : t('Open WhatsApp and choose the contact')}</button>
        {!number && <p className="text-xs text-amber-300">{t('This client has no phone number. Add it in the client details to open the chat directly.')}</p>}
        <p className="text-xs text-slate-400">{t('The link opens the workout PDF after the client signs in. To send the PDF file itself, use "Export PDF", save it and attach it in the chat.')}</p>
    </div>;
}
