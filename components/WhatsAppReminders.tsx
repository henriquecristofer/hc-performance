'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';

type Student = { id: string; full_name: string };
type Row = { clientId: string; time: string; title: string; phone: string; sent: boolean };

export const DEFAULT_REMINDERS: Record<'en' | 'pt' | 'ar', string> = {
    en: 'Hi {name}! 👋\nReminder: you have training tomorrow - {workout}.\n🕒 {time}\nSee you there! 💪\n{coach}',
    pt: 'Oi {name}! 👋\nLembrete: amanhã tem treino - {workout}.\n🕒 {time}\nTe vejo lá! 💪\n{coach}',
    ar: 'مرحبا {name}! 👋\nتذكير: لديك تمرين غدا - {workout}.\n🕒 {time}\nنراك هناك! 💪\n{coach}'
};

function one<T>(value: T | T[] | null | undefined): T | null {
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

/** Phone number for wa.me: digits only, with the country code. 8-digit numbers are taken as Qatar (+974). */
export function waNumber(phone: string) {
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length === 8) digits = '974' + digits;
    return digits.length >= 8 ? digits : '';
}

export function fillReminder(template: string, v: { name: string; workout: string; time: string; coach: string }) {
    return template
        .split('\n')
        .filter(line => !(line.includes('{time}') && !v.time))
        .join('\n')
        .replace(/\{name\}/g, v.name.split(/\s+/)[0] || v.name)
        .replace(/\{workout\}/g, v.workout)
        .replace(/\{time\}/g, v.time)
        .replace(/\{coach\}/g, v.coach)
        .trim();
}

