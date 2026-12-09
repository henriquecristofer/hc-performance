'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, PDF_LANG_STORAGE_KEY, useT, type Lang } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';
import { waNumber } from './WhatsAppReminders';

type Student = { id: string; full_name: string };
type Row = {
    clientId: string; name: string; phone: string;
    done: number; planned: number; checkin: boolean;
    improvements: { exercise: string; from: number; to: number }[];
};

const TEXT: Record<Lang, {
    hello: string; done: string; donePlanned: string; up: string; checkinOk: string; checkinMissing: string;
    great: string; good: string; restart: string;
}> = {
    en: {
        hello: 'Hi {name}! 💪 Your week:', done: '✅ {done} workouts done', donePlanned: '✅ {done} of {planned} workouts done',
        up: '📈 Stronger:', checkinOk: '📝 Weekly check-in done ✅', checkinMissing: '📝 Weekly check-in still missing - fill it in the app, please!',
        great: 'Great week, keep it up! 🔥', good: 'Good work! Let us aim for every session next week. 🚀', restart: 'Let us get back on track this week - I am here to help! 🙌'
    },
    pt: {
        hello: 'Olá, {name}! 💪 Sua semana:', done: '✅ {done} treinos feitos', donePlanned: '✅ {done} de {planned} treinos feitos',
        up: '📈 Mais forte:', checkinOk: '📝 Check-in semanal feito ✅', checkinMissing: '📝 Falta o check-in semanal - preencha no app, por favor!',
        great: 'Semana excelente, continue assim! 🔥', good: 'Bom trabalho! Vamos buscar todos os treinos na próxima semana. 🚀', restart: 'Vamos retomar o ritmo esta semana - conte comigo! 🙌'
    },
    ar: {
        hello: 'مرحبا {name}! 💪 أسبوعك:', done: '✅ {done} تمارين مكتملة', donePlanned: '✅ {done} من {planned} تمارين مكتملة',
        up: '📈 أقوى في:', checkinOk: '📝 تم التقييم الأسبوعي ✅', checkinMissing: '📝 التقييم الأسبوعي لم يُكمل بعد - املأه في التطبيق من فضلك!',
        great: 'أسبوع رائع، استمر! 🔥', good: 'عمل جيد! لنهدف إلى كل الحصص الأسبوع القادم. 🚀', restart: 'لنعد إلى المسار هذا الأسبوع - أنا هنا لمساعدتك! 🙌'
    }
};

function mondayOf(d: Date) {
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
}

