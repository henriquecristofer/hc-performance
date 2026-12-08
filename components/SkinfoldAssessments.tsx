'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';
import {
    SKINFOLDS, CIRCUMFERENCES, SKINFOLD_COLUMNS, EXAMPLE, computeSkinfolds,
    type SkinfoldAssessment, type Sex, type SkinfoldKey, type CircKey
} from '@/lib/skinfolds';

type FormState = { id: string; measured_on: string; sex: Sex | ''; age_years: string; weight_kg: string; height_cm: string; notes: string }
    & Record<SkinfoldKey | CircKey, string>;

const blank = (): FormState => ({
    id: '', measured_on: dateKey(new Date()), sex: '', age_years: '', weight_kg: '', height_cm: '', notes: '',
    ...Object.fromEntries([...SKINFOLDS, ...CIRCUMFERENCES].map(f => [f.key, ''])) as Record<SkinfoldKey | CircKey, string>
});

const toNum = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

function ageFrom(birth: string | null | undefined) {
    if (!birth) return '';
    const b = new Date(`${birth}T12:00:00`), now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
    return age > 0 && age < 110 ? String(age) : '';
}

/** Skinfold (Pollock 7) and circumference assessments. Coach edits; client reads. */
export default function SkinfoldAssessments({ clientId, canEdit }: { clientId: string; canEdit: boolean }) {
    const { t, locale } = useT();
    const [rows, setRows] = useState<SkinfoldAssessment[] | null>(null);
    const [form, setForm] = useState<FormState | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [compareId, setCompareId] = useState('');

    useEffect(() => {
        let active = true;
        supabase().from('skinfold_assessments').select(SKINFOLD_COLUMNS).eq('client_id', clientId)
            .order('measured_on', { ascending: false }).order('created_at', { ascending: false })
            .then(({ data, error: e }) => {
                if (!active) return;
                if (e) { setError(e.message.includes('skinfold') ? t('This feature is not set up yet.') : e.message); setRows([]); return; }
                setRows((data || []) as unknown as SkinfoldAssessment[]);
            });
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId, refresh]);

    const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    const latest = rows?.[0] || null;
    const previous = rows?.find(r => r.id === compareId) || rows?.[1] || null;

    async function openNew() {
        const f = blank();
        // Pre-fill from the last assessment (sex, height) and the client's birth date.
        if (latest) { f.sex = latest.sex; f.height_cm = latest.height_cm !== null ? String(latest.height_cm) : ''; f.age_years = latest.age_years !== null ? String(latest.age_years) : ''; }
        const { data } = await supabase().rpc('get_client_info', { p_client: clientId });
        const info = (Array.isArray(data) ? data[0] : data) as { birth_date?: string | null } | undefined;
        const age = ageFrom(info?.birth_date);
        if (age) f.age_years = age;
        setError('');
        setForm(f);
    }

    function openEdit(r: SkinfoldAssessment) {
        const f = blank();
        f.id = r.id; f.measured_on = r.measured_on; f.sex = r.sex; f.notes = r.notes || '';
        for (const k of ['age_years', 'weight_kg', 'height_cm', ...SKINFOLDS.map(x => x.key), ...CIRCUMFERENCES.map(x => x.key)] as const) {
            const v = r[k as keyof SkinfoldAssessment];
            (f as Record<string, string>)[k] = v === null || v === undefined ? '' : String(v);
        }
        setError('');
        setForm(f);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const preview = useMemo(() => form && form.sex ? computeSkinfolds({
        sex: form.sex, age_years: toNum(form.age_years), weight_kg: toNum(form.weight_kg), height_cm: toNum(form.height_cm),
        ...Object.fromEntries([...SKINFOLDS, ...CIRCUMFERENCES].map(f => [f.key, toNum(form[f.key])]))
    }) : null, [form]);

    async function save() {
        if (!form) return;
        if (!form.sex) { setError(t('Choose the sex (the formula is different for men and women).')); return; }
        const values: Record<string, unknown> = {
            client_id: clientId, measured_on: form.measured_on || dateKey(new Date()), sex: form.sex,
            age_years: toNum(form.age_years), weight_kg: toNum(form.weight_kg), height_cm: toNum(form.height_cm),
            notes: form.notes.trim() || null
        };
        for (const f of [...SKINFOLDS, ...CIRCUMFERENCES]) values[f.key] = toNum(form[f.key]);
        if (Object.values(values).some(v => typeof v === 'number' && Number.isNaN(v))) { setError(t('Check the numbers (use only digits and a dot or comma).')); return; }
        setBusy(true); setError('');
        const db = supabase();
        const { error: e } = form.id
            ? await db.from('skinfold_assessments').update(values).eq('id', form.id)
            : await db.from('skinfold_assessments').insert(values);
        setBusy(false);
        if (e) { setError(e.message); return; }
        setForm(null);
        setRefresh(n => n + 1);
    }

    async function remove(r: SkinfoldAssessment) {
        if (!window.confirm(t('Delete the assessment of {date}?', { date: fmtDate(r.measured_on) }))) return;
        const { error: e } = await supabase().from('skinfold_assessments').delete().eq('id', r.id);
        if (e) { setError(e.message); return; }
        setRefresh(n => n + 1);
    }

    const field = (key: keyof FormState, label: string, unit: string, example?: number | string) => (
        <div key={key}>
            <label className="label">{label} <span className="text-slate-500">({unit})</span></label>
            <input inputMode="decimal" value={form ? String(form[key]) : ''} placeholder={example !== undefined ? `${t('e.g.')} ${example}` : ''}
                onChange={e => setForm(old => old && { ...old, [key]: e.target.value })} />
        </div>
    );

    const Stat = ({ label, value, unit, tone = '' }: { label: string; value: number | null; unit?: string; tone?: string }) => (
        <div className="rounded-xl bg-slate-800 p-3 text-center">
            <p className={`text-xl font-bold ${tone}`} dir="ltr">{value === null ? '—' : `${value.toLocaleString(locale)}${unit ? ` ${unit}` : ''}`}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );

    const results = (r: ReturnType<typeof computeSkinfolds>, weight: number | null, height: number | null) => (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={t('Body fat')} value={r.bodyFatPct} unit="%" tone="text-teal-300" />
            <Stat label={t('Fat mass')} value={r.fatMassKg} unit="kg" />
            <Stat label={t('Fat-free mass')} value={r.leanMassKg} unit="kg" tone="text-green-300" />
            <Stat label={t('Weight')} value={weight} unit="kg" />
            <Stat label={t('Height')} value={height} unit="cm" />
            <Stat label={t('BMI')} value={r.bmi} />
            <Stat label={t('Skinfold sum')} value={r.sumAll} unit="mm" />
            <Stat label={t('Basal metabolic rate')} value={r.bmrKcal} unit="kcal" />
        </div>
    );

    const editor = form && <section className="card space-y-4 border-teal-500/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">{form.id ? t('Edit assessment') : t('New skinfold assessment')}</h2>
            <button className="text-sm text-slate-400 underline" onClick={() => setForm(null)}>{t('Cancel')}</button>
        </div>
        <p className="text-xs text-slate-400">{t('Protocol: Jackson & Pollock 7 skinfolds (Siri equation). The grey numbers are an example; leave blank what you did not measure.')}</p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div><label className="label">{t('Date')}</label><input type="date" value={form.measured_on} max={dateKey(new Date())} onChange={e => setForm({ ...form, measured_on: e.target.value })} /></div>
            <div><label className="label">{t('Sex')}</label>
                <select value={form.sex} onChange={e => setForm({ ...form, sex: e.target.value as Sex | '' })}>
                    <option value="">{t('Choose')}</option><option value="female">{t('Female')}</option><option value="male">{t('Male')}</option>
                </select>
            </div>
            {field('age_years', t('Age'), t('years'), EXAMPLE.age_years)}
            {field('weight_kg', t('Weight'), 'kg', EXAMPLE.weight_kg)}
            {field('height_cm', t('Height'), 'cm', EXAMPLE.height_cm)}
        </div>
        <div>
            <p className="mb-2 font-semibold">📏 {t('Skinfold measurements (mm)')}</p>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">{SKINFOLDS.map((f, i) => field(f.key, `${i + 1}. ${t(f.label)}`, 'mm', f.example))}</div>
        </div>
        <div>
            <p className="mb-2 font-semibold">📐 {t('Body circumferences (cm)')}</p>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">{CIRCUMFERENCES.map((f, i) => field(f.key, `${i + 9}. ${t(f.label)}`, 'cm', f.example))}</div>
        </div>
        <div><label className="label">{t('Notes')}</label><textarea rows={2} maxLength={3000} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
        {preview && <div className="space-y-2">
            <p className="text-sm font-semibold text-teal-300">{t('Result (calculated automatically)')}</p>
            {results(preview, toNum(form.weight_kg), toNum(form.height_cm))}
            {preview.bodyFatPct === null && <p className="text-xs text-amber-300">{t('Body fat needs the 7 skinfolds (all except biceps) and the age.')}</p>}
        </div>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <button className="btn w-full sm:w-auto" disabled={busy} onClick={() => void save()}>{busy ? t('Saving...') : t('Save assessment')}</button>
    </section>;

    if (rows === null) return <p className="muted">{t('Loading...')}</p>;

    const latestResults = latest ? computeSkinfolds(latest) : null;
    const prevResults = previous && previous.id !== latest?.id ? computeSkinfolds(previous) : null;
    const delta = (now: number | null, before: number | null | undefined) => now !== null && before !== null && before !== undefined ? Number((now - before).toFixed(2)) : null;
    const deltaCell = (d: number | null, better: 'up' | 'down' | null, unit: string) => d === null || d === 0
        ? <span className="text-slate-500">{d === 0 ? '=' : ''}</span>
        : <span className={!better ? 'text-slate-300' : (d > 0) === (better === 'up') ? 'text-green-300' : 'text-amber-300'} dir="ltr">{d > 0 ? '+' : ''}{d} {unit}</span>;

    return <div className="space-y-4">
        {!form && <div className="flex flex-wrap gap-2">
            {canEdit && <button className="btn" onClick={() => void openNew()}>+ {t('New skinfold assessment')}</button>}
            {latest && <a className="btn2 inline-flex items-center gap-2" href={`/assessment-report?${canEdit ? `client=${clientId}&` : ''}id=${latest.id}`} target="_blank" rel="noopener">📄 {t('Assessment report')}</a>}
        </div>}
        {editor}
        {error && !form && <p className="text-sm text-amber-300">{error}</p>}

        {!rows.length && !form && <section className="card">
            <h2 className="text-lg font-bold">{t('No skinfold assessment yet')}</h2>
            <p className="muted mt-2">{canEdit ? t('Add the first assessment: skinfolds, circumferences, weight and height. Body fat is calculated automatically.') : t('Your coach has not added a skinfold assessment yet.')}</p>
        </section>}

        {latest && latestResults && <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="text-xs font-semibold tracking-widest text-teal-400">{t('LATEST ASSESSMENT')}</p>
                    <h2 className="text-xl font-bold">{fmtDate(latest.measured_on)}</h2>
                </div>
                {rows.length > 1 && <label className="flex items-center gap-2 text-sm text-slate-400">{t('Compare with')}
                    <select className="!w-auto" value={previous?.id || ''} onChange={e => setCompareId(e.target.value)}>
                        {rows.slice(1).map(r => <option key={r.id} value={r.id}>{fmtDate(r.measured_on)}</option>)}
                    </select>
                </label>}
            </div>
            {results(latestResults, latest.weight_kg, latest.height_cm)}

            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-slate-400">
                        <th className="py-1 pe-2">{t('Measurement')}</th>
                        {previous && previous.id !== latest.id && <th className="py-1 pe-2">{fmtDate(previous.measured_on)}</th>}
                        <th className="py-1 pe-2">{fmtDate(latest.measured_on)}</th>
                        {previous && previous.id !== latest.id && <th className="py-1">{t('Change')}</th>}
                    </tr></thead>
                    <tbody>
                        {prevResults && ([
                            [t('Body fat'), latestResults.bodyFatPct, prevResults.bodyFatPct, 'down', '%'],
                            [t('Fat mass'), latestResults.fatMassKg, prevResults.fatMassKg, 'down', 'kg'],
                            [t('Fat-free mass'), latestResults.leanMassKg, prevResults.leanMassKg, 'up', 'kg'],
                            [t('Weight'), latest.weight_kg, previous!.weight_kg, null, 'kg']
                        ] as [string, number | null, number | null, 'up' | 'down' | null, string][]).map(([label, now, before, better, unit]) => (
                            <tr key={label} className="border-t border-slate-800 font-semibold">
                                <td className="py-1.5 pe-2">{label}</td><td className="py-1.5 pe-2 text-slate-400" dir="ltr">{before ?? '—'}</td>
                                <td className="py-1.5 pe-2" dir="ltr">{now ?? '—'}</td><td className="py-1.5">{deltaCell(delta(now, before), better, unit)}</td>
                            </tr>
                        ))}
                        {[...SKINFOLDS.map(f => ({ ...f, unit: 'mm', better: 'down' as const })), ...CIRCUMFERENCES.map(f => ({ ...f, unit: 'cm', better: null }))]
                            .filter(f => latest[f.key] !== null || (previous && previous[f.key] !== null))
                            .map(f => (
                                <tr key={f.key} className="border-t border-slate-800">
                                    <td className="py-1.5 pe-2">{t(f.label)} <span className="text-xs text-slate-500">{f.unit}</span></td>
                                    {previous && previous.id !== latest.id && <td className="py-1.5 pe-2 text-slate-400" dir="ltr">{previous[f.key] ?? '—'}</td>}
                                    <td className="py-1.5 pe-2" dir="ltr">{latest[f.key] ?? '—'}</td>
                                    {previous && previous.id !== latest.id && <td className="py-1.5">{deltaCell(delta(latest[f.key], previous[f.key]), f.better, f.unit)}</td>}
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
            {latest.notes && <p className="whitespace-pre-wrap text-sm text-slate-300">📝 {latest.notes}</p>}
        </section>}

        {rows.length > 0 && <section className="card space-y-2">
            <h3 className="font-bold">{t('History')}</h3>
            {rows.map(r => {
                const res = computeSkinfolds(r);
                return <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3">
                    <div>
                        <p className="font-semibold">{fmtDate(r.measured_on)}</p>
                        <p className="text-xs text-slate-400" dir="ltr">{res.bodyFatPct !== null ? `${res.bodyFatPct}% · ` : ''}{r.weight_kg !== null ? `${r.weight_kg} kg` : ''}{res.leanMassKg !== null ? ` · ${t('Fat-free mass')} ${res.leanMassKg} kg` : ''}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <a className="btn2 text-sm" href={`/assessment-report?${canEdit ? `client=${clientId}&` : ''}id=${r.id}`} target="_blank" rel="noopener">📄</a>
                        {canEdit && <button className="btn2 text-sm" onClick={() => openEdit(r)}>{t('Edit')}</button>}
                        {canEdit && <button className="btn2 text-sm text-red-300" onClick={() => void remove(r)}>{t('Delete')}</button>}
                    </div>
                </div>;
            })}
        </section>}
    </div>;
}
