'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import { FIELD_LIST, type MetricKey } from '@/lib/inbody';

type Test = { id: string; measured_on: string; notes: string | null } & Partial<Record<MetricKey, number | null>>;

const GOLD = '#bf9140';
const GOLD_LIGHT = '#e5c06a';
const columns = ['id', 'measured_on', 'notes', ...FIELD_LIST.map(f => f.key)].join(',');

function LineChart({ points }: { points: { label: string; value: number }[] }) {
    if (points.length < 2) return null;
    const w = 300, h = 130, px = 22, top = 22, bottom = 26;
    const vals = points.map(p => p.value);
    const min = Math.min(...vals), max = Math.max(...vals);
    const xy = points.map((p, i) => [px + (i / (points.length - 1)) * (w - px * 2), max === min ? (h - bottom + top) / 2 : top + (1 - (p.value - min) / (max - min)) * (h - top - bottom)]);
    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={points.map(p => `${p.label}: ${p.value}`).join(', ')}>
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

/** Printable InBody report for the client: latest test compared with an earlier one. Values typed by the coach. */
export default function InbodyReportPage() {
    const { t, locale } = useT();
    const [clientId, setClientId] = useState('');
    const [isCoach, setIsCoach] = useState(false);
    const [clientName, setClientName] = useState('');
    const [tests, setTests] = useState<Test[]>([]);
    const [currentId, setCurrentId] = useState('');
    const [compareId, setCompareId] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const brand = useBrand(clientId, !!clientId);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) { setError(t('Sign in again.')); setLoading(false); return; }
            const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
            setIsCoach(me?.role === 'trainer');
            const id = params.get('client') || user.id;
            setClientId(id);
            const [person, rows] = await Promise.all([
                db.from('profiles').select('full_name').eq('id', id).maybeSingle(),
                db.from('body_assessments').select(columns).eq('client_id', id).order('measured_on', { ascending: false }).order('created_at', { ascending: false })
            ]);
            if (rows.error) { setError(rows.error.message); setLoading(false); return; }
            const list = (rows.data || []) as unknown as Test[];
            setClientName(person.data?.full_name || '');
            setTests(list);
            setCurrentId(list[0]?.id || '');
            setCompareId(list[1]?.id || '');
            setLoading(false);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const msgKey = `hc-inbody-msg:${clientId}:${currentId}`;
    useEffect(() => {
        if (!clientId || !currentId) return;
        try { setMessage(localStorage.getItem(msgKey) || ''); } catch { /* ignore */ }
    }, [clientId, currentId, msgKey]);

    const current = tests.find(x => x.id === currentId) || null;
    const compare = tests.find(x => x.id === compareId && x.id !== currentId) || null;
    const fmtDate = (key: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
        new Date(`${key}T12:00:00`).toLocaleDateString(locale, opts);

    // History up to the selected test, oldest first.
    const history = useMemo(() => current ? [...tests].filter(x => x.measured_on <= current.measured_on).reverse() : [], [tests, current]);
    const series = (k: MetricKey) => history.filter(x => x[k] != null).map(x => ({ label: fmtDate(x.measured_on, { day: 'numeric', month: 'short' }), value: Number(x[k]) }));

    if (error) return <main className="p-8">{error}</main>;

    const row = (f: typeof FIELD_LIST[number]) => {
        const now = current?.[f.key];
        if (now == null) return null;
        const before = compare?.[f.key];
        const diff = before != null ? Number((Number(now) - Number(before)).toFixed(2)) : null;
        const good = diff === null || diff === 0 || !f.better ? null : (diff > 0) === (f.better === 'up');
        return <tr key={f.key}>
            <td>{t(f.label)}</td>
            {compare && <td dir="ltr" className="report-num ir-muted">{before != null ? `${Number(before)} ${f.unit}` : '—'}</td>}
            <td dir="ltr" className="report-num"><strong>{Number(now)} {f.unit}</strong></td>
            {compare && <td dir="ltr" className={`report-num ${good === null ? 'report-small' : good ? 'report-up' : 'report-down'}`}>
                {diff === null ? '' : diff === 0 ? '=' : `${diff > 0 ? '▲ +' : '▼ '}${diff} ${f.unit}`}
            </td>}
        </tr>;
    };
    const table = (group: 'main' | 'more' | 'segment', title: string) => {
        const rows = FIELD_LIST.filter(f => f.group === group).map(row).filter(Boolean);
        if (!rows.length) return null;
        return <section className="report-block">
            <h2>{title}</h2>
            <table className="report-table">
                {compare && <thead><tr>
                    <th></th>
                    <th>{fmtDate(compare.measured_on, { day: 'numeric', month: 'short', year: 'numeric' })}</th>
                    <th>{fmtDate(current!.measured_on, { day: 'numeric', month: 'short', year: 'numeric' })}</th>
                    <th>{t('Change')}</th>
                </tr></thead>}
                <tbody>{rows}</tbody>
            </table>
        </section>;
    };

    const kpis = (['weight_kg', 'skeletal_muscle_kg', 'body_fat_pct', 'inbody_score'] as MetricKey[])
        .map(k => FIELD_LIST.find(f => f.key === k)!)
        .filter(f => current?.[f.key] != null);

    return (
        <div className="print-page">
            <div className="no-print print-toolbar flex-col !items-stretch">
                <div className="flex flex-wrap items-center gap-3">
                    {tests.length > 0 && <label className="flex items-center gap-2">{t('Test')}
                        <select className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={currentId} onChange={e => setCurrentId(e.target.value)}>
                            {tests.map(x => <option key={x.id} value={x.id}>{fmtDate(x.measured_on, { day: 'numeric', month: 'short', year: 'numeric' })}</option>)}
                        </select>
                    </label>}
                    {tests.length > 1 && <label className="flex items-center gap-2">{t('Compare with')}
                        <select className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={compareId} onChange={e => setCompareId(e.target.value)}>
                            <option value="">{t('No comparison')}</option>
                            {tests.filter(x => x.id !== currentId).map(x => <option key={x.id} value={x.id}>{fmtDate(x.measured_on, { day: 'numeric', month: 'short', year: 'numeric' })}</option>)}
                        </select>
                    </label>}
                    <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                    <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
                </div>
                {isCoach && current && (
                    <div className="space-y-2">
                        <label className="block font-semibold">{t('Message to your client (appears on the report)')}</label>
                        <textarea rows={3} className="!bg-white !text-neutral-900 !border-neutral-300" value={message} maxLength={800}
                            onChange={e => { setMessage(e.target.value); try { localStorage.setItem(msgKey, e.target.value); } catch { /* ignore */ } }}
                            placeholder={t('e.g. Great progress! You gained 0.8 kg of muscle and lost 1.2 kg of fat...')} />
                    </div>
                )}
            </div>

            <article className="print-sheet report-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="HC Performance" />
                        <h1>{t('InBody report')}</h1>
                        <p className="print-meta">{clientName}</p>
                    </div>
                    <div className="print-right">
                        {current && <p>{t('Test date')}: <strong>{fmtDate(current.measured_on)}</strong></p>}
                        {compare && <p>{t('Compared with')}: {fmtDate(compare.measured_on)}</p>}
                    </div>
                </header>

                {loading ? <p>{t('Loading...')}</p> : !current ? <p className="report-empty">{t('No InBody assessment yet.')}</p> : <>
                    {kpis.length > 0 && <section className="report-kpis">
                        {kpis.map(f => {
                            const before = compare?.[f.key];
                            const diff = before != null ? Number((Number(current[f.key]) - Number(before)).toFixed(1)) : null;
                            const good = diff === null || diff === 0 || !f.better ? null : (diff > 0) === (f.better === 'up');
                            return <div key={f.key}>
                                <p className="report-kpi" dir="ltr">{Number(current[f.key])}<span className="ir-unit"> {f.unit}</span></p>
                                <p>{t(f.label)}</p>
                                {diff !== null && <p dir="ltr" className={good === null ? 'report-small' : good ? 'report-up' : 'report-down'}>{diff > 0 ? '+' : ''}{diff} {f.unit}</p>}
                            </div>;
                        })}
                    </section>}

                    {table('main', t('Body composition'))}
                    {table('segment', t('Segmental lean mass (arms, trunk, legs)'))}
                    {table('more', t('Other values'))}

                    {history.length >= 2 && <section className="report-block">
                        <h2>{t('Evolution')}</h2>
                        <div className="report-charts ir-charts">
                            {series('weight_kg').length >= 2 && <div><p className="report-small">{t('Weight')} (kg)</p><LineChart points={series('weight_kg')} /></div>}
                            {series('skeletal_muscle_kg').length >= 2 && <div><p className="report-small">{t('Skeletal muscle mass')} (kg)</p><LineChart points={series('skeletal_muscle_kg')} /></div>}
                            {series('body_fat_pct').length >= 2 && <div><p className="report-small">{t('Body fat')} (%)</p><LineChart points={series('body_fat_pct')} /></div>}
                            {series('fat_free_mass_kg').length >= 2 && <div><p className="report-small">{t('Fat-free mass')} (kg)</p><LineChart points={series('fat_free_mass_kg')} /></div>}
                            {series('visceral_fat_area_cm2').length >= 2 && <div><p className="report-small">{t('Visceral fat area')} (cm²)</p><LineChart points={series('visceral_fat_area_cm2')} /></div>}
                            {series('bmr_kcal').length >= 2 && <div><p className="report-small">{t('Basal metabolic rate')} (kcal)</p><LineChart points={series('bmr_kcal')} /></div>}
                        </div>
                        <p className="report-small">{t('{count} tests in total', { count: history.length })}</p>
                    </section>}

                    {current.notes && <section className="report-block">
                        <h2>{t('Notes')}</h2>
                        <p className="ir-notes">{current.notes}</p>
                    </section>}

                    {message.trim() && (
                        <section className="report-message">
                            <h2>{t('Message from your coach')}</h2>
                            <p>{message}</p>
                        </section>
                    )}
                    <p className="report-small ir-disclaimer">{t('Bioimpedance readings can vary with hydration, food and time of day. Compare tests done under similar conditions.')}</p>
                </>}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · Private personal training · Strength &amp; performance
                </footer>
            </article>
            <style>{`
                .report-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:6px 0 18px}
                .report-kpis>div{border:1px solid #eadbb8;background:#fbf6e9;border-radius:10px;padding:10px;text-align:center;font-size:12px;color:#525252;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .report-kpi{font-size:24px;font-weight:800;color:#171717;line-height:1.2}
                .ir-unit{font-size:13px;font-weight:600;color:#525252}
                .report-block{margin-bottom:18px;break-inside:avoid}
                .report-block h2,.report-message h2{font-size:14px;font-weight:700;color:#171717;border-inline-start:4px solid ${GOLD};padding:4px 10px;background:#fbf6e9;margin-bottom:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .report-table{width:100%;border-collapse:collapse;font-size:13px}
                .report-table th{text-align:start;font-size:11px;color:#737373;font-weight:600;border-bottom:1px solid #d4d4d4;padding:6px}
                .report-table td{border-bottom:1px solid #e5e5e5;padding:6px;color:#262626;vertical-align:middle}
                .report-num{white-space:nowrap}
                .ir-muted{color:#737373!important}
                .report-up{color:#15803d;font-weight:700;font-size:12px}
                .report-down{color:#b45309;font-weight:700;font-size:12px}
                .report-small{font-size:12px;color:#737373}
                .report-charts{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:6px 0}
                .ir-charts{grid-template-columns:repeat(3,1fr)}
                .ir-notes{font-size:13px;color:#262626;white-space:pre-wrap}
                .ir-disclaimer{margin-top:12px}
                .report-message{border:1px solid ${GOLD_LIGHT};border-radius:10px;padding:12px;margin-top:8px;break-inside:avoid}
                .report-message p{font-size:14px;color:#262626;white-space:pre-wrap;margin-top:6px}
                .report-empty{color:#737373;font-size:14px;margin:12px 0}
                @media (max-width:640px){.report-kpis{grid-template-columns:repeat(2,1fr)}.report-charts,.ir-charts{grid-template-columns:1fr}.print-sheet{padding:20px 16px}}
            `}</style>
        </div>
    );
}
