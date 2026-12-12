'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, PDF_LANG_STORAGE_KEY, useT, type Lang } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';

type Student = { id: string; full_name: string };
type Row = { id: string; name: string; phone: string; last: string | null; days: number | null };

const DAY = 86400000;
const INTERVAL_KEY = 'hc-reassess-days';
const SNOOZE_KEY = 'hc-reassess-snooze';
const INTERVALS = [30, 60, 90, 120, 180];

const MESSAGES: Record<Lang, string> = {
    en: 'Hi {name}! 💪 It is time for your reassessment (InBody / measurements and photos) so we can see your progress and adjust your plan. Which day works best for you?\n{coach}',
    pt: 'Oi {name}! 💪 Chegou a hora da sua reavaliação (InBody / medidas e fotos) para vermos sua evolução e ajustarmos seu plano. Qual dia fica melhor para você?\n{coach}',
    ar: 'مرحبًا {name}! 💪 حان وقت إعادة التقييم (InBody / القياسات والصور) لنرى تقدمك ونعدّل خطتك. ما اليوم المناسب لك؟\n{coach}'
};

/** Coach home: clients whose last assessment (InBody or skinfolds) is older than the chosen interval. */
export default function Reassessments({ students, coachName, onOpen }: { students: Student[]; coachName: string; onOpen: (id: string) => void }) {
    const { t, locale } = useT();
    const [interval, setIntervalDays] = useState(90);
    const [snooze, setSnooze] = useState<Record<string, number>>({});
    const [rows, setRows] = useState<Row[]>([]);
    const [lang, setLang] = useState<Lang>('en');
    const [showNever, setShowNever] = useState(false);
    const idKey = students.map(s => s.id).join(',');

    useEffect(() => {
        const saved = Number(window.localStorage.getItem(INTERVAL_KEY));
        if (INTERVALS.includes(saved)) setIntervalDays(saved);
        const l = window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (l === 'en' || l === 'pt' || l === 'ar') setLang(l);
        try { setSnooze(JSON.parse(window.localStorage.getItem(SNOOZE_KEY) || '{}')); } catch { /* ignore */ }
    }, []);

    useEffect(() => {
        if (!idKey) { setRows([]); return; }
        let active = true;
        void (async () => {
            const ids = idKey.split(',');
            const db = supabase();
            const [body, skin, info] = await Promise.all([
                db.from('body_assessments').select('client_id,measured_on').in('client_id', ids),
                db.from('skinfold_assessments').select('client_id,measured_on').in('client_id', ids),
                db.from('client_info').select('client_id,phone').in('client_id', ids)
            ]);
            if (!active) return;
            const last: Record<string, string> = {};
            for (const r of [...(body.data || []), ...(skin.data || [])] as { client_id: string; measured_on: string }[])
                if (!last[r.client_id] || r.measured_on > last[r.client_id]) last[r.client_id] = r.measured_on;
            const phones: Record<string, string> = {};
            for (const r of (info.data || []) as { client_id: string; phone: string | null }[]) phones[r.client_id] = r.phone || '';
            const today = new Date(); today.setHours(0, 0, 0, 0);
            setRows(students.map(s => {
                const l = last[s.id] || null;
                return { id: s.id, name: s.full_name, phone: phones[s.id] || '', last: l, days: l ? Math.floor((today.getTime() - new Date(`${l}T00:00:00`).getTime()) / DAY) : null };
            }));
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idKey]);

    const now = Date.now();
    const due = rows.filter(r => r.days !== null && r.days >= interval && !(snooze[r.id] > now)).sort((a, b) => b.days! - a.days!);
    const never = rows.filter(r => r.days === null && !(snooze[r.id] > now));
    if (!due.length && !never.length) return null;

    function changeInterval(d: number) {
        setIntervalDays(d);
        window.localStorage.setItem(INTERVAL_KEY, String(d));
    }

    function hide(id: string) {
        const next = { ...snooze, [id]: now + 14 * DAY };
        setSnooze(next);
        try { window.localStorage.setItem(SNOOZE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    }

    function row(r: Row) {
        const first = r.name.trim().split(/\s+/)[0] || '';
        const text = MESSAGES[lang].replace('{name}', first).replace('{coach}', coachName || 'HC Performance');
        const number = waNumber(r.phone);
        return <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
            <div className="min-w-0">
                <p className="font-semibold">{r.name}</p>
                <p className="text-sm text-slate-400">{r.last
                    ? t('Last assessment {date} · {count} days ago', { date: new Date(`${r.last}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }), count: r.days! })
                    : t('No assessment yet')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                <a className="btn text-sm" href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">💬 {t('Schedule')}</a>
                <button className="btn2 text-sm" onClick={() => onOpen(r.id)}>{t('Open')}</button>
                <button className="btn2 text-sm" onClick={() => hide(r.id)} title={t('Hide for 2 weeks')}>{t('Later')}</button>
            </div>
        </div>;
    }

    return <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">📏 {t('Reassessments due')}</h2>
            <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 text-sm text-slate-400">{t('Every')}
                    <select className="!w-auto text-sm" value={interval} onChange={e => changeInterval(Number(e.target.value))}>
                        {INTERVALS.map(d => <option key={d} value={d}>{t('{count} days', { count: d })}</option>)}
                    </select>
                </label>
                <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                    {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
            </div>
        </div>
        {due.length > 0
            ? due.map(row)
            : <p className="text-sm text-slate-400">{t('Everyone is up to date.')}</p>}
        {never.length > 0 && <div className="space-y-2">
            <button type="button" className="text-sm text-teal-300 underline" onClick={() => setShowNever(v => !v)}>
                {t('{count} client(s) without any assessment', { count: never.length })} {showNever ? '▲' : '▼'}
            </button>
            {showNever && never.map(row)}
        </div>}
        <p className="text-xs text-slate-500">{t('Counts InBody and skinfold assessments. "Later" hides the client for 2 weeks.')}</p>
    </section>;
}
