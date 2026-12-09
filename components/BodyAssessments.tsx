'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { dateKey } from './TrainingCalendar';
import InbodyInsights from './InbodyInsights';
import { authHeaders } from '@/lib/apiAuth';
import { toBase64ForAi } from '@/lib/aiFile';
import { useT } from '@/lib/i18n';
import { INBODY_FIELDS as FIELDS, FIELD_LIST, type InbodyField as Field, type MetricKey, type Sex, type InbodyReading, musclePct, decimalsOf, SHEET_SECTIONS } from '@/lib/inbody';

type Assessment = { id: string; measured_on: string; notes: string | null; report_path: string | null; sex: Sex | null; created_by: string | null } & Record<MetricKey, number | null>;

const fieldOf = (key: MetricKey) => FIELD_LIST.find(f => f.key === key)!;
/** The values the coach needs most (nutrition and progress). The rest of the sheet is optional. */
const ESSENTIAL: MetricKey[] = ['age_years', 'height_cm', 'weight_kg', 'body_fat_pct', 'body_fat_kg', 'skeletal_muscle_kg', 'fat_free_mass_kg', 'bmr_kcal', 'visceral_fat_area_cm2', 'inbody_score'];
const columns = ['id', 'measured_on', 'notes', 'report_path', 'sex', 'created_by', ...FIELDS.map(f => f.key)].join(',');

/** Shrinks a photo so the upload to the AI stays small (max 2000 px, JPEG). */
const CHART_METRICS: MetricKey[] = ['weight_kg', 'skeletal_muscle_kg', 'body_fat_pct', 'body_fat_kg', 'fat_free_mass_kg', 'bmr_kcal', 'visceral_fat_area_cm2', 'visceral_fat_level', 'inbody_score'];

function fmt(value: number | null | undefined, key: MetricKey) {
    if (value === null || value === undefined) return '—';
    const f = fieldOf(key);
    const decimals = decimalsOf(f);
    return `${Number(value).toFixed(decimals)}${f.unit ? ` ${f.unit}` : ''}`;
}
// Set by BodyAssessments on every render, so dates follow the chosen language.
let dateLocale = 'en-US';
function fmtDate(key: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(dateLocale, opts);
}

/** Change between two values, with an arrow and whether it is an improvement. */
function Delta({ from, to, metric }: { from: number | null; to: number | null; metric: MetricKey }) {
    const { t } = useT();
    if (from === null || to === null) return <span className="text-slate-500">—</span>;
    const diff = Number(to) - Number(from);
    const f = fieldOf(metric);
    const decimals = decimalsOf(f);
    if (Math.abs(diff) < Math.pow(10, -decimals) / 2) return <span className="text-slate-400">= {t('no change')}</span>;
    const good = f.better === null ? null : (diff > 0) === (f.better === 'up');
    const tone = good === null ? 'text-slate-300' : good ? 'text-emerald-300' : 'text-amber-300';
    return <span className={tone}>{diff > 0 ? '▲ +' : '▼ '}{diff.toFixed(decimals)}{f.unit ? ` ${f.unit}` : ''}{good !== null && <span className="sr-only">{good ? ` (${t('improved')})` : ` (${t('worse')})`}</span>}</span>;
}

/** One metric over time: 2px line, markers, hover tooltip. */
function TrendChart({ points, metric }: { points: { date: string; value: number }[]; metric: MetricKey }) {
    const { t } = useT();
    const [hover, setHover] = useState<number | null>(null);
    const W = 640, H = 220, L = 48, R = 16, T = 16, B = 32;
    const values = points.map(p => p.value);
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.15;
    min -= pad; max += pad;
    const x = (i: number) => points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1);
    const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
    const ticks = [0, 0.5, 1].map(f => min + f * (max - min));
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');

    function onMove(e: React.PointerEvent<SVGSVGElement>) {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * W;
        let best = 0;
        points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
        setHover(best);
    }

    const h = hover !== null ? points[hover] : null;
    return <div className="relative" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" role="img"
            aria-label={t('{metric} over time', { metric: t(fieldOf(metric).label) })}
            onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
            {ticks.map((tick, i) => <g key={i}>
                <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} className="stroke-slate-800" strokeWidth="1" />
                <text x={L - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" className="fill-slate-400">{tick.toFixed(1)}</text>
            </g>)}
            {points.map((p, i) => (i === 0 || i === points.length - 1 || points.length <= 6) &&
                <text key={p.date} x={x(i)} y={H - 10} textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fontSize="11" className="fill-slate-400">{fmtDate(p.date, { day: 'numeric', month: 'short' })}</text>)}
            {h && <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} className="stroke-slate-600" strokeWidth="1" strokeDasharray="3 3" />}
            <path d={path} fill="none" stroke="#e5c06a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4.5} fill="#e5c06a" className="stroke-slate-900" strokeWidth="2" />)}
        </svg>
        {h && <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-lg"
            style={{ left: `${(x(hover!) / W) * 100}%`, transform: `translateX(${hover! > points.length / 2 ? '-105%' : '5%'})` }}>
            <p className="text-slate-400">{fmtDate(h.date)}</p>
            <p className="text-sm font-semibold text-slate-100">{fmt(h.value, metric)}</p>
        </div>}
    </div>;
}

