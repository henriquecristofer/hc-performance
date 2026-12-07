'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { dateKey } from './TrainingCalendar';

type Better = 'up' | 'down' | null;
type Field = { key: MetricKey; label: string; unit: string; step: string; better: Better; group: 'main' | 'more' | 'segment' };

const FIELDS = [
    { key: 'weight_kg', label: 'Weight', unit: 'kg', step: '0.1', better: null, group: 'main' },
    { key: 'skeletal_muscle_kg', label: 'Skeletal muscle mass', unit: 'kg', step: '0.1', better: 'up', group: 'main' },
    { key: 'body_fat_kg', label: 'Body fat mass', unit: 'kg', step: '0.1', better: 'down', group: 'main' },
    { key: 'body_fat_pct', label: 'Body fat', unit: '%', step: '0.1', better: 'down', group: 'main' },
    { key: 'visceral_fat_level', label: 'Visceral fat level', unit: '', step: '1', better: 'down', group: 'main' },
    { key: 'inbody_score', label: 'InBody score', unit: 'pts', step: '1', better: 'up', group: 'main' },
    { key: 'bmi', label: 'BMI', unit: '', step: '0.1', better: null, group: 'more' },
    { key: 'fat_free_mass_kg', label: 'Fat-free mass', unit: 'kg', step: '0.1', better: 'up', group: 'more' },
    { key: 'total_body_water_l', label: 'Total body water', unit: 'L', step: '0.1', better: null, group: 'more' },
    { key: 'protein_kg', label: 'Protein', unit: 'kg', step: '0.1', better: 'up', group: 'more' },
    { key: 'minerals_kg', label: 'Minerals', unit: 'kg', step: '0.01', better: null, group: 'more' },
    { key: 'bmr_kcal', label: 'Basal metabolic rate', unit: 'kcal', step: '1', better: null, group: 'more' },
    { key: 'waist_hip_ratio', label: 'Waist-hip ratio', unit: '', step: '0.01', better: 'down', group: 'more' },
    { key: 'lean_right_arm_kg', label: 'Right arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment' },
    { key: 'lean_left_arm_kg', label: 'Left arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment' },
    { key: 'lean_trunk_kg', label: 'Trunk', unit: 'kg', step: '0.1', better: 'up', group: 'segment' },
    { key: 'lean_right_leg_kg', label: 'Right leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment' },
    { key: 'lean_left_leg_kg', label: 'Left leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment' }
] as const satisfies readonly { key: string; label: string; unit: string; step: string; better: Better; group: string }[];

type MetricKey = typeof FIELDS[number]['key'];
type Assessment = { id: string; measured_on: string; notes: string | null; report_path: string | null } & Record<MetricKey, number | null>;

const FIELD_LIST: readonly Field[] = FIELDS;
const fieldOf = (key: MetricKey) => FIELD_LIST.find(f => f.key === key)!;
const columns = ['id', 'measured_on', 'notes', 'report_path', ...FIELDS.map(f => f.key)].join(',');
const CHART_METRICS: MetricKey[] = ['weight_kg', 'skeletal_muscle_kg', 'body_fat_pct', 'body_fat_kg', 'visceral_fat_level', 'inbody_score'];

function fmt(value: number | null | undefined, key: MetricKey) {
    if (value === null || value === undefined) return '—';
    const f = fieldOf(key);
    const decimals = f.step === '1' ? 0 : f.step === '0.01' ? 2 : 1;
    return `${Number(value).toFixed(decimals)}${f.unit ? ` ${f.unit}` : ''}`;
}
function fmtDate(key: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', opts);
}

/** Change between two values, with an arrow and whether it is an improvement. */
function Delta({ from, to, metric }: { from: number | null; to: number | null; metric: MetricKey }) {
    if (from === null || to === null) return <span className="text-slate-500">—</span>;
    const diff = Number(to) - Number(from);
    const f = fieldOf(metric);
    const decimals = f.step === '1' ? 0 : f.step === '0.01' ? 2 : 1;
    if (Math.abs(diff) < Math.pow(10, -decimals) / 2) return <span className="text-slate-400">= no change</span>;
    const good = f.better === null ? null : (diff > 0) === (f.better === 'up');
    const tone = good === null ? 'text-slate-300' : good ? 'text-emerald-300' : 'text-amber-300';
    return <span className={tone}>{diff > 0 ? '▲ +' : '▼ '}{diff.toFixed(decimals)}{f.unit ? ` ${f.unit}` : ''}{good !== null && <span className="sr-only">{good ? ' (improved)' : ' (worse)'}</span>}</span>;
}

