'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, PDF_LANG_STORAGE_KEY, useT, type Lang } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';

type Student = { id: string; full_name: string };
type Row = { id: string; name: string; phone: string; inDays: number; age: number; date: Date };

const MESSAGES: Record<Lang, string> = {
    en: 'Happy birthday, {name}! 🎂🎉\nWishing you an amazing year full of health, strength and great achievements. Proud to be part of your journey! 💪\n{coach}',
    pt: 'Feliz aniversário, {name}! 🎂🎉\nDesejo um ano incrível, cheio de saúde, força e grandes conquistas. É um orgulho fazer parte da sua jornada! 💪\n{coach}',
    ar: 'عيد ميلاد سعيد يا {name}! 🎂🎉\nأتمنى لك عامًا رائعًا مليئًا بالصحة والقوة والإنجازات. فخور بأن أكون جزءًا من رحلتك! 💪\n{coach}'
};

const DAY = 86400000;

/** Next birthday from a YYYY-MM-DD birth date: days until it and the age on that day. */
function nextBirthday(birth: string, today: Date) {
    const [y, m, d] = birth.split('-').map(Number);
    let next = new Date(today.getFullYear(), m - 1, d);
    if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, m - 1, d);
    return { inDays: Math.round((next.getTime() - today.getTime()) / DAY), age: next.getFullYear() - y, date: next };
}

/** Coach home: birthdays today and in the next 7 days, with a ready WhatsApp message. */
export default function Birthdays({ students, coachName }: { students: Student[]; coachName: string }) {
    const { t, locale } = useT();
    const [rows, setRows] = useState<Row[]>([]);
    const [lang, setLang] = useState<Lang>('en');
    const [sent, setSent] = useState<Record<string, boolean>>({});
    const year = new Date().getFullYear();
    const sentKey = `hc-birthday-sent:${year}`;
    const idKey = students.map(s => s.id).join(',');

    useEffect(() => {
        const saved = window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (saved === 'en' || saved === 'pt' || saved === 'ar') setLang(saved);
        try { setSent(JSON.parse(window.localStorage.getItem(sentKey) || '{}')); } catch { /* ignore */ }
    }, [sentKey]);

    useEffect(() => {
        if (!idKey) { setRows([]); return; }
        let active = true;
        void (async () => {
            const { data, error } = await supabase().from('client_info').select('client_id,birth_date,phone').in('client_id', idKey.split(',')).not('birth_date', 'is', null);
            if (!active || error) return;
            const today = new Date(); today.setHours(0, 0, 0, 0);
            const list = ((data || []) as { client_id: string; birth_date: string; phone: string | null }[])
                .map(r => ({ id: r.client_id, name: students.find(s => s.id === r.client_id)?.full_name || '', phone: r.phone || '', ...nextBirthday(r.birth_date, today) }))
                .filter(r => r.inDays <= 7)
                .sort((a, b) => a.inDays - b.inDays);
            setRows(list);
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idKey]);

    if (!rows.length) return null;

    function markSent(id: string) {
        const next = { ...sent, [id]: true };
        setSent(next);
        try { window.localStorage.setItem(sentKey, JSON.stringify(next)); } catch { /* ignore */ }
    }

    return <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🎂 {t('Birthdays')}</h2>
            <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
        </div>
        {rows.map(r => {
            const first = r.name.trim().split(/\s+/)[0] || '';
            const text = MESSAGES[lang].replace('{name}', first).replace('{coach}', coachName || 'HC Performance').trim();
            const number = waNumber(r.phone);
            const link = `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
            return <div key={r.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 ${r.inDays === 0 ? 'border border-teal-400 bg-teal-400/10' : 'bg-slate-800'}`}>
                <div className="min-w-0">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-sm text-slate-400">
                        {r.inDays === 0 ? `🎉 ${t('Today! Turns {age}', { age: r.age })}`
                            : r.inDays === 1 ? t('Tomorrow · turns {age}', { age: r.age })
                            : t('{date} · in {count} days · turns {age}', { date: r.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }), count: r.inDays, age: r.age })}
                    </p>
                </div>
                {r.inDays === 0 && (number
                    ? <a className={sent[r.id] ? 'btn2 text-sm' : 'btn text-sm'} href={link} target="_blank" rel="noopener noreferrer" onClick={() => markSent(r.id)}>{sent[r.id] ? `✅ ${t('Sent')}` : `💬 ${t('Send congratulations')}`}</a>
                    : <span className="text-xs text-amber-300">{t('Add a phone number in the client info')}</span>)}
            </div>;
        })}
    </section>;
}
