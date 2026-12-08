'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import { SKINFOLDS, CIRCUMFERENCES, SKINFOLD_COLUMNS, computeSkinfolds, type SkinfoldAssessment } from '@/lib/skinfolds';

const GOLD = '#bf9140';
const GOLD_LIGHT = '#e5c06a';

/** Printable body composition report (skinfolds + circumferences), compared with an earlier assessment. */
export default function AssessmentReportPage() {
    const { t, locale } = useT();
    const [rows, setRows] = useState<SkinfoldAssessment[]>([]);
    const [clientId, setClientId] = useState('');
    const [clientName, setClientName] = useState('');
    const [isCoach, setIsCoach] = useState(false);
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
            const [person, list] = await Promise.all([
                db.from('profiles').select('full_name').eq('id', id).maybeSingle(),
                db.from('skinfold_assessments').select(SKINFOLD_COLUMNS).eq('client_id', id).order('measured_on', { ascending: false }).order('created_at', { ascending: false })
            ]);
            if (list.error) { setError(list.error.message); setLoading(false); return; }
            const data = (list.data || []) as unknown as SkinfoldAssessment[];
            setClientName(person.data?.full_name || '');
            setRows(data);
            const wanted = params.get('id');
            const cur = data.find(r => r.id === wanted) || data[0];
            setCurrentId(cur?.id || '');
            setCompareId(data.find(r => cur && r.measured_on < cur.measured_on)?.id || '');
            setLoading(false);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const msgKey = `hc-assessment-msg:${clientId}:${currentId}`;
    useEffect(() => {
        if (!clientId || !currentId) return;
        try { setMessage(localStorage.getItem(msgKey) || ''); } catch { /* ignore */ }
    }, [clientId, currentId, msgKey]);

    if (error) return <main className="p-8">{error}</main>;

    const cur = rows.find(r => r.id === currentId) || null;
    const prev = rows.find(r => r.id === compareId && r.id !== currentId) || null;
    const res = cur ? computeSkinfolds(cur) : null;
    const pres = prev ? computeSkinfolds(prev) : null;
    const fmtDate = (d: string, long = false) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: '2-digit', month: '2-digit', year: 'numeric' });
    const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : Number(v).toLocaleString(locale));
    const diff = (a: number | null | undefined, b: number | null | undefined, better: 'up' | 'down' | null, unit: string) => {
        if (a === null || a === undefined || b === null || b === undefined) return null;
        const d = Number((Number(a) - Number(b)).toFixed(2));
        if (d === 0) return <span className="report-small">=</span>;
        const good = better ? (d > 0) === (better === 'up') : null;
        return <span className={good === null ? 'report-small' : good ? 'report-up' : 'report-down'} dir="ltr">{d > 0 ? '▲ +' : '▼ '}{d} {unit}</span>;
    };

    const top: [string, number | null | undefined, string, 'up' | 'down' | null, number | null | undefined][] = cur && res ? [
        [t('Weight'), cur.weight_kg, 'kg', null, prev?.weight_kg],
        [t('Height'), cur.height_cm, 'cm', null, null],
        [t('Age'), cur.age_years, t('years'), null, null],
        [t('Body fat'), res.bodyFatPct, '%', 'down', pres?.bodyFatPct],
        [t('Fat-free mass'), res.leanMassKg, 'kg', 'up', pres?.leanMassKg],
        [t('Fat mass'), res.fatMassKg, 'kg', 'down', pres?.fatMassKg],
        [t('BMI'), res.bmi, '', null, pres?.bmi],
        [t('Skinfold sum'), res.sumAll, 'mm', 'down', pres?.sumAll],
        [t('Basal metabolic rate'), res.bmrKcal, 'kcal', null, null]
    ] : [];

    const list = (items: readonly { key: string; label: string }[], unit: string, better: 'up' | 'down' | null, offset: number) => (
        <table className="report-table">
            <thead><tr><th>#</th><th>{t('Site')}</th>{prev && <th>{fmtDate(prev.measured_on)}</th>}<th>{cur && fmtDate(cur.measured_on)}</th>{prev && <th>{t('Change')}</th>}</tr></thead>
            <tbody>
                {items.map((f, i) => {
                    const now = cur?.[f.key as keyof SkinfoldAssessment] as number | null;
                    const before = prev?.[f.key as keyof SkinfoldAssessment] as number | null | undefined;
                    return <tr key={f.key}>
                        <td className="ar-idx">{offset + i + 1}</td>
                        <td>{t(f.label)}</td>
                        {prev && <td className="report-num ar-muted" dir="ltr">{n(before)}</td>}
                        <td className="report-num" dir="ltr"><strong>{n(now)}</strong> <span className="report-small">{now !== null ? unit : ''}</span></td>
                        {prev && <td className="report-num">{diff(now, before, better, unit)}</td>}
                    </tr>;
                })}
            </tbody>
        </table>
    );

    return (
        <div className="print-page">
            <div className="no-print print-toolbar flex-col !items-stretch">
                <div className="flex flex-wrap items-center gap-3">
                    {rows.length > 0 && <label className="flex items-center gap-2">{t('Assessment')}
                        <select className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={currentId} onChange={e => setCurrentId(e.target.value)}>
                            {rows.map(r => <option key={r.id} value={r.id}>{fmtDate(r.measured_on)}</option>)}
                        </select>
                    </label>}
                    {rows.length > 1 && <label className="flex items-center gap-2">{t('Compare with')}
                        <select className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={compareId} onChange={e => setCompareId(e.target.value)}>
                            <option value="">{t('No comparison')}</option>
                            {rows.filter(r => r.id !== currentId).map(r => <option key={r.id} value={r.id}>{fmtDate(r.measured_on)}</option>)}
                        </select>
                    </label>}
                    <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                    <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
                </div>
                {isCoach && cur && <div className="space-y-2">
                    <label className="block font-semibold">{t('Message to your client (appears on the report)')}</label>
                    <textarea rows={3} className="!bg-white !text-neutral-900 !border-neutral-300" value={message} maxLength={800}
                        onChange={e => { setMessage(e.target.value); try { localStorage.setItem(msgKey, e.target.value); } catch { /* ignore */ } }} />
                </div>}
            </div>

            <article className="print-sheet report-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="HC Performance" />
                        <h1>{t('BODY COMPOSITION')}</h1>
                        <p className="print-meta">{clientName}</p>
                    </div>
                    <div className="print-right">
                        {cur && <p>{t('Date')}: <strong>{fmtDate(cur.measured_on, true)}</strong></p>}
                        {prev && <p>{t('Compared with')}: {fmtDate(prev.measured_on, true)}</p>}
                        <p className="report-small">{t('Protocol: Jackson & Pollock 7 skinfolds')}</p>
                    </div>
                </header>

                {loading ? <p>{t('Loading...')}</p> : !cur || !res ? <p className="report-empty">{t('No skinfold assessment yet')}</p> : <>
                    <section className="ar-top">
                        {top.map(([label, value, unit, better, before]) => <div key={label} className={label === t('Body fat') ? 'ar-hl' : ''}>
                            <p className="ar-label">{label}</p>
                            <p className="ar-value" dir="ltr">{n(value)} <span>{value !== null && value !== undefined ? unit : ''}</span></p>
                            {prev && diff(value, before, better, unit)}
                        </div>)}
                    </section>

                    <div className="ar-cols">
                        <section className="report-block">
                            <h2>{t('Skinfold measurements (mm)')}</h2>
                            {list(SKINFOLDS, 'mm', 'down', 0)}
                        </section>
                        <section className="report-block">
                            <h2>{t('Body circumferences (cm)')}</h2>
                            {list(CIRCUMFERENCES, 'cm', null, 8)}
                            {res.waistHip !== null && <p className="report-small" style={{ marginTop: 6 }}>{t('Waist-hip ratio')}: <strong>{res.waistHip}</strong></p>}
                        </section>
                    </div>

                    {cur.notes && <section className="report-block"><h2>{t('Notes')}</h2><p className="ar-notes">{cur.notes}</p></section>}
                    {message.trim() && <section className="report-message"><h2>{t('Message from your coach')}</h2><p>{message}</p></section>}
                    <p className="report-small" style={{ marginTop: 12 }}>{t('Body fat by Jackson & Pollock 7 skinfolds and Siri equation. Basal metabolic rate by Mifflin-St Jeor. Estimates: compare assessments done by the same evaluator.')}</p>
                </>}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · Private personal training · Strength &amp; performance
                </footer>
            </article>
            <style>{`
                .ar-top{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 18px}
                .ar-top>div{border:1px solid #eadbb8;background:#fbf6e9;border-radius:10px;padding:8px 10px;text-align:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .ar-top>div.ar-hl{border-color:${GOLD};background:#f6e7c3}
                .ar-label{font-size:11px;color:#525252;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
                .ar-value{font-size:20px;font-weight:800;color:#171717;line-height:1.3}
                .ar-value span{font-size:12px;font-weight:600;color:#525252}
                .ar-cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}
                .ar-idx{color:${GOLD};font-weight:700;width:22px}
                .ar-muted{color:#737373!important}
                .ar-notes{font-size:13px;color:#262626;white-space:pre-wrap}
                .report-block{margin-bottom:18px;break-inside:avoid}
                .report-block h2,.report-message h2{font-size:14px;font-weight:700;color:#171717;border-inline-start:4px solid ${GOLD};padding:4px 10px;background:#fbf6e9;margin-bottom:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .report-table{width:100%;border-collapse:collapse;font-size:12px}
                .report-table th{text-align:start;font-size:10px;color:#737373;font-weight:600;border-bottom:1px solid #d4d4d4;padding:5px}
                .report-table td{border-bottom:1px solid #e5e5e5;padding:5px;color:#262626;vertical-align:middle}
                .report-num{white-space:nowrap}
                .report-up{color:#15803d;font-weight:700;font-size:11px}
                .report-down{color:#b45309;font-weight:700;font-size:11px}
                .report-small{font-size:11px;color:#737373}
                .report-message{border:1px solid ${GOLD_LIGHT};border-radius:10px;padding:12px;margin-top:8px;break-inside:avoid}
                .report-message p{font-size:14px;color:#262626;white-space:pre-wrap;margin-top:6px}
                .report-empty{color:#737373;font-size:14px;margin:12px 0}
                @media (max-width:640px){.ar-top{grid-template-columns:repeat(2,1fr)}.ar-cols{grid-template-columns:1fr}.print-sheet{padding:20px 16px}}
            `}</style>
        </div>
    );
}
