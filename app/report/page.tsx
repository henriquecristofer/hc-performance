'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { authHeaders } from '@/lib/apiAuth';
import { useBrand } from '@/lib/useBrand';
import { reportMessage } from '@/components/MonthlyReports';
import { waNumber } from '@/components/WhatsAppReminders';
import { DEFAULT_GOALS, metGoal, type HabitGoals, type HabitLog } from '@/components/Habits';

type SetLog = { exercise_id: string; weight_kg: number; reps: number };
type Session = { id: string; completed_at: string; name: string | null; set_logs: SetLog[] };
type Test = { measured_on: string; weight_kg: number | null; skeletal_muscle_kg: number | null; body_fat_pct: number | null };

const GOLD = '#bf9140';
const GOLD_LIGHT = '#e5c06a';

function monthKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function dayKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const round = (n: number, d = 1) => Number(n.toFixed(d));

function Sparkline({ values }: { values: number[] }) {
    if (values.length < 2) return null;
    const min = Math.min(...values), max = Math.max(...values);
    const pts = values.map((v, i) => `${(i / (values.length - 1)) * 96 + 2},${max === min ? 12 : 22 - ((v - min) / (max - min)) * 20}`).join(' ');
    return <svg viewBox="0 0 100 24" className="h-6 w-24" aria-hidden="true"><polyline points={pts} fill="none" stroke={GOLD} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

function BarChart({ data, unit }: { data: { label: string; value: number }[]; unit: string }) {
    const max = Math.max(...data.map(d => d.value), 1);
    const w = 600, h = 170, pad = 24, bw = (w - pad * 2) / data.length;
    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={data.map(d => `${d.label}: ${d.value} ${unit}`).join(', ')}>
            <line x1={pad} x2={w - pad} y1={h - 28} y2={h - 28} stroke="#d4d4d4" />
            {data.map((d, i) => {
                const bh = (d.value / max) * (h - 60);
                const x = pad + i * bw + bw * 0.2;
                return (
                    <g key={i}>
                        <rect x={x} y={h - 28 - bh} width={bw * 0.6} height={Math.max(bh, d.value ? 2 : 0)} rx="4" fill={GOLD} />
                        <text x={x + bw * 0.3} y={h - 34 - bh} textAnchor="middle" fontSize="12" fill="#404040">{d.value ? d.value.toLocaleString() : ''}</text>
                        <text x={x + bw * 0.3} y={h - 10} textAnchor="middle" fontSize="12" fill="#737373">{d.label}</text>
                    </g>
                );
            })}
        </svg>
    );
}

function LineChart({ points, unit }: { points: { label: string; value: number }[]; unit: string }) {
    if (points.length < 2) return null;
    const w = 300, h = 130, px = 22, top = 22, bottom = 26;
    const vals = points.map(p => p.value);
    const min = Math.min(...vals), max = Math.max(...vals);
    const xy = points.map((p, i) => [px + (i / (points.length - 1)) * (w - px * 2), max === min ? (h - bottom + top) / 2 : top + (1 - (p.value - min) / (max - min)) * (h - top - bottom)]);
    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={points.map(p => `${p.label}: ${p.value} ${unit}`).join(', ')}>
            <polyline points={xy.map(p => p.join(',')).join(' ')} fill="none" stroke={GOLD} strokeWidth="2.5" strokeLinejoin="round" />
            {xy.map(([x, y], i) => (
                <g key={i}>
                    <circle cx={x} cy={y} r="4" fill="#fff" stroke={GOLD} strokeWidth="2" />
                    {(i === 0 || i === xy.length - 1) && <>
                        <text x={x} y={y - 9} textAnchor="middle" fontSize="12" fontWeight="700" fill="#262626">{points[i].value}</text>
                        <text x={x} y={h - 6} textAnchor="middle" fontSize="11" fill="#737373">{points[i].label}</text>
                    </>}
                </g>
            ))}
        </svg>
    );
}