/** One metric over time: 2px line, markers, hover tooltip. */
function TrendChart({ points, metric }: { points: { date: string; value: number }[]; metric: MetricKey }) {
    const [hover, setHover] = useState<number | null>(null);
    const W = 640, H = 220, L = 48, R = 16, T = 16, B = 32;
    const values = points.map(p => p.value);
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.15;
    min -= pad; max += pad;
    const x = (i: number) => points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1);
    const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
    const ticks = [0, 0.5, 1].map(t => min + t * (max - min));
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');

    function onMove(e: React.PointerEvent<SVGSVGElement>) {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * W;
        let best = 0;
        points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
        setHover(best);
    }

    const h = hover !== null ? points[hover] : null;
    return <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" role="img"
            aria-label={`${fieldOf(metric).label} over time`}
            onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
            {ticks.map((t, i) => <g key={i}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#1e293b" strokeWidth="1" />
                <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{t.toFixed(1)}</text>
            </g>)}
            {points.map((p, i) => (i === 0 || i === points.length - 1 || points.length <= 6) &&
                <text key={p.date} x={x(i)} y={H - 10} textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fontSize="11" fill="#94a3b8">{fmtDate(p.date, { day: 'numeric', month: 'short' })}</text>)}
            {h && <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />}
            <path d={path} fill="none" stroke="#5eead4" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4.5} fill="#5eead4" stroke="#0f172a" strokeWidth="2" />)}
        </svg>
        {h && <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-lg"
            style={{ left: `${(x(hover!) / W) * 100}%`, transform: `translateX(${hover! > points.length / 2 ? '-105%' : '5%'})` }}>
            <p className="text-slate-400">{fmtDate(h.date)}</p>
            <p className="text-sm font-semibold text-slate-100">{fmt(h.value, metric)}</p>
        </div>}
    </div>;
}

type FormState = { id: string | null; measured_on: string; notes: string } & Record<MetricKey, string>;
const emptyForm = (): FormState => ({
    id: null, measured_on: dateKey(new Date()), notes: '',
    ...Object.fromEntries(FIELDS.map(f => [f.key, ''])) as Record<MetricKey, string>
});

