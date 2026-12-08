'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';
import { PACKAGE_SELECT, packageLeft, daysUntil, type PackageRow } from './SessionPackages';

type Student = { id: string; full_name: string };
type Planned = { clientId: string; programId: string | null; dayId: string | null; time: string; title: string; done: boolean; energy: number | null };
type Section = 'Session' | 'Check-ins' | 'Package';
type Alert = { clientId: string; text: string; days: number; icon: string; section?: Section };

const DAY = 86400000;
const INACTIVE_DAYS = 7;
const INBODY_DAYS = 60;

function initials(name: string) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function one<T>(value: T | T[] | null | undefined): T | null {
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

/** Coach home: who trains today (with a start button) and a few things that need attention. */
export default function CoachToday({ students, onStart, onOpen, onAllClients }: {
    students: Student[];
    onStart: (clientId: string, programId: string, dayId: string) => void;
    onOpen: (clientId: string, section?: Section) => void;
    onAllClients: () => void;
}) {
    const { t } = useT();
    const [planned, setPlanned] = useState<Planned[] | null>(null);
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [message, setMessage] = useState('');
    const ids = students.map(s => s.id);
    const idKey = ids.join(',');
    const nameOf = (id: string) => students.find(s => s.id === id)?.full_name || t('Unnamed client');

    useEffect(() => {
        let active = true;
        async function load() {
            if (!ids.length) { setPlanned([]); setAlerts([]); return; }
            const db = supabase();
            const now = new Date();
            const start = new Date(); start.setHours(0, 0, 0, 0);
            const [sched, sess, body, packs, checks] = await Promise.all([
                db.from('scheduled_workouts').select('client_id,program_id,workout_day_id,start_time,title,workout_days(title)')
                    .in('client_id', ids).eq('scheduled_date', dateKey(now)),
                db.from('workout_sessions').select('client_id,completed_at,energy_before')
                    .in('client_id', ids).not('completed_at', 'is', null)
                    .gte('completed_at', new Date(now.getTime() - 90 * DAY).toISOString())
                    .order('completed_at', { ascending: false }).limit(2000),
                db.from('body_assessments').select('client_id,measured_on').in('client_id', ids)
                    .order('measured_on', { ascending: false }).limit(1000),
                db.from('session_packages').select(PACKAGE_SELECT).in('client_id', ids).eq('status', 'active'),
                db.from('weekly_checkins').select('client_id,created_at').in('client_id', ids)
                    .gte('created_at', new Date(now.getTime() - 3 * DAY).toISOString()).order('created_at', { ascending: false })
            ]);
            if (!active) return;
            const err = sched.error || sess.error;
            if (err) { setMessage(err.message); setPlanned([]); return; }

            const lastSession = new Map<string, Date>();
            const energyToday = new Map<string, number>();
            for (const s of (sess.data || []) as { client_id: string; completed_at: string; energy_before: number | null }[]) {
                if (!lastSession.has(s.client_id)) lastSession.set(s.client_id, new Date(s.completed_at));
                if (s.energy_before && new Date(s.completed_at).getTime() >= start.getTime() && !energyToday.has(s.client_id)) energyToday.set(s.client_id, s.energy_before);
            }
            const doneToday = (id: string) => (lastSession.get(id)?.getTime() ?? 0) >= start.getTime();

            const rows = ((sched.data || []) as unknown as { client_id: string; program_id: string | null; workout_day_id: string | null; start_time: string | null; title: string | null; workout_days: { title: string } | { title: string }[] | null }[])
                .map(r => ({ clientId: r.client_id, programId: r.program_id, dayId: r.workout_day_id, time: r.start_time ? r.start_time.slice(0, 5) : '', title: one(r.workout_days)?.title || r.title || t('Session'), done: doneToday(r.client_id), energy: energyToday.get(r.client_id) ?? null }))
                .sort((a, b) => Number(a.done) - Number(b.done) || (a.time || '99').localeCompare(b.time || '99') || nameOf(a.clientId).localeCompare(nameOf(b.clientId)));
            setPlanned(rows);

            const list: Alert[] = [];
            const plannedIds = new Set(rows.map(r => r.clientId));
            for (const id of ids) {
                const last = lastSession.get(id);
                const days = last ? Math.floor((start.getTime() - new Date(last).setHours(0, 0, 0, 0)) / DAY) : null;
                if (days !== null && days >= INACTIVE_DAYS && !plannedIds.has(id)) {
                    list.push({ clientId: id, days, icon: '⚠️', text: t('{name}: no workout for {count} days', { name: nameOf(id), count: days }) });
                }
            }
            if (!body.error) {
                const lastTest = new Map<string, string>();
                for (const b of (body.data || []) as { client_id: string; measured_on: string }[]) {
                    if (!lastTest.has(b.client_id)) lastTest.set(b.client_id, b.measured_on);
                }
                for (const [id, d] of lastTest) {
                    const days = Math.floor((start.getTime() - new Date(d + 'T00:00:00').getTime()) / DAY);
                    if (days >= INBODY_DAYS) list.push({ clientId: id, days, icon: '⚖️', text: t('{name}: last InBody {count} days ago', { name: nameOf(id), count: days }) });
                }
            }
            // Low energy reported before today's workout
            for (const [id, level] of energyToday) {
                if (level <= 2) list.push({ clientId: id, days: 1100, icon: '🔋', section: 'Session', text: t('{name}: low energy before training today ({level}/5)', { name: nameOf(id), level }) });
            }
            // Packages running out or expiring (shown first)
            for (const p of (packs.error ? [] : packs.data || []) as unknown as PackageRow[]) {
                const left = packageLeft(p);
                const expires = p.expires_on ? daysUntil(p.expires_on) : null;
                if (left <= 2) list.push({ clientId: p.client_id, days: 1000 - left, icon: '💳', section: 'Package', text: left === 0 ? t('{name}: package finished, renew', { name: nameOf(p.client_id) }) : t('{name}: {count} sessions left in the package', { name: nameOf(p.client_id), count: left }) });
                else if (expires !== null && expires <= 7) list.push({ clientId: p.client_id, days: 900, icon: '💳', section: 'Package', text: expires < 0 ? t('{name}: package expired', { name: nameOf(p.client_id) }) : t('{name}: package expires in {count} days', { name: nameOf(p.client_id), count: expires }) });
            }
            // New check-ins from the last 3 days
            const seen = new Set<string>();
            for (const c of (checks.error ? [] : checks.data || []) as { client_id: string }[]) {
                if (seen.has(c.client_id)) continue;
                seen.add(c.client_id);
                list.push({ clientId: c.client_id, days: 800, icon: '📸', section: 'Check-ins', text: t('{name} sent a weekly check-in', { name: nameOf(c.client_id) }) });
            }
            setAlerts(list.sort((a, b) => b.days - a.days).slice(0, 6));
        }
        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idKey]);

    if (!students.length) return null;

    return (
        <div className="space-y-4">
            <section className="card space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-widest text-teal-400">{t('TRAINING TODAY')}</p>
                    {planned && planned.length > 0 && <span className="text-xs text-slate-400">{t('{done} of {total} done', { done: planned.filter(p => p.done).length, total: planned.length })}</span>}
                </div>
                {message && <p className="text-sm text-amber-300">{message}</p>}
                {planned === null && <p className="muted">{t('Loading...')}</p>}
                {planned?.length === 0 && <p className="muted">{t('No workouts scheduled today.')}</p>}
                {planned?.map(p => (
                    <div key={`${p.clientId}:${p.dayId || p.time || p.title}`} className={`flex items-center gap-3 rounded-xl bg-slate-800 p-3 ${p.done ? 'opacity-60' : ''}`}>
                        <button type="button" onClick={() => onOpen(p.clientId)} className="flex min-w-0 flex-1 items-center gap-3 text-start">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-400/15 font-bold text-teal-300">{initials(nameOf(p.clientId))}</span>
                            <span className="min-w-0">
                                <span className="block truncate font-semibold">{nameOf(p.clientId)}</span>
                                <span className="block truncate text-sm text-slate-400">{p.time && <span className="text-teal-300">🕒 {p.time} · </span>}{p.title}</span>
                            </span>
                        </button>
                        {p.done
                            ? <span className="shrink-0 text-end text-sm font-semibold text-green-300">✓ {t('Done')}{p.energy !== null && <span className={`block text-xs font-normal ${p.energy <= 2 ? 'text-amber-300' : 'text-slate-400'}`}>⚡ {t('Energy {level}/5', { level: p.energy })}</span>}</span>
                            : p.programId && p.dayId
                                ? <button className="btn shrink-0" onClick={() => onStart(p.clientId, p.programId!, p.dayId!)}>▶ {t('Start')}</button>
                                : <button className="btn2 shrink-0" onClick={() => onOpen(p.clientId)}>{t('Open')}</button>}
                    </div>
                ))}
                <button className="text-sm text-teal-400 underline" onClick={onAllClients}>{t('Train another client')}</button>
            </section>

            {alerts.length > 0 && (
                <section className="card space-y-2">
                    <p className="text-xs font-semibold tracking-widest text-amber-300">{t('NEEDS ATTENTION')}</p>
                    {alerts.map(a => (
                        <button key={a.clientId + a.text} type="button" onClick={() => onOpen(a.clientId, a.section)}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-start text-sm hover:bg-slate-800">
                            <span>{a.icon} {a.text}</span>
                            <span className="inline-block text-slate-500 rtl:rotate-180">›</span>
                        </button>
                    ))}
                </section>
            )}
        </div>
    );
}