/** Coach home: tomorrow's clients with a one-tap WhatsApp reminder, shown from the coach's reminder time. */
export default function WhatsAppReminders({ students, coachId, coachName, onOpen }: {
    students: Student[];
    coachId: string;
    coachName: string;
    onOpen: (clientId: string) => void;
}) {
    const { t } = useT();
    const [rows, setRows] = useState<Row[] | null>(null);
    const [time, setTime] = useState('20:00');
    const [template, setTemplate] = useState('');
    const [open, setOpen] = useState(false);
    const [settings, setSettings] = useState(false);
    const [draft, setDraft] = useState({ time: '20:00', message: '' });
    const [message, setMessage] = useState('');
    const [now, setNow] = useState(() => new Date());
    const ids = students.map(s => s.id);
    const idKey = ids.join(',');
    const nameOf = (id: string) => students.find(s => s.id === id)?.full_name || '';

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = dateKey(tomorrow);

    // Re-check the clock every minute so the card opens at the reminder time.
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
        let active = true;
        async function load() {
            const db = supabase();
            const brand = await db.from('coach_brand').select('reminder_time,reminder_message').eq('trainer_id', coachId).maybeSingle();
            if (!active) return;
            if (!brand.error && brand.data) {
                setTime(String(brand.data.reminder_time || '20:00').slice(0, 5));
                setTemplate(brand.data.reminder_message || '');
            }
            if (!ids.length) { setRows([]); return; }
            const [sched, info, sent] = await Promise.all([
                db.from('scheduled_workouts').select('client_id,start_time,title,workout_days(title)')
                    .in('client_id', ids).eq('scheduled_date', tomorrowKey),
                db.from('client_info').select('client_id,phone').eq('trainer_id', coachId).in('client_id', ids),
                db.from('whatsapp_reminders').select('client_id').eq('trainer_id', coachId).eq('workout_date', tomorrowKey)
            ]);
            if (!active) return;
            if (sched.error) { setMessage(sched.error.message); setRows([]); return; }
            const phones = new Map(((info.data || []) as { client_id: string; phone: string | null }[]).map(r => [r.client_id, r.phone || '']));
            const done = new Set(((sent.data || []) as { client_id: string }[]).map(r => r.client_id));

            // One line per client: earliest time, all workout names.
            const byClient = new Map<string, Row>();
            for (const r of (sched.data || []) as unknown as { client_id: string; start_time: string | null; title: string | null; workout_days: { title: string } | { title: string }[] | null }[]) {
                const title = one(r.workout_days)?.title || r.title || 'Training';
                const tm = r.start_time ? r.start_time.slice(0, 5) : '';
                const prev = byClient.get(r.client_id);
                if (prev) {
                    if (!prev.title.includes(title)) prev.title += ' + ' + title;
                    if (tm && (!prev.time || tm < prev.time)) prev.time = tm;
                } else {
                    byClient.set(r.client_id, { clientId: r.client_id, time: tm, title, phone: phones.get(r.client_id) || '', sent: done.has(r.client_id) });
                }
            }
            setRows(Array.from(byClient.values()).sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || nameOf(a.clientId).localeCompare(nameOf(b.clientId))));
        }
        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idKey, coachId, tomorrowKey]);

    const activeTemplate = template || DEFAULT_REMINDERS.en;
    const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const due = nowHm >= time;
    const pending = (rows || []).filter(r => !r.sent).length;

    async function send(r: Row) {
        const number = waNumber(r.phone);
        if (!number) return;
        const text = fillReminder(activeTemplate, { name: nameOf(r.clientId), workout: r.title, time: r.time, coach: coachName });
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        setRows(list => (list || []).map(x => x.clientId === r.clientId ? { ...x, sent: true } : x));
        await supabase().from('whatsapp_reminders').upsert({ trainer_id: coachId, client_id: r.clientId, workout_date: tomorrowKey, sent_at: new Date().toISOString() });
    }

    async function unmark(r: Row) {
        setRows(list => (list || []).map(x => x.clientId === r.clientId ? { ...x, sent: false } : x));
        await supabase().from('whatsapp_reminders').delete().eq('trainer_id', coachId).eq('client_id', r.clientId).eq('workout_date', tomorrowKey);
    }

    async function saveSettings() {
        setMessage('');
        const msg = draft.message.trim();
        const { error } = await supabase().from('coach_brand').upsert({
            trainer_id: coachId,
            reminder_time: draft.time || '20:00',
            reminder_message: msg && msg !== DEFAULT_REMINDERS.en ? msg : null
        });
        if (error) { setMessage(error.message); return; }
        setTime(draft.time || '20:00');
        setTemplate(msg && msg !== DEFAULT_REMINDERS.en ? msg : '');
        setSettings(false);
        setMessage(t('Reminder settings saved.'));
    }

    if (!students.length || rows === null) return null;
    const expanded = open || due || settings;

    return (
        <section className={`card space-y-3 ${due && pending > 0 ? 'border border-teal-400/60' : ''}`}>
            <div className="flex items-center justify-between gap-2">
                <button type="button" className="text-start" onClick={() => setOpen(!open)}>
                    <p className="text-xs font-semibold tracking-widest text-teal-400">💬 {t('WHATSAPP REMINDERS - TOMORROW')}</p>
                    <p className="text-sm text-slate-400">
                        {rows.length === 0
                            ? t('Nobody scheduled for tomorrow.')
                            : due
                                ? (pending > 0 ? t('{count} reminders to send', { count: pending }) : t('All reminders sent ✓'))
                                : t('{count} clients tomorrow · list opens at {time}', { count: rows.length, time })}
                    </p>
                </button>
                <button type="button" className="text-sm text-teal-400 underline shrink-0"
                    onClick={() => { setDraft({ time, message: activeTemplate }); setSettings(!settings); }}>
                    ⚙ {t('Adjust')}
                </button>
            </div>
            {message && <p className="text-sm text-amber-300">{message}</p>}

            {settings && (
                <div className="space-y-3 rounded-xl bg-slate-800 p-3">
                    <div>
                        <label className="text-sm text-slate-300">{t('Show the reminder list from')}</label>
                        <input type="time" value={draft.time} onChange={e => setDraft({ ...draft, time: e.target.value })} />
                    </div>
                    <div>
                        <label className="text-sm text-slate-300">{t('Message')}</label>
                        <textarea rows={6} maxLength={1000} value={draft.message} onChange={e => setDraft({ ...draft, message: e.target.value })} />
                        <p className="text-xs text-slate-400 mt-1">{t('Use {name}, {workout}, {time} and {coach}. A line with {time} is left out when there is no time.')}</p>
                        <div className="flex flex-wrap gap-2 mt-2 text-xs">
                            <span className="text-slate-400">{t('Start from:')}</span>
                            <button type="button" className="underline text-teal-400" onClick={() => setDraft({ ...draft, message: DEFAULT_REMINDERS.en })}>English</button>
                            <button type="button" className="underline text-teal-400" onClick={() => setDraft({ ...draft, message: DEFAULT_REMINDERS.pt })}>Português</button>
                            <button type="button" className="underline text-teal-400" onClick={() => setDraft({ ...draft, message: DEFAULT_REMINDERS.ar })}>العربية</button>
                        </div>
                    </div>
                    <div className="rounded-lg bg-slate-900 p-3 text-sm whitespace-pre-wrap">
                        <p className="text-xs text-slate-400 mb-1">{t('Preview')}</p>
                        {fillReminder(draft.message || DEFAULT_REMINDERS.en, { name: 'Ahmed', workout: 'Upper A', time: '07:00', coach: coachName })}
                    </div>
                    <div className="flex gap-2">
                        <button className="btn" onClick={saveSettings}>{t('Save')}</button>
                        <button className="btn2" onClick={() => setSettings(false)}>{t('Cancel')}</button>
                    </div>
                </div>
            )}

            {expanded && rows.map(r => (
                <div key={r.clientId} className={`flex items-center gap-3 rounded-xl bg-slate-800 p-3 ${r.sent ? 'opacity-60' : ''}`}>
                    <button type="button" onClick={() => onOpen(r.clientId)} className="min-w-0 flex-1 text-start">
                        <span className="block truncate font-semibold">{nameOf(r.clientId)}</span>
                        <span className="block truncate text-sm text-slate-400">{r.time && <span className="text-teal-300">🕒 {r.time} · </span>}{r.title}</span>
                    </button>
                    {!waNumber(r.phone)
                        ? <button className="btn2 shrink-0 text-sm" onClick={() => onOpen(r.clientId)}>{t('Add phone')}</button>
                        : r.sent
                            ? <button className="shrink-0 text-sm font-semibold text-green-300" title={t('Tap to send again')} onClick={() => { void unmark(r); }}>✓ {t('Sent')}</button>
                            : <button className="btn shrink-0" onClick={() => { void send(r); }}>💬 {t('Send')}</button>}
                </div>
            ))}
        </section>
    );
}
