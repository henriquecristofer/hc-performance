'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, PDF_LANG_STORAGE_KEY, useT, type Lang } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';

type Student = { id: string; full_name: string };

export const REPORT_MESSAGES: Record<Lang, string> = {
    en: 'Hi {name}! 📊 Your {month} report is ready: workouts, records and progress.\n{link}\nGreat work, let\'s keep going! 💪',
    pt: 'Oi {name}! 📊 Seu relatório de {month} está pronto: treinos, recordes e evolução.\n{link}\nÓtimo trabalho, vamos continuar! 💪',
    ar: 'مرحبًا {name}! 📊 تقريرك لشهر {month} جاهز: التمارين والأرقام القياسية والتقدم.\n{link}\nعمل رائع، لنستمر! 💪'
};

const LOCALE: Record<Lang, string> = { en: 'en-GB', pt: 'pt-BR', ar: 'ar' };

/** Month as YYYY-MM. */
export function previousMonth(d = new Date()) {
    const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}`;
}

/** WhatsApp text for a client's monthly report. */
export function reportMessage(lang: Lang, name: string, month: string, origin: string) {
    const [y, m] = month.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString(LOCALE[lang], { month: 'long' });
    return REPORT_MESSAGES[lang].replace('{name}', name).replace('{month}', label).replace('{link}', `${origin}/report?month=${month}&lang=${lang}`);
}

/** Coach home, first days of the month: send last month's report to each client. */
export default function MonthlyReports({ students }: { students: Student[] }) {
    const { t, locale } = useT();
    const month = previousMonth();
    const [lang, setLang] = useState<Lang>('en');
    const [phones, setPhones] = useState<Record<string, string>>({});
    const [sent, setSent] = useState<Record<string, boolean>>({});
    const [open, setOpen] = useState(false);
    const sentKey = `hc-report-sent:${month}`;
    const idKey = students.map(s => s.id).join(',');
    const showCard = new Date().getDate() <= 7;

    useEffect(() => {
        const saved = window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (saved === 'en' || saved === 'pt' || saved === 'ar') setLang(saved);
        try { setSent(JSON.parse(window.localStorage.getItem(sentKey) || '{}')); } catch { /* ignore */ }
    }, [sentKey]);

    useEffect(() => {
        if (!open || !idKey) return;
        void supabase().from('client_info').select('client_id,phone').in('client_id', idKey.split(','))
            .then(({ data }) => setPhones(Object.fromEntries(((data || []) as { client_id: string; phone: string | null }[]).map(r => [r.client_id, r.phone || '']))));
    }, [open, idKey]);

    if (!showCard || !students.length) return null;
    const [y, m] = month.split('-').map(Number);
    const monthLabel = new Date(y, m - 1, 1).toLocaleDateString(locale, { month: 'long' });
    const sentCount = students.filter(s => sent[s.id]).length;

    function markSent(id: string) {
        const next = { ...sent, [id]: true };
        setSent(next);
        try { window.localStorage.setItem(sentKey, JSON.stringify(next)); } catch { /* ignore */ }
    }

    if (!open) return <button type="button" onClick={() => setOpen(true)} className="card flex w-full items-center justify-between gap-3 text-start hover:border-teal-400">
        <span>
            <span className="block font-semibold">📊 {t('{month} reports for your clients', { month: monthLabel })}</span>
            <span className="block text-sm text-slate-400">{t('{count} of {total} sent', { count: sentCount, total: students.length })}</span>
        </span>
        <span className="text-teal-300 rtl:rotate-180">›</span>
    </button>;

    return <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">📊 {t('{month} reports for your clients', { month: monthLabel })}</h2>
            <div className="flex items-center gap-2">
                <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                    {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
                <button type="button" className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
            </div>
        </div>
        <p className="muted text-sm">{t('Open the report to check it and write your message, then send the link. The client opens it in the app.')}</p>
        {students.map(s => {
            const first = s.full_name.trim().split(/\s+/)[0] || '';
            const number = waNumber(phones[s.id] || '');
            const link = `https://wa.me/${number}?text=${encodeURIComponent(reportMessage(lang, first, month, window.location.origin))}`;
            return <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
                <p className="min-w-0 truncate font-semibold">{sent[s.id] ? '✅ ' : ''}{s.full_name || t('Unnamed client')}</p>
                <div className="flex gap-2">
                    <a className="btn2 text-sm" href={`/report?client=${s.id}&month=${month}&lang=${lang}`} target="_blank" rel="noopener">📄 {t('Open')}</a>
                    {number
                        ? <a className={sent[s.id] ? 'btn2 text-sm' : 'btn text-sm'} href={link} target="_blank" rel="noopener noreferrer" onClick={() => markSent(s.id)}>💬 WhatsApp</a>
                        : <span className="self-center text-xs text-amber-300">{t('No phone')}</span>}
                </div>
            </div>;
        })}
    </section>;
}
