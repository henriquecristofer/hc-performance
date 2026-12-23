'use client';

import { useMemo, useState } from 'react';
import { useT } from '@/lib/i18n';
import { repRange } from '@/lib/progression';
import { bestByReps, bestSet, roundLoad, weightForReps, type LoggedSet } from '@/lib/loadPercent';

const PCTS = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
const kg = (n: number) => `${Number(n.toFixed(1)).toLocaleString()} kg`;

/** Prescribed percentage line under the exercise ("75% of max ≈ 82.5 kg"). */
export function PrescribedLoad({ pct, sets }: { pct: number; sets: LoggedSet[] }) {
    const { t } = useT();
    const best = bestSet(sets);
    return <p className="rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-2 text-sm text-teal-100">
        🎯 {best
            ? t('Load: {pct}% of max ≈ {kg}', { pct, kg: kg(roundLoad(best.oneRm * pct / 100)) })
            : t('Load: {pct}% of max (no history yet: test the max first)', { pct })}
    </p>;
}

/**
 * Percentage calculator for one exercise. Base = estimated max (from the best set) or the best weight
 * lifted for N reps. Tap a percentage to fill the weight in the sets not done yet.
 */
export default function LoadPercent({ sets, reps, prescribedPct, onUse }: {
    sets: LoggedSet[];
    reps: string | number;
    prescribedPct?: number | null;
    onUse?: (weight: number) => void;
}) {
    const { t, locale } = useT();
    const [open, setOpen] = useState(false);
    const [base, setBase] = useState('max');
    const [pct, setPct] = useState<number>(prescribedPct || 75);
    const [custom, setCustom] = useState('');
    const best = useMemo(() => bestSet(sets), [sets]);
    const byReps = useMemo(() => bestByReps(sets), [sets]);

    if (!best) return null;
    const baseKg = base === 'max' ? best.oneRm : (byReps.find(([r]) => String(r) === base)?.[1] || best.oneRm);
    const value = (p: number) => roundLoad(baseKg * p / 100);
    const range = repRange(String(reps));
    const forReps = range ? roundLoad(weightForReps(best.oneRm, range[0])) : null;
    const date = best.logged_at ? new Date(best.logged_at).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : '';

    if (!open) return <button type="button" className="text-sm text-teal-300 underline" onClick={() => setOpen(true)}>📊 {t('Load by percentage')}</button>;

    return <div className="space-y-3 rounded-xl bg-slate-900 p-3">
        <div className="flex items-start justify-between gap-2">
            <div>
                <p className="font-semibold">📊 {t('Load by percentage')}</p>
                <p className="text-xs text-slate-400">{t('Best set: {weight} × {reps}', { weight: kg(best.weight_kg), reps: best.reps })}{date ? ` (${date})` : ''} · {t('Estimated max (1RM): {kg}', { kg: kg(roundLoad(best.oneRm)) })}</p>
            </div>
            <button type="button" className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
        </div>

        <label className="block text-xs text-slate-400">{t('Percentage of')}
            <select value={base} onChange={e => setBase(e.target.value)}>
                <option value="max">{t('Estimated max (1RM): {kg}', { kg: kg(roundLoad(best.oneRm)) })}</option>
                {byReps.map(([r, w]) => <option key={r} value={String(r)}>{t('Best weight with {reps} reps: {kg}', { reps: r, kg: kg(w) })}</option>)}
            </select>
        </label>

        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
            {PCTS.map(p => <button key={p} type="button" onClick={() => { setPct(p); setCustom(''); }}
                className={`rounded-lg px-1 py-1.5 text-center text-xs ${pct === p && !custom ? 'bg-teal-400 font-semibold text-slate-950' : 'bg-slate-800 text-slate-200'}`}>
                <span className="block font-bold">{p}%</span>{kg(value(p))}
            </button>)}
            <label className="col-span-2 flex items-center gap-1 rounded-lg bg-slate-800 px-2 text-xs">
                <input type="number" min={20} max={120} className="!w-14 !py-1 text-xs" placeholder="%" value={custom}
                    onChange={e => { setCustom(e.target.value); const n = Number(e.target.value); if (n >= 20 && n <= 120) setPct(n); }} />
                % = {custom && Number(custom) >= 20 ? kg(value(Number(custom))) : '…'}
            </label>
        </div>

        {forReps !== null && base === 'max' && <p className="text-xs text-slate-300">
            {t('For {reps} reps (prescribed) the estimate is about {kg} ({pct}% of max).', { reps: range![0], kg: kg(forReps), pct: Math.round(forReps / best.oneRm * 100) })}
        </p>}

        {onUse && <button type="button" className="btn w-full text-sm" onClick={() => onUse(value(pct))}>
            {t('Use {kg} in the sets not done yet', { kg: kg(value(pct)) })}
        </button>}
        <p className="text-xs text-slate-500">{t('The max is an estimate from the best set (most accurate with up to 10 reps). Adjust by how the client feels.')}</p>
    </div>;
}