export default function ReportPage() {
    const { t, locale, lang } = useT();
    const [clientId, setClientId] = useState('');
    const [month, setMonth] = useState(monthKey());
    const [isCoach, setIsCoach] = useState(false);
    const [clientName, setClientName] = useState('');
    const [sessions, setSessions] = useState<Session[]>([]);
    const [planned, setPlanned] = useState<number | null>(null);
    const [tests, setTests] = useState<Test[]>([]);
    const [checkins, setCheckins] = useState(0);
    const [names, setNames] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const brand = useBrand(clientId, !!clientId);
    const [message, setMessage] = useState('');
    const [aiBusy, setAiBusy] = useState(false);
    const [habits, setHabits] = useState<HabitLog[]>([]);
    const [goals, setGoals] = useState<HabitGoals>(DEFAULT_GOALS);
    const [phone, setPhone] = useState('');
    const [msgSaved, setMsgSaved] = useState(true);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('month') && /^\d{4}-\d{2}$/.test(params.get('month')!)) setMonth(params.get('month')!);
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) { window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
            const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
            setIsCoach(me?.role === 'trainer');
            setClientId(params.get('client') || user.id);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [y, m] = month.split('-').map(Number);
    const monthStart = new Date(y, m - 1, 1);
    const monthEnd = new Date(y, m, 1);
    const msgKey = `hc-report-msg:${clientId}:${month}`;

    useEffect(() => {
        if (!clientId) return;
        let active = true;
        setLoading(true); setError('');
        try { setMessage(localStorage.getItem(msgKey) || ''); } catch { /* ignore */ }
        setMsgSaved(true);
        // The saved message (shared with the client) wins over the local draft.
        void supabase().from('report_messages').select('message').eq('client_id', clientId).eq('month', month).maybeSingle()
            .then(({ data }) => { if (active && data?.message) setMessage(data.message); });
        void (async () => {
            try {
                const db = supabase();
                const today = dayKey(new Date());
                const lastPlannedDay = dayKey(new Date(Math.min(Date.now(), monthEnd.getTime() - 86400000)));
                const [person, sess, sched, body, chk] = await Promise.all([
                    db.from('profiles').select('full_name').eq('id', clientId).maybeSingle(),
                    db.from('workout_sessions').select('id,completed_at,name,set_logs(exercise_id,weight_kg,reps)')
                        .eq('client_id', clientId).not('completed_at', 'is', null).lt('completed_at', monthEnd.toISOString())
                        .order('completed_at', { ascending: true }).limit(1000),
                    db.from('scheduled_workouts').select('id', { count: 'exact', head: true }).eq('client_id', clientId)
                        .gte('scheduled_date', dayKey(monthStart)).lte('scheduled_date', lastPlannedDay < today ? lastPlannedDay : today),
                    db.from('body_assessments').select('measured_on,weight_kg,skeletal_muscle_kg,body_fat_pct').eq('client_id', clientId)
                        .lt('measured_on', dayKey(monthEnd)).order('measured_on', { ascending: true }).limit(100),
                    db.from('weekly_checkins').select('id', { count: 'exact', head: true }).eq('client_id', clientId)
                        .gte('week_start', dayKey(new Date(y, m - 1, -5))).lt('week_start', dayKey(monthEnd))
                ]);
                const [hl, hg, info] = await Promise.all([
                    db.from('habit_logs').select('day,water_l,steps,sleep_h').eq('client_id', clientId).gte('day', dayKey(monthStart)).lt('day', dayKey(monthEnd)),
                    db.from('habit_goals').select('water_l,steps,sleep_h').eq('client_id', clientId).maybeSingle(),
                    db.from('client_info').select('phone').eq('client_id', clientId).maybeSingle()
                ]);
                if (active) {
                    setHabits(hl.error ? [] : (hl.data || []) as HabitLog[]);
                    setGoals(hg.data ? { water_l: Number(hg.data.water_l), steps: Number(hg.data.steps), sleep_h: Number(hg.data.sleep_h) } : DEFAULT_GOALS);
                    setPhone(info.data?.phone || '');
                }
                if (!active) return;
                if (sess.error) throw sess.error;
                setClientName(person.data?.full_name || '');
                const rows = (sess.data || []) as unknown as Session[];
                setSessions(rows);
                setPlanned(sched.error ? null : sched.count ?? 0);
                setTests((body.data || []) as Test[]);
                setCheckins(chk.error ? 0 : chk.count ?? 0);
                const ids = Array.from(new Set(rows.flatMap(s => s.set_logs.map(l => l.exercise_id))));
                if (ids.length) {
                    const { data: ex } = await db.from('exercises').select('id,name').in('id', ids);
                    if (active) setNames(Object.fromEntries((ex || []).map(e => [e.id, e.name])));
                }
            } catch (e) {
                if (active) setError((e as { message?: string } | null)?.message || t('Unable to load analytics.'));
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId, month]);

    const data = useMemo(() => {
        const inMonth = sessions.filter(s => { const d = new Date(s.completed_at); return d >= monthStart && d < monthEnd; });
        const before = sessions.filter(s => new Date(s.completed_at) < monthStart);
        const best = (s: Session, ex: string) => Math.max(0, ...s.set_logs.filter(l => l.exercise_id === ex).map(l => Number(l.weight_kg)));
        const volume = (s: Session) => s.set_logs.reduce((n, l) => n + Number(l.weight_kg) * l.reps, 0);

        // Weekly volume (weeks starting Monday, clipped to the month)
        const weeks: { label: string; value: number }[] = [];
        const cursor = new Date(monthStart);
        while (cursor < monthEnd) {
            const start = new Date(cursor);
            const end = new Date(cursor); end.setDate(end.getDate() + (7 - ((end.getDay() + 6) % 7)));
            const clipped = end > monthEnd ? monthEnd : end;
            const v = inMonth.filter(s => { const d = new Date(s.completed_at); return d >= start && d < clipped; }).reduce((n, s) => n + volume(s), 0);
            weeks.push({ label: `${start.getDate()}–${new Date(clipped.getTime() - 86400000).getDate()}`, value: Math.round(v) });
            cursor.setTime(clipped.getTime());
        }

        // Strength: most trained exercises this month
        const freq = new Map<string, number>();
        for (const s of inMonth) for (const ex of new Set(s.set_logs.map(l => l.exercise_id))) freq.set(ex, (freq.get(ex) || 0) + 1);
        const strength = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([ex]) => {
            const monthBests = inMonth.filter(s => s.set_logs.some(l => l.exercise_id === ex)).map(s => best(s, ex));
            const lastBefore = [...before].reverse().find(s => s.set_logs.some(l => l.exercise_id === ex));
            const startVal = lastBefore ? best(lastBefore, ex) : monthBests[0];
            const endVal = Math.max(...monthBests);
            return { ex, start: startVal, end: endVal, spark: lastBefore ? [startVal, ...monthBests] : monthBests };
        });

        // Personal records: best this month beats everything before
        const records = [...freq.keys()].map(ex => {
            const prev = Math.max(0, ...before.flatMap(s => s.set_logs.filter(l => l.exercise_id === ex).map(l => Number(l.weight_kg))));
            const now = Math.max(...inMonth.map(s => best(s, ex)));
            return prev > 0 && now > prev ? { ex, prev, now } : null;
        }).filter((r): r is { ex: string; prev: number; now: number } => !!r);

        const totalVolume = Math.round(inMonth.reduce((n, s) => n + volume(s), 0));
        const totalSets = inMonth.reduce((n, s) => n + s.set_logs.length, 0);
        return { inMonth, weeks, strength, records, totalVolume, totalSets };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessions, month]);

    const body = useMemo(() => {
        const valid = tests;
        if (!valid.length) return null;
        const last = valid[valid.length - 1];
        const first = valid[0];
        const delta = (k: keyof Test) => first !== last && first[k] != null && last[k] != null ? round(Number(last[k]) - Number(first[k])) : null;
        const series = (k: 'weight_kg' | 'skeletal_muscle_kg' | 'body_fat_pct') => valid.filter(v => v[k] != null).map(v => ({
            label: new Date(v.measured_on + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' }), value: Number(v[k])
        }));
        return { first, last, count: valid.length, delta, series };
    }, [tests, locale]);

    useEffect(() => {
        if (clientName) document.title = `${clientName} · ${t('Monthly report')} · HC Performance`;
    }, [clientName, t]);

    async function suggest() {
        setAiBusy(true);
        try {
            const summary = {
                month: monthStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
                workouts: data.inMonth.length, planned, checkins,
                total_volume_kg: data.totalVolume, total_sets: data.totalSets,
                records: data.records.map(r => ({ exercise: names[r.ex] || 'Exercise', before_kg: r.prev, now_kg: r.now })),
                strength: data.strength.map(s => ({ exercise: names[s.ex] || 'Exercise', start_kg: s.start, end_kg: s.end })),
                body: body && body.count >= 2 ? { tests: body.count, weight_change_kg: body.delta('weight_kg'), muscle_change_kg: body.delta('skeletal_muscle_kg'), body_fat_change_pct: body.delta('body_fat_pct') } : null
            };
            const res = await fetch('/api/report/message', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ clientId, lang, name: clientName.split(' ')[0] || '', summary }) });
            const result = await res.json().catch(() => ({ error: t('The AI did not answer. Try again.') })) as { message?: string; error?: string };
            if (!res.ok || !result.message) throw new Error(result.error ? t(result.error) : t('The AI did not answer. Try again.'));
            setMessage(result.message);
            setMsgSaved(false);
            try { localStorage.setItem(msgKey, result.message); } catch { /* ignore */ }
        } catch (e) {
            alert((e as { message?: string } | null)?.message || t('The AI did not answer. Try again.'));
        } finally {
            setAiBusy(false);
        }
    }

    async function saveMessage() {
        const { error: e } = await supabase().from('report_messages').upsert({ client_id: clientId, month, message: message.trim(), updated_at: new Date().toISOString() }, { onConflict: 'client_id,month' });
        if (e) { alert(e.message); return; }
        setMsgSaved(true);
    }

    if (error) return <main className="p-8">{error}</main>;

    // Habits of the month: average and days the goal was met.
    const habitRows = ([['water_l', '💧', t('Water'), 'L'], ['steps', '👟', t('Steps'), ''], ['sleep_h', '😴', t('Sleep'), 'h']] as const).map(([key, icon, label, unit]) => {
        const vals = habits.map(h => h[key]).filter((v): v is number => v != null).map(Number);
        const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
        return { key, icon, label, unit, avg, days: habits.filter(h => metGoal(h, goals, key)).length, logged: vals.length, goal: goals[key] };
    }).filter(r => r.logged > 0);
    const waLink = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(reportMessage(lang, clientName.split(' ')[0] || '', month, typeof window === 'undefined' ? '' : window.location.origin))}`;

    const monthLabel = monthStart.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const adherence = planned ? Math.min(100, Math.round(data.inMonth.length / planned * 100)) : null;
    const num = (n: number) => n.toLocaleString(locale);

    return (
        <div className="print-page">
            <div className="no-print print-toolbar flex-col !items-stretch">
                <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2">{t('Month')}
                        <input type="month" className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={month} max={monthKey()} onChange={e => e.target.value && setMonth(e.target.value)} />
                    </label>
                    <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                    <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
                </div>
                {isCoach && (
                    <div className="space-y-2">
                        <label className="block font-semibold">{t('Message to your client (appears on the report)')}</label>
                        <textarea rows={3} className="!bg-white !text-neutral-900 !border-neutral-300" value={message} maxLength={800}
                            onChange={e => { setMessage(e.target.value); setMsgSaved(false); try { localStorage.setItem(msgKey, e.target.value); } catch { /* ignore */ } }}
                            placeholder={t('e.g. Great month! Your squat went up 10 kg...')} />
                        <div className="flex flex-wrap items-center gap-2">
                            <button className="btn2 !bg-neutral-800" disabled={aiBusy || loading} onClick={suggest}>{aiBusy ? t('Writing...') : `✨ ${t('Suggest with AI')}`}</button>
                            <button className="btn" disabled={msgSaved} onClick={() => void saveMessage()}>{msgSaved ? `✓ ${t('Saved')}` : t('Save message for the client')}</button>
                            {waNumber(phone) && <a className="btn" href={waLink} target="_blank" rel="noopener noreferrer" onClick={e => { if (!msgSaved && !window.confirm(t('The message is not saved yet. Send the link anyway?'))) e.preventDefault(); }}>💬 {t('Send on WhatsApp')}</a>}
                        </div>
                        <p className="text-xs">{t('Save the message so the client sees it when opening the link.')}</p>
                    </div>
                )}
            </div>

            <article className="print-sheet report-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="HC Performance" />
                        <h1>{t('Monthly report')} · <span className="capitalize">{monthLabel}</span></h1>
                        <p className="print-meta">{clientName}</p>
                    </div>
                    <div className="print-right">
                        <p>{new Date().toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                    </div>
                </header>

                {loading ? <p>{t('Loading...')}</p> : <>
                    <section className="report-kpis">
                        <div><p className="report-kpi">{data.inMonth.length}</p><p>{t('Workouts')}</p></div>
                        {adherence !== null && <div><p className="report-kpi">{adherence}%</p><p>{t('Attendance')}</p></div>}
                        <div><p className="report-kpi">🏆 {data.records.length}</p><p>{t('Personal records')}</p></div>
                        <div><p className="report-kpi" dir="ltr">{num(Math.round(data.totalVolume / 1000 * 10) / 10)} t</p><p>{t('Total volume')}</p></div>
                    </section>

                    {data.inMonth.length === 0 && <p className="report-empty">{t('No completed workouts in this period.')}</p>}

                    {data.strength.length > 0 && (
                        <section className="report-block">
                            <h2>{t('Strength · best load of the month')}</h2>
                            <table className="report-table">
                                <tbody>
                                    {data.strength.map(s => {
                                        const pct = s.start > 0 ? Math.round((s.end - s.start) / s.start * 100) : 0;
                                        return (
                                            <tr key={s.ex}>
                                                <td>{names[s.ex] || t('Exercise')}</td>
                                                <td dir="ltr" className="report-num">{s.start} → <strong>{s.end} kg</strong></td>
                                                <td dir="ltr" className={`report-num ${pct > 0 ? 'report-up' : pct < 0 ? 'report-down' : ''}`}>{pct > 0 ? `▲ +${pct}%` : pct < 0 ? `▼ ${pct}%` : '='}</td>
                                                <td><Sparkline values={s.spark} /></td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </section>
                    )}

                    {data.records.length > 0 && (
                        <section className="report-block">
                            <h2>🏆 {t('New personal records')}</h2>
                            <ul className="report-records">
                                {data.records.map(r => <li key={r.ex}><strong>{names[r.ex] || t('Exercise')}</strong> <span dir="ltr">{r.prev} → {r.now} kg</span></li>)}
                            </ul>
                        </section>
                    )}

                    {data.totalVolume > 0 && (
                        <section className="report-block">
                            <h2>{t('Weekly training volume (kg)')}</h2>
                            <BarChart data={data.weeks} unit="kg" />
                        </section>
                    )}

                    {body && (
                        <section className="report-block">
                            <h2>{t('Body composition (InBody)')}</h2>
                            <div className="report-body-kpis">
                                {([['weight_kg', t('Weight'), 'kg', false], ['skeletal_muscle_kg', t('Skeletal muscle mass'), 'kg', true], ['body_fat_pct', t('Body fat'), '%', false]] as const).map(([k, label, unit, upGood]) => {
                                    const d = body.delta(k);
                                    const good = d === null || d === 0 ? null : (d > 0) === upGood;
                                    return body.last[k] != null && (
                                        <div key={k}>
                                            <p className="report-small">{label}</p>
                                            <p className="report-kpi-sm" dir="ltr">{Number(body.last[k])} {unit}</p>
                                            {d !== null && <p dir="ltr" className={good === null ? 'report-small' : good ? 'report-up' : 'report-down'}>{d > 0 ? '+' : ''}{d} {unit} {t('since first test')}</p>}
                                        </div>
                                    );
                                })}
                            </div>
                            {body.count >= 2 && (
                                <div className="report-charts">
                                    {body.series('skeletal_muscle_kg').length >= 2 && <div><p className="report-small">{t('Skeletal muscle mass')} (kg)</p><LineChart points={body.series('skeletal_muscle_kg')} unit="kg" /></div>}
                                    {body.series('body_fat_pct').length >= 2 && <div><p className="report-small">{t('Body fat')} (%)</p><LineChart points={body.series('body_fat_pct')} unit="%" /></div>}
                                </div>
                            )}
                            <p className="report-small">{t('Last test')}: {new Date(body.last.measured_on + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })} · {t('{count} tests in total', { count: body.count })}</p>
                        </section>
                    )}

                    {habitRows.length > 0 && (
                        <section className="report-block">
                            <h2>{t('Daily habits')}</h2>
                            <div className="report-body-kpis">
                                {habitRows.map(r => <div key={r.key}>
                                    <p className="report-small">{r.icon} {r.label}</p>
                                    <p className="report-kpi-sm" dir="ltr">{r.avg === null ? '-' : r.avg.toLocaleString(locale, { maximumFractionDigits: r.key === 'steps' ? 0 : 1 })} {r.unit}</p>
                                    <p className="report-small">{t('Average per day')} · {t('goal reached on {count} days', { count: r.days })}</p>
                                </div>)}
                            </div>
                        </section>
                    )}

                    {checkins > 0 && <p className="report-small">📸 {t('{count} weekly check-ins sent this month', { count: checkins })}</p>}

                    {message.trim() && (
                        <section className="report-message">
                            <h2>{t('Message from your coach')}</h2>
                            <p>{message}</p>
                        </section>
                    )}
                </>}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · Private personal training · Strength &amp; performance
                </footer>
            </article>
            <style>{`
                .report-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:6px 0 18px}
                .report-kpis>div{border:1px solid #eadbb8;background:#fbf6e9;border-radius:10px;padding:10px;text-align:center;font-size:12px;color:#525252}
                .report-kpi{font-size:24px;font-weight:800;color:#171717;line-height:1.2}
                .report-kpi-sm{font-size:18px;font-weight:800;color:#171717}
                .report-block{margin-bottom:18px;break-inside:avoid}
                .report-block h2,.report-message h2{font-size:14px;font-weight:700;color:#171717;border-inline-start:4px solid ${GOLD};padding:4px 10px;background:#fbf6e9;margin-bottom:8px}
                .report-table{width:100%;border-collapse:collapse;font-size:13px}
                .report-table td{border-bottom:1px solid #e5e5e5;padding:6px;color:#262626;vertical-align:middle}
                .report-num{white-space:nowrap}
                .report-up{color:#15803d;font-weight:700;font-size:12px}
                .report-down{color:#b45309;font-weight:700;font-size:12px}
                .report-small{font-size:12px;color:#737373}
                .report-records{font-size:13px;color:#262626;display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}
                .report-body-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:8px}
                .report-charts{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:6px 0}
                .report-message{border:1px solid ${GOLD_LIGHT};border-radius:10px;padding:12px;margin-top:8px;break-inside:avoid}
                .report-message p{font-size:14px;color:#262626;white-space:pre-wrap;margin-top:6px}
                .report-empty{color:#737373;font-size:14px;margin:12px 0}
                @media (max-width:640px){.report-kpis{grid-template-columns:repeat(2,1fr)}.report-charts,.report-records{grid-template-columns:1fr}.print-sheet{padding:20px 16px}}
            `}</style>
        </div>
    );
}