type FormState = { id: string | null; measured_on: string; notes: string; sex: Sex | '' } & Record<MetricKey, string>;
const emptyForm = (): FormState => ({
    id: null, measured_on: dateKey(new Date()), notes: '', sex: '',
    ...Object.fromEntries(FIELDS.map(f => [f.key, ''])) as Record<MetricKey, string>
});

export default function BodyAssessments({ clientId, canEdit, clientName = '' }: { clientId: string; canEdit: boolean; clientName?: string }) {
    // canEdit = the coach. A client can add their own tests and edit/delete the ones they added.
    const canChange = (r: Assessment) => canEdit || r.created_by === clientId;
    const { t, lang, locale } = useT();
    dateLocale = locale;
    const [rows, setRows] = useState<Assessment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState<FormState | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [metric, setMetric] = useState<MetricKey>('weight_kg');
    const [baselineId, setBaselineId] = useState('');
    const [reading, setReading] = useState(false);
    const [readNotes, setReadNotes] = useState<string[]>([]);
    // AI reading and AI analysis: HC Performance (administrator) only. Other coaches type the values.
    const [aiAllowed, setAiAllowed] = useState(false);
    useEffect(() => {
        if (!canEdit) return;
        void supabase().rpc('is_admin').then(({ data }) => setAiAllowed(data === true));
    }, [canEdit]);

    async function load() {
        setLoading(true);
        const { data, error: e } = await supabase().from('body_assessments').select(columns)
            .eq('client_id', clientId).order('measured_on', { ascending: false }).order('created_at', { ascending: false });
        if (e) setError(e.message.includes('body_assessments') ? t('InBody is not set up yet. Ask your coach.') : e.message);
        else setRows((data || []) as unknown as Assessment[]);
        setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, [clientId]);

    const latest = rows[0] || null;
    const baseline = rows.find(r => r.id === baselineId) || rows[1] || null;
    const chartPoints = useMemo(() => [...rows].reverse()
        .filter(r => r[metric] !== null)
        .map(r => ({ date: r.measured_on, value: Number(r[metric]) })), [rows, metric]);

    function openForm(row?: Assessment) {
        setMessage(''); setError(''); setFile(null); setReadNotes([]);
        if (!row) {
            // Height and sex rarely change: start from the last test.
            const base = emptyForm();
            if (latest?.height_cm) base.height_cm = String(latest.height_cm);
            if (latest?.sex) base.sex = latest.sex;
            setForm(base);
            return;
        }
        setForm({
            id: row.id, measured_on: row.measured_on, notes: row.notes || '', sex: row.sex || '',
            ...Object.fromEntries(FIELDS.map(f => [f.key, row[f.key] === null ? '' : String(row[f.key])])) as Record<MetricKey, string>
        });
    }

    async function save() {
        if (!form) return;
        setSaving(true); setError('');
        try {
            const values: Record<string, number | null> = {};
            for (const f of FIELDS) {
                const raw = form[f.key].trim().replace(',', '.');
                if (!raw) { values[f.key] = null; continue; }
                const n = Number(raw);
                if (!Number.isFinite(n) || n < f.min || n > f.max) throw new Error(`${t(f.label)}${f.group === 'segment' ? ` (${f.unit})` : ''}: ${t('invalid number')} (${f.min} - ${f.max})`);
                values[f.key] = f.step === '1' && f.key !== 'visceral_fat_level' ? Math.round(n) : n;
            }
            // Fill body fat % from fat mass and weight when the sheet value was skipped.
            if (values.body_fat_pct === null && values.body_fat_kg && values.weight_kg) {
                values.body_fat_pct = Math.round((values.body_fat_kg / values.weight_kg) * 1000) / 10;
            }
            // ...and the other way round, plus BMI. Lean mass is never estimated: the coach types it from the sheet.
            const r1 = (n: number) => Math.round(n * 10) / 10;
            if (values.body_fat_kg === null && values.body_fat_pct && values.weight_kg) values.body_fat_kg = r1(values.weight_kg * values.body_fat_pct / 100);
            if (values.bmi === null && values.weight_kg && values.height_cm) values.bmi = r1(values.weight_kg / Math.pow(values.height_cm / 100, 2));
            if (!Object.values(values).some(v => v !== null)) throw new Error(t('Enter at least one value.'));

            const db = supabase();
            let reportPath: string | undefined;
            if (file) {
                if (file.size > 10 * 1024 * 1024) throw new Error(t('File is larger than 10 MB.'));
                const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
                reportPath = `${clientId}/${form.measured_on}-${crypto.randomUUID()}.${ext}`;
                const up = await db.storage.from('inbody').upload(reportPath, file, { contentType: file.type || undefined });
                if (up.error) throw up.error;
            }
            const payload = {
                ...values,
                measured_on: form.measured_on,
                sex: form.sex || null,
                notes: form.notes.trim() || null,
                ...(reportPath ? { report_path: reportPath } : {})
            };
            const previousPath = form.id ? rows.find(r => r.id === form.id)?.report_path : null;
            const { error: e } = form.id
                ? await db.from('body_assessments').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', form.id)
                : await db.from('body_assessments').insert({ ...payload, client_id: clientId });
            if (e) {
                if (reportPath) await db.storage.from('inbody').remove([reportPath]);
                throw e;
            }
            if (reportPath && previousPath) await db.storage.from('inbody').remove([previousPath]);
            setForm(null); setFile(null);
            setMessage(form.id ? t('Assessment updated.') : t('Assessment saved.'));
            await load();
        } catch (e) {
            setError((e as { message?: string } | null)?.message || t('Unable to save assessment'));
        } finally {
            setSaving(false);
        }
    }

    /** Sends the sheet photo to the AI and fills the form with what it read. */
    async function readSheet(picked: File) {
        setReading(true); setError(''); setReadNotes([]);
        setFile(picked); // the same photo is attached to the assessment
        try {
            const payload = await toBase64ForAi(picked);
            const res = await fetch('/api/inbody/read', {
                method: 'POST', headers: await authHeaders(),
                body: JSON.stringify({ clientId, lang, ...payload })
            });
            const result = await res.json().catch(() => ({ error: t('The AI did not answer. Try again.') })) as InbodyReading & { error?: string };
            if (!res.ok || result.error) throw new Error(result.error ? t(result.error) : t('Unable to read the sheet.'));
            const filled = Object.keys(result.values).length;
            setForm(old => {
                if (!old) return old;
                const next = { ...old };
                for (const [key, value] of Object.entries(result.values)) next[key as MetricKey] = String(value);
                if (result.measured_on && result.measured_on <= dateKey(new Date())) next.measured_on = result.measured_on;
                if (result.sex) next.sex = result.sex;
                return next;
            });
            setReadNotes([t('{count} values filled from the photo. Check them before saving.', { count: filled }), ...result.warnings]);
        } catch (e) {
            setError((e as { message?: string } | null)?.message || t('Unable to read the sheet.'));
        } finally {
            setReading(false);
        }
    }

    async function remove(row: Assessment) {
        if (!window.confirm(t('Delete the assessment from {date}?', { date: fmtDate(row.measured_on) }))) return;
        const db = supabase();
        const { error: e } = await db.from('body_assessments').delete().eq('id', row.id);
        if (e) { setError(e.message); return; }
        if (row.report_path) await db.storage.from('inbody').remove([row.report_path]);
        if (baselineId === row.id) setBaselineId('');
        setMessage(t('Assessment deleted.'));
        await load();
    }

    async function openSheet(path: string) {
        // Open the tab first so browsers do not block it as a pop-up.
        const tab = window.open('', '_blank');
        const { data, error: e } = await supabase().storage.from('inbody').createSignedUrl(path, 600);
        if (e || !data) { tab?.close(); setError(e?.message || t('Unable to open file')); return; }
        if (tab) tab.location.href = data.signedUrl; else window.location.href = data.signedUrl;
    }

    const input = (f: Field) => <div key={f.key}>
        <label className="label">{t(f.label)}{f.unit && <span className="text-slate-500"> ({f.unit})</span>}</label>
        <input type="number" inputMode="decimal" step={f.step} min={f.min} max={f.max} placeholder={f.ex ? `${t('e.g.')} ${f.ex}` : ''} value={form![f.key]}
            onChange={e => setForm(old => old && { ...old, [f.key]: e.target.value })} />
    </div>;

    const editor = form && <section className="card space-y-5 border-teal-500/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">{form.id ? t('Edit assessment') : `${t('New InBody assessment')}${clientName ? ` · ${clientName}` : ''}`}</h2>
            <button className="text-sm text-slate-400 underline" onClick={() => setForm(null)}>{t('Cancel')}</button>
        </div>
        {canEdit && aiAllowed && <div className="rounded-xl border border-teal-500/30 bg-teal-400/5 p-4 space-y-2">
            <label className={`btn inline-flex cursor-pointer items-center gap-2 ${reading ? 'pointer-events-none opacity-60' : ''}`}>
                {reading ? t('Reading the sheet...') : `📷 ${t('Read sheet from photo (AI)')}`}
                <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={reading}
                    onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readSheet(f); }} />
            </label>
            <p className="text-xs text-slate-400">{t('Take a straight, well-lit photo of the whole sheet. The AI fills in the values below; always check them before saving.')}</p>
            {readNotes.length > 0 && <ul className="list-disc ps-5 text-sm text-amber-200 space-y-0.5">{readNotes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
        </div>}
        <p className="muted text-sm">{aiAllowed ? t('Or type the values from the InBody sheet. Leave blank anything the machine did not measure.') : t('Type the values from the InBody sheet. Leave blank anything the machine did not measure.')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className="label">{t('Test date')}</label><input type="date" value={form.measured_on} max={dateKey(new Date())} onChange={e => setForm(old => old && { ...old, measured_on: e.target.value })} /></div>
            <div><label className="label">{t('Sex')}</label>
                <select value={form.sex} onChange={e => setForm(old => old && { ...old, sex: e.target.value as Sex | '' })}>
                    <option value="">{t('Not set')}</option><option value="female">{t('Female')}</option><option value="male">{t('Male')}</option>
                </select>
            </div>
            {ESSENTIAL.map(k => input(fieldOf(k)))}
            {(() => {
                const pct = musclePct(Number(form.skeletal_muscle_kg.replace(',', '.')) || null, Number(form.weight_kg.replace(',', '.')) || null);
                return <div><p className="label">{t('Muscle mass (%)')}</p>
                    <p className="rounded-xl border border-slate-700 px-3 py-2.5 text-slate-300">{pct !== null ? `${pct} %` : '—'}</p></div>;
            })()}
        </div>
        <details key={form.id || 'new'} open={FIELD_LIST.some(f => !ESSENTIAL.includes(f.key) && form[f.key] !== '')} className="rounded-xl border border-slate-700 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-teal-300">📋 {t('Full sheet (all other values, optional)')}</summary>
            <div className="mt-3 space-y-3">
                <p className="text-xs text-slate-400">{t('The fields follow the order of the InBody sheet, section by section (titles in English, as printed). The grey numbers are from an example sheet, to show what goes in each field.')}</p>
                {SHEET_SECTIONS.filter(sec => FIELD_LIST.some(f => f.section === sec.id && !ESSENTIAL.includes(f.key))).map(sec => <fieldset key={sec.id} className="space-y-3 rounded-xl border border-slate-700 p-3">
                    <legend className="px-1 text-sm font-semibold text-teal-300">{sec.title}{t(sec.title) !== sec.title && <span className="font-normal text-slate-400"> · {t(sec.title)}</span>}</legend>
                    {sec.id === 'segment'
                        ? <div className="space-y-2">
                            {FIELD_LIST.filter(f => f.section === 'segment' && f.unit === 'kg').map(f => {
                                const pct = FIELD_LIST.find(x => x.key === f.key.replace('_kg', '_pct'))!;
                                return <div key={f.key} className="grid grid-cols-[6rem_1fr_1fr] items-center gap-2">
                                    <span className="text-sm text-slate-300">{t(f.label)}</span>
                                    <input type="number" inputMode="decimal" step={f.step} min={f.min} max={f.max} aria-label={`${t(f.label)} (kg)`} placeholder={`kg · ${t('e.g.')} ${f.ex}`} value={form[f.key]} onChange={e => setForm(old => old && { ...old, [f.key]: e.target.value })} />
                                    <input type="number" inputMode="decimal" step={pct.step} min={pct.min} max={pct.max} aria-label={`${t(f.label)} (%)`} placeholder={`% · ${t('e.g.')} ${pct.ex}`} value={form[pct.key]} onChange={e => setForm(old => old && { ...old, [pct.key]: e.target.value })} />
                                </div>;
                            })}
                            <p className="text-xs text-slate-400">{t('Top line of each bar = kg; bottom line = %.')}</p>
                        </div>
                        : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FIELD_LIST.filter(f => f.section === sec.id && !ESSENTIAL.includes(f.key)).map(input)}</div>}
                </fieldset>)}
            </div>
        </details>
        <p className="text-xs text-slate-400">{t('Calculated automatically when left blank: muscle %, fat in kg or % and BMI. Lean mass is typed by you (it is not estimated). These values fill in the nutrition calculator.')}</p>
        <div><label className="label">{t('Notes')}</label><textarea rows={3} maxLength={5000} placeholder={t('Context: time of day, hydration, goals for the next test...')} value={form.notes} onChange={e => setForm(old => old && { ...old, notes: e.target.value })} /></div>
        <div>
            <label className="label">{t('Photo or PDF of the sheet (optional)')}</label>
            <input type="file" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
            {file && <p className="mt-1 text-xs text-teal-300">{t('Attached')}: {file.name}</p>}
            {form.id && rows.find(r => r.id === form.id)?.report_path && !file && <p className="mt-1 text-xs text-slate-400">{t('A file is already attached. Choosing a new one replaces it.')}</p>}
        </div>
        <button className="btn w-full sm:w-auto" onClick={save} disabled={saving || reading}>{saving ? t('Saving...') : t('Save assessment')}</button>
    </section>;

    if (loading) return <p className="muted">{t('Loading...')}</p>;

    return <div className="space-y-5">
        {error && <div role="alert" className="card text-amber-200">{error}</div>}
        {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}

        {!form && <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => openForm()}>+ {t('Add InBody assessment')}</button>
            {rows.length > 0 && <a className="btn2 inline-flex items-center gap-2" href={`/inbody-report${canEdit ? `?client=${clientId}` : ''}`} target="_blank" rel="noopener">📄 {t('InBody report')}</a>}
        </div>}
        {editor}

        {canEdit && aiAllowed && latest && !form && <InbodyInsights clientId={clientId} latestAssessmentId={latest.id} />}

        {!rows.length && !form && <section className="card">
            <h2 className="text-xl font-bold">{t('No assessments yet')}</h2>
            <p className="muted mt-2">{canEdit ? t('Add the first InBody test to start tracking body composition.') : t('Did you do an InBody test? Tap "Add InBody assessment", attach the photo of the sheet and copy the values.')}</p>
        </section>}

        {latest && <>
            <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <h2 className="text-lg font-bold">{t('Latest')} · {fmtDate(latest.measured_on)}</h2>
                    {rows.length > 1 && <label className="text-sm text-slate-400 flex items-center gap-2">{t('Compare with')}
                        <select className="!w-auto" value={baseline?.id || ''} onChange={e => setBaselineId(e.target.value)}>
                            {rows.slice(1).map(r => <option key={r.id} value={r.id}>{fmtDate(r.measured_on)}</option>)}
                        </select>
                    </label>}
                </div>
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
                    {FIELD_LIST.filter(f => f.group === 'main' && latest[f.key] !== null).map(f => <div key={f.key} className="card !p-4">
                        <p className="text-xs text-slate-400">{t(f.label)}</p>
                        <p className="mt-1 text-2xl font-bold">{fmt(latest[f.key], f.key)}</p>
                        {baseline && <p className="mt-1 text-xs"><Delta from={baseline[f.key]} to={latest[f.key]} metric={f.key} /> <span className="text-slate-500">{t('since {date}', { date: fmtDate(baseline.measured_on, { day: 'numeric', month: 'short' }) })}</span></p>}
                    </div>)}
                    {musclePct(latest.skeletal_muscle_kg, latest.weight_kg) !== null && <div className="card !p-4">
                        <p className="text-xs text-slate-400">{t('Muscle mass (%)')}</p>
                        <p className="mt-1 text-2xl font-bold">{musclePct(latest.skeletal_muscle_kg, latest.weight_kg)} %</p>
                    </div>}
                </div>
            </section>

            {rows.length > 1 && <section className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">{t('{metric} over time', { metric: t(fieldOf(metric).label) })}</h2>
                    <select className="!w-auto" value={metric} onChange={e => setMetric(e.target.value as MetricKey)} aria-label={t('Metric')}>
                        {CHART_METRICS.filter(k => k === metric || rows.some(r => r[k] !== null)).map(k => <option key={k} value={k}>{t(fieldOf(k).label)}</option>)}
                    </select>
                </div>
                {chartPoints.length >= 2
                    ? <TrendChart key={metric} points={chartPoints} metric={metric} />
                    : <p className="muted text-sm">{t('Needs at least two tests with this value.')}</p>}
            </section>}

            {baseline && <section className="card overflow-x-auto">
                <h2 className="text-lg font-bold mb-3">{t('Full comparison')}</h2>
                <table className="w-full text-sm">
                    <thead><tr className="text-start text-slate-400">
                        <th className="py-2 pe-3 font-medium">{t('Metric')}</th>
                        <th className="py-2 pe-3 font-medium">{fmtDate(baseline.measured_on)}</th>
                        <th className="py-2 pe-3 font-medium">{fmtDate(latest.measured_on)}</th>
                        <th className="py-2 font-medium">{t('Change')}</th>
                    </tr></thead>
                    <tbody>
                        {FIELD_LIST.filter(f => latest[f.key] !== null || baseline[f.key] !== null).map(f => <tr key={f.key} className="border-t border-slate-800">
                            <td className="py-2 pe-3 text-slate-300">{f.group === 'segment' ? `${t('Lean')} · ${t(f.label)}` : t(f.label)}</td>
                            <td className="py-2 pe-3">{fmt(baseline[f.key], f.key)}</td>
                            <td className="py-2 pe-3 font-semibold">{fmt(latest[f.key], f.key)}</td>
                            <td className="py-2"><Delta from={baseline[f.key]} to={latest[f.key]} metric={f.key} /></td>
                        </tr>)}
                    </tbody>
                </table>
            </section>}

            <section className="card space-y-2">
                <h2 className="text-lg font-bold">{t('History')}</h2>
                {rows.map(r => <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3 first-of-type:border-0">
                    <div>
                        <p className="font-semibold">{fmtDate(r.measured_on)}{canEdit && r.created_by === clientId && <span className="ms-2 rounded-full bg-slate-800 px-2 py-0.5 text-xs font-normal text-slate-300">📱 {t('Added by the client')}</span>}</p>
                        <p className="text-sm text-slate-400">{fmt(r.weight_kg, 'weight_kg')} · {t('Muscle')} {fmt(r.skeletal_muscle_kg, 'skeletal_muscle_kg')} · {t('Fat')} {fmt(r.body_fat_pct, 'body_fat_pct')}</p>
                        {r.notes && <p className="mt-1 text-sm text-slate-300 whitespace-pre-wrap">{r.notes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {r.report_path && <button className="btn2 text-sm" onClick={() => void openSheet(r.report_path!)}>{t('View sheet')}</button>}
                        {canChange(r) && <button className="btn2 text-sm" onClick={() => { openForm(r); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{t('Edit')}</button>}
                        {canChange(r) && <button className="btn2 text-sm text-red-300" onClick={() => void remove(r)}>{t('Delete')}</button>}
                    </div>
                </div>)}
            </section>
        </>}
    </div>;
}