export default function BodyAssessments({ clientId, canEdit, clientName = '' }: { clientId: string; canEdit: boolean; clientName?: string }) {
    const [rows, setRows] = useState<Assessment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState<FormState | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [metric, setMetric] = useState<MetricKey>('weight_kg');
    const [baselineId, setBaselineId] = useState('');

    async function load() {
        setLoading(true);
        const { data, error: e } = await supabase().from('body_assessments').select(columns)
            .eq('client_id', clientId).order('measured_on', { ascending: false }).order('created_at', { ascending: false });
        if (e) setError(e.message.includes('body_assessments') ? 'InBody is not set up yet: run migration 007 in Supabase.' : e.message);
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
        setMessage(''); setError(''); setFile(null);
        if (!row) { setForm(emptyForm()); return; }
        setForm({
            id: row.id, measured_on: row.measured_on, notes: row.notes || '',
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
                if (!Number.isFinite(n) || n < 0) throw new Error(`${f.label}: invalid number`);
                values[f.key] = f.step === '1' && f.key !== 'visceral_fat_level' ? Math.round(n) : n;
            }
            // Fill body fat % from fat mass and weight when the sheet value was skipped.
            if (values.body_fat_pct === null && values.body_fat_kg && values.weight_kg) {
                values.body_fat_pct = Math.round((values.body_fat_kg / values.weight_kg) * 1000) / 10;
            }
            if (!Object.values(values).some(v => v !== null)) throw new Error('Enter at least one value.');

            const db = supabase();
            let reportPath: string | undefined;
            if (file) {
                if (file.size > 10 * 1024 * 1024) throw new Error('File is larger than 10 MB.');
                const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
                reportPath = `${clientId}/${form.measured_on}-${crypto.randomUUID()}.${ext}`;
                const up = await db.storage.from('inbody').upload(reportPath, file, { contentType: file.type || undefined });
                if (up.error) throw up.error;
            }
            const payload = {
                ...values,
                measured_on: form.measured_on,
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
            setMessage(form.id ? 'Assessment updated.' : 'Assessment saved.');
            await load();
        } catch (e) {
            setError((e as { message?: string } | null)?.message || 'Unable to save assessment');
        } finally {
            setSaving(false);
        }
    }

    async function remove(row: Assessment) {
        if (!window.confirm(`Delete the assessment from ${fmtDate(row.measured_on)}?`)) return;
        const db = supabase();
        const { error: e } = await db.from('body_assessments').delete().eq('id', row.id);
        if (e) { setError(e.message); return; }
        if (row.report_path) await db.storage.from('inbody').remove([row.report_path]);
        if (baselineId === row.id) setBaselineId('');
        setMessage('Assessment deleted.');
        await load();
    }

    async function openSheet(path: string) {
        // Open the tab first so browsers do not block it as a pop-up.
        const tab = window.open('', '_blank');
        const { data, error: e } = await supabase().storage.from('inbody').createSignedUrl(path, 600);
        if (e || !data) { tab?.close(); setError(e?.message || 'Unable to open file'); return; }
        if (tab) tab.location.href = data.signedUrl; else window.location.href = data.signedUrl;
    }

    const input = (f: Field) => <div key={f.key}>
        <label className="label">{f.label}{f.unit && <span className="text-slate-500"> ({f.unit})</span>}</label>
        <input type="number" inputMode="decimal" step={f.step} min="0" value={form![f.key]}
            onChange={e => setForm(old => old && { ...old, [f.key]: e.target.value })} />
    </div>;

    const editor = form && <section className="card space-y-5 border-teal-500/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">{form.id ? 'Edit assessment' : `New InBody assessment${clientName ? ` · ${clientName}` : ''}`}</h2>
            <button className="text-sm text-slate-400 underline" onClick={() => setForm(null)}>Cancel</button>
        </div>
        <p className="muted text-sm">Copy the values from the InBody sheet. Leave blank anything the machine did not measure.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className="label">Test date</label><input type="date" value={form.measured_on} max={dateKey(new Date())} onChange={e => setForm(old => old && { ...old, measured_on: e.target.value })} /></div>
            {FIELD_LIST.filter(f => f.group === 'main').map(input)}
        </div>
        <details>
            <summary className="cursor-pointer text-sm font-semibold text-teal-300">More values (BMI, water, protein, BMR...)</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FIELD_LIST.filter(f => f.group === 'more').map(input)}</div>
        </details>
        <details>
            <summary className="cursor-pointer text-sm font-semibold text-teal-300">Segmental lean mass (arms, trunk, legs)</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FIELD_LIST.filter(f => f.group === 'segment').map(input)}</div>
        </details>
        <div><label className="label">Notes</label><textarea rows={3} maxLength={5000} placeholder="Context: time of day, hydration, goals for the next test..." value={form.notes} onChange={e => setForm(old => old && { ...old, notes: e.target.value })} /></div>
        <div>
            <label className="label">Photo or PDF of the sheet (optional)</label>
            <input type="file" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
            {form.id && rows.find(r => r.id === form.id)?.report_path && !file && <p className="mt-1 text-xs text-slate-400">A file is already attached. Choosing a new one replaces it.</p>}
        </div>
        <button className="btn w-full sm:w-auto" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save assessment'}</button>
    </section>;

    if (loading) return <p className="muted">Loading assessments...</p>;

    return <div className="space-y-5">
        {error && <div role="alert" className="card text-amber-200">{error}</div>}
        {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}

        {canEdit && !form && <button className="btn" onClick={() => openForm()}>+ Add InBody assessment</button>}
        {editor}

        {!rows.length && !form && <section className="card">
            <h2 className="text-xl font-bold">No assessments yet</h2>
            <p className="muted mt-2">{canEdit ? 'Add the first InBody test to start tracking body composition.' : 'Your coach has not added an InBody assessment yet.'}</p>
        </section>}

        {latest && <>
            <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <h2 className="text-lg font-bold">Latest · {fmtDate(latest.measured_on)}</h2>
                    {rows.length > 1 && <label className="text-sm text-slate-400 flex items-center gap-2">Compare with
                        <select className="!w-auto" value={baseline?.id || ''} onChange={e => setBaselineId(e.target.value)}>
                            {rows.slice(1).map(r => <option key={r.id} value={r.id}>{fmtDate(r.measured_on)}</option>)}
                        </select>
                    </label>}
                </div>
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
                    {FIELD_LIST.filter(f => f.group === 'main').map(f => <div key={f.key} className="card !p-4">
                        <p className="text-xs text-slate-400">{f.label}</p>
                        <p className="mt-1 text-2xl font-bold">{fmt(latest[f.key], f.key)}</p>
                        {baseline && <p className="mt-1 text-xs"><Delta from={baseline[f.key]} to={latest[f.key]} metric={f.key} /> <span className="text-slate-500">since {fmtDate(baseline.measured_on, { day: 'numeric', month: 'short' })}</span></p>}
                    </div>)}
                </div>
            </section>

            {rows.length > 1 && <section className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">{fieldOf(metric).label} over time</h2>
                    <select className="!w-auto" value={metric} onChange={e => setMetric(e.target.value as MetricKey)} aria-label="Metric">
                        {CHART_METRICS.map(k => <option key={k} value={k}>{fieldOf(k).label}</option>)}
                    </select>
                </div>
                {chartPoints.length >= 2
                    ? <TrendChart key={metric} points={chartPoints} metric={metric} />
                    : <p className="muted text-sm">Needs at least two tests with this value.</p>}
            </section>}

            {baseline && <section className="card overflow-x-auto">
                <h2 className="text-lg font-bold mb-3">Full comparison</h2>
                <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-400">
                        <th className="py-2 pr-3 font-medium">Metric</th>
                        <th className="py-2 pr-3 font-medium">{fmtDate(baseline.measured_on)}</th>
                        <th className="py-2 pr-3 font-medium">{fmtDate(latest.measured_on)}</th>
                        <th className="py-2 font-medium">Change</th>
                    </tr></thead>
                    <tbody>
                        {FIELD_LIST.filter(f => latest[f.key] !== null || baseline[f.key] !== null).map(f => <tr key={f.key} className="border-t border-slate-800">
                            <td className="py-2 pr-3 text-slate-300">{f.group === 'segment' ? `Lean · ${f.label}` : f.label}</td>
                            <td className="py-2 pr-3">{fmt(baseline[f.key], f.key)}</td>
                            <td className="py-2 pr-3 font-semibold">{fmt(latest[f.key], f.key)}</td>
                            <td className="py-2"><Delta from={baseline[f.key]} to={latest[f.key]} metric={f.key} /></td>
                        </tr>)}
                    </tbody>
                </table>
            </section>}

            <section className="card space-y-2">
                <h2 className="text-lg font-bold">History</h2>
                {rows.map(r => <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3 first-of-type:border-0">
                    <div>
                        <p className="font-semibold">{fmtDate(r.measured_on)}</p>
                        <p className="text-sm text-slate-400">{fmt(r.weight_kg, 'weight_kg')} · Muscle {fmt(r.skeletal_muscle_kg, 'skeletal_muscle_kg')} · Fat {fmt(r.body_fat_pct, 'body_fat_pct')}</p>
                        {r.notes && <p className="mt-1 text-sm text-slate-300 whitespace-pre-wrap">{r.notes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {r.report_path && <button className="btn2 text-sm" onClick={() => void openSheet(r.report_path!)}>View sheet</button>}
                        {canEdit && <button className="btn2 text-sm" onClick={() => { openForm(r); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>}
                        {canEdit && <button className="btn2 text-sm text-red-300" onClick={() => void remove(r)}>Delete</button>}
                    </div>
                </div>)}
            </section>
        </>}
    </div>;
}