/** Coach home: a ready weekly summary per client (workouts, stronger lifts, check-in) to send on WhatsApp. */
export default function WeeklySummary({ students, coachName }: { students: Student[]; coachName: string }) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState<Row[] | null>(null);
    const [lang, setLang] = useState<Lang>('en');
    const [sent, setSent] = useState<Record<string, boolean>>({});
    const [error, setError] = useState('');
    const weekKey = dateKey(mondayOf(new Date()));
    const sentKey = `hc-weekly-summary:${weekKey}`;
    const idKey = students.map(s => s.id).join(',');

    useEffect(() => {
        const saved = window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (saved === 'en' || saved === 'pt' || saved === 'ar') setLang(saved);
        try { setSent(JSON.parse(window.localStorage.getItem(sentKey) || '{}')); } catch { /* ignore */ }
    }, [sentKey]);

    useEffect(() => {
        if (!open || !students.length) return;
        let active = true;
        void (async () => {
            setError('');
            const db = supabase();
            const ids = students.map(s => s.id);
            const now = new Date();
            const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7);
            const eightWeeks = new Date(now); eightWeeks.setDate(now.getDate() - 63);
            const [sessions, planned, checkins, info] = await Promise.all([
                db.from('workout_sessions').select('client_id,completed_at,set_logs(exercise_id,weight_kg)')
                    .in('client_id', ids).not('completed_at', 'is', null).gte('completed_at', eightWeeks.toISOString())
                    .order('completed_at', { ascending: false }).limit(2000),
                db.from('scheduled_workouts').select('client_id').in('client_id', ids)
                    .gte('scheduled_date', dateKey(weekAgo)).lte('scheduled_date', dateKey(now)),
                db.from('weekly_checkins').select('client_id').in('client_id', ids).eq('week_start', weekKey),
                db.from('client_info').select('client_id,phone').in('client_id', ids)
            ]);
            if (!active) return;
            if (sessions.error) { setError(sessions.error.message); setRows([]); return; }
            type S = { client_id: string; completed_at: string; set_logs: { exercise_id: string; weight_kg: number }[] };
            const list = (sessions.data || []) as S[];
            const exIds = Array.from(new Set(list.flatMap(s => (s.set_logs || []).map(l => l.exercise_id))));
            const names: Record<string, string> = {};
            if (exIds.length) {
                const { data } = await db.from('exercises').select('id,name').in('id', exIds);
                for (const e of (data || []) as { id: string; name: string }[]) names[e.id] = e.name;
            }
            if (!active) return;
            const plannedBy: Record<string, number> = {};
            for (const p of (planned.data || []) as { client_id: string }[]) plannedBy[p.client_id] = (plannedBy[p.client_id] || 0) + 1;
            const checked = new Set(((checkins.data || []) as { client_id: string }[]).map(c => c.client_id));
            const phones = new Map(((info.data || []) as { client_id: string; phone: string | null }[]).map(x => [x.client_id, x.phone || '']));

            setRows(students.map(s => {
                const mine = list.filter(x => x.client_id === s.id);
                const thisWeek = mine.filter(x => Date.parse(x.completed_at) >= weekAgo.getTime());
                const before = mine.filter(x => Date.parse(x.completed_at) < weekAgo.getTime());
                const best = (sessionsList: S[]) => {
                    const m: Record<string, number> = {};
                    for (const x of sessionsList) for (const l of x.set_logs || []) m[l.exercise_id] = Math.max(m[l.exercise_id] || 0, Number(l.weight_kg));
                    return m;
                };
                const now7 = best(thisWeek), prev = best(before);
                const improvements = Object.entries(now7)
                    .filter(([id, kg]) => kg > 0 && prev[id] > 0 && kg > prev[id])
                    .map(([id, kg]) => ({ exercise: names[id] || '', from: prev[id], to: kg }))
                    .filter(x => x.exercise)
                    .sort((a, b) => (b.to - b.from) / b.from - (a.to - a.from) / a.from)
                    .slice(0, 3);
                return {
                    clientId: s.id, name: s.full_name || '', phone: phones.get(s.id) || '',
                    done: thisWeek.length, planned: plannedBy[s.id] || 0, checkin: checked.has(s.id), improvements
                };
            }).sort((a, b) => b.done - a.done || a.name.localeCompare(b.name)));
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, idKey, weekKey]);

    function messageFor(r: Row) {
        const x = TEXT[lang];
        const first = r.name.trim().split(/\s+/)[0] || r.name;
        const lines = [x.hello.replace('{name}', first)];
        lines.push(r.planned > 0 ? x.donePlanned.replace('{done}', String(r.done)).replace('{planned}', String(Math.max(r.planned, r.done))) : x.done.replace('{done}', String(r.done)));
        if (r.improvements.length) lines.push(`${x.up} ${r.improvements.map(i => `${i.exercise} ${i.from} → ${i.to} kg`).join(', ')}`);
        lines.push(r.checkin ? x.checkinOk : x.checkinMissing);
        lines.push('');
        lines.push(r.done === 0 ? x.restart : r.planned > 0 && r.done < r.planned ? x.good : x.great);
        if (coachName) lines.push(coachName);
        return lines.join('\n');
    }

    function send(r: Row) {
        const number = waNumber(r.phone);
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(messageFor(r))}`, '_blank', 'noopener');
        const next = { ...sent, [r.clientId]: true };
        setSent(next);
        try { window.localStorage.setItem(sentKey, JSON.stringify(next)); } catch { /* ignore */ }
    }

    if (!students.length) return null;
    if (!open) return <button type="button" onClick={() => setOpen(true)} className="card flex w-full items-center gap-3 text-start hover:border-teal-500/50">
        <span className="text-2xl" aria-hidden="true">📊</span>
        <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t('Weekly summary on WhatsApp')}</span>
            <span className="block text-xs text-slate-400">{t('A ready message per client: workouts done, stronger lifts and check-in.')}</span>
        </span>
        <span className="text-slate-500">›</span>
    </button>;

    return <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">📊 {t('Weekly summary on WhatsApp')}</h2>
            <div className="flex items-center gap-2">
                <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                    {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
                <button type="button" className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
            </div>
        </div>
        <p className="text-xs text-slate-400">{t('Last 7 days. Best sent on Saturday or Sunday. Tap a client to open WhatsApp with the message ready.')}</p>
        {error && <p className="text-sm text-amber-200">{error}</p>}
        {rows === null && <p className="muted text-sm">{t('Loading...')}</p>}
        {rows?.map(r => <details key={r.clientId} className="rounded-xl bg-slate-800 p-3">
            <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 font-semibold">{sent[r.clientId] ? '✅ ' : ''}{r.name}</span>
                <span className="text-xs text-slate-400">{t('{done} workouts', { done: r.done })}{r.improvements.length ? ` · 📈 ${r.improvements.length}` : ''}{r.checkin ? ' · 📝 ✓' : ''}</span>
            </summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-900 p-3 font-sans text-sm text-slate-200" dir="auto">{messageFor(r)}</pre>
            <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" className="btn text-sm" onClick={() => send(r)}>💬 {waNumber(r.phone) ? t('Open WhatsApp chat') : t('Open WhatsApp and choose the contact')}</button>
                {sent[r.clientId] && <span className="text-xs text-emerald-300">{t('Sent this week')}</span>}
            </div>
        </details>)}
    </section>;
}
