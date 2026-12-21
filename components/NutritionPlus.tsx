'use client';

import { useMemo, useState } from 'react';
import { useT } from '@/lib/i18n';
import {
    CATEGORIES, EXAMPLE_DAYS, FOOD_BY_ID, FOODS, PLATE, TIPS, macrosFor, sumMacros,
    type Food, type FoodCategory, type Goal, type Lang3, type Macros
} from '@/lib/foods';
import type { ChosenSupplement, Supplement } from '@/lib/supplements';
import { DailyRoutine, GoalTags } from './SupplementExtras';

export type Targets = { calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; goal: Goal | null };
/** meal: index of the plan meal it came from (client ticked "I ate this meal"). */
export type FoodItem = { id: string; g: number; meal?: number };

function useLang() {
    const { t, lang } = useT();
    const L = (x: Lang3) => x[lang as keyof Lang3] || x.en;
    return { t, L };
}

const round = (n: number) => Math.round(n);
const unit = (food: Food) => (food.ml ? 'ml' : 'g');

export function hasTargets(t: Targets | null | undefined) {
    return !!t && !!(t.calories || t.protein_g || t.carbs_g || t.fat_g);
}

/** One macro bar: eaten / target. */
function Bar({ label, value, target, unitLabel, color }: { label: string; value: number; target: number | null; unitLabel: string; color: string }) {
    const pct = target ? Math.min(100, (value / target) * 100) : 0;
    const over = !!target && value > target * 1.1;
    return <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">{label}</span>
            <span className={over ? 'text-amber-300' : 'text-slate-300'}>{round(value)}{target ? ` / ${target}` : ''} {unitLabel}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div className={`h-full rounded-full ${color}`} style={{ width: `${target ? pct : 0}%` }} />
        </div>
    </div>;
}

/** Eaten today vs targets (calories, protein, carbs, fat). */
export function MacroBars({ eaten, targets }: { eaten: Macros; targets: Targets }) {
    const { t } = useLang();
    return <div className="space-y-3">
        <Bar label={`🔥 ${t('Calories')}`} value={eaten.kcal} target={targets.calories} unitLabel="kcal" color="bg-teal-400" />
        <Bar label={`🍗 ${t('Protein')}`} value={eaten.p} target={targets.protein_g} unitLabel="g" color="bg-sky-400" />
        <Bar label={`🍚 ${t('Carbs')}`} value={eaten.c} target={targets.carbs_g} unitLabel="g" color="bg-amber-400" />
        <Bar label={`🥑 ${t('Fat')}`} value={eaten.f} target={targets.fat_g} unitLabel="g" color="bg-green-400" />
    </div>;
}

/** Targets summary for the client (no food logged yet). */
export function TargetsCard({ targets }: { targets: Targets }) {
    const { t } = useLang();
    const cells = [
        { e: '🔥', l: t('Calories'), v: targets.calories, u: 'kcal' },
        { e: '🍗', l: t('Protein'), v: targets.protein_g, u: 'g' },
        { e: '🍚', l: t('Carbs'), v: targets.carbs_g, u: 'g' },
        { e: '🥑', l: t('Fat'), v: targets.fat_g, u: 'g' },
    ];
    return <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {cells.map(c => <div key={c.l} className="rounded-xl bg-slate-800 p-3 text-center">
            <p className="text-xl">{c.e}</p>
            <p className="text-xl font-bold">{c.v ?? '-'}<span className="text-xs font-normal text-slate-400"> {c.u}</span></p>
            <p className="text-xs text-slate-400">{c.l}</p>
        </div>)}
    </div>;
}

/** "To reach your protein goal: about 1 chicken fillet or 2 Greek yogurts..." */
export function ProteinHelper({ missing }: { missing: number }) {
    const { t, L } = useLang();
    if (missing < 5) return null;
    const picks = ['chicken-breast', 'tuna-can', 'greek-yogurt', 'egg', 'whey'].map(id => FOOD_BY_ID.get(id)!).filter(Boolean);
    return <div className="rounded-xl border border-sky-400/40 bg-sky-400/10 p-3 space-y-2">
        <p className="text-sm font-semibold">{t('{count} g of protein left today. For example:', { count: round(missing) })}</p>
        <ul className="space-y-1 text-sm">
            {picks.map(food => {
                const perPortion = macrosFor(food, food.portion).p;
                const portions = Math.max(0.5, Math.round((missing / perPortion) * 2) / 2);
                return <li key={food.id}>{food.emoji} {portions} × {L(food.portionName)} {L(food.name).toLowerCase()} <span className="text-slate-400">(≈ {round(perPortion * portions)} g)</span></li>;
            })}
        </ul>
    </div>;
}

/** Food list with calories and macros per portion; optional "add" for the daily log. */
export function FoodGuide({ onAdd }: { onAdd?: (item: FoodItem) => void }) {
    const { t, L } = useLang();
    const [cat, setCat] = useState<FoodCategory | 'all'>('all');
    const [q, setQ] = useState('');
    const [sort, setSort] = useState<'name' | 'protein' | 'kcal'>('name');
    const [picking, setPicking] = useState<string>('');
    const [grams, setGrams] = useState(0);

    const list = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return FOODS
            .filter(x => cat === 'all' || x.cat === cat)
            .filter(x => !needle || [x.name.en, x.name.pt, x.name.ar].some(n => n.toLowerCase().includes(needle)))
            .sort((a, b) => sort === 'protein' ? b.per100[1] / b.per100[0] - a.per100[1] / a.per100[0]
                : sort === 'kcal' ? a.per100[0] - b.per100[0] : L(a.name).localeCompare(L(b.name)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cat, q, sort]);

    return <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
            <button className={`rounded-full px-3 py-1 text-xs ${cat === 'all' ? 'bg-teal-400 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'}`} onClick={() => setCat('all')}>{t('All')}</button>
            {CATEGORIES.map(c => <button key={c.id} onClick={() => setCat(c.id)}
                className={`rounded-full px-3 py-1 text-xs ${cat === c.id ? 'bg-teal-400 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'}`}>{c.emoji} {L(c.name)}</button>)}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
            <input placeholder={t('Search food...')} value={q} onChange={e => setQ(e.target.value)} />
            <select className="!w-auto" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
                <option value="name">{t('A-Z')}</option>
                <option value="protein">{t('Most protein per calorie')}</option>
                <option value="kcal">{t('Fewest calories')}</option>
            </select>
        </div>
        <p className="text-xs text-slate-400">{t('Values per usual portion (cooked weight). Approximate, for guidance.')}</p>
        <div className="space-y-2">
            {list.map(food => {
                const m = macrosFor(food, food.portion);
                const open = picking === food.id;
                return <div key={food.id} className="rounded-xl bg-slate-800 p-3">
                    <div className="flex items-center gap-3">
                        <span className="text-3xl" aria-hidden="true">{food.emoji}</span>
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold">{L(food.name)}</p>
                            <p className="text-xs text-slate-400">{L(food.portionName)} · {food.portion} {unit(food)}</p>
                            <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                                <span className="font-semibold text-teal-300">{round(m.kcal)} kcal</span>
                                <span>{t('P')} {round(m.p)} g</span><span>{t('C')} {round(m.c)} g</span><span>{t('F')} {round(m.f)} g</span>
                            </p>
                        </div>
                        {onAdd && <button className="btn2 shrink-0 px-3" aria-label={t('Add')} onClick={() => { setPicking(open ? '' : food.id); setGrams(food.portion); }}>{open ? '✕' : '+'}</button>}
                    </div>
                    {onAdd && open && <div className="mt-3 space-y-2 border-t border-slate-700 pt-3">
                        <div className="flex flex-wrap gap-1.5">
                            {[0.5, 1, 1.5, 2].map(k => <button key={k} onClick={() => setGrams(Math.round(food.portion * k))}
                                className={`rounded-full px-3 py-1 text-xs ${grams === Math.round(food.portion * k) ? 'bg-teal-400 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-300'}`}>
                                {k === 0.5 ? '½' : k === 1.5 ? '1½' : k} {t('portion')}</button>)}
                        </div>
                        <div className="flex items-center gap-2">
                            <input type="number" min={1} max={2000} className="!w-28" value={grams} onChange={e => setGrams(Number(e.target.value))} />
                            <span className="text-sm text-slate-400">{unit(food)} · {round(macrosFor(food, grams).kcal)} kcal · {t('P')} {round(macrosFor(food, grams).p)} g</span>
                        </div>
                        <button className="btn text-sm" disabled={!(grams > 0)} onClick={() => { onAdd({ id: food.id, g: Math.min(2000, Math.round(grams)) }); setPicking(''); }}>{t('Add to today')}</button>
                    </div>}
                </div>;
            })}
            {!list.length && <p className="muted text-sm">{t('No food found.')}</p>}
        </div>
    </div>;
}

/** Foods eaten today (with remove). */
export function FoodLog({ items, onRemove }: { items: FoodItem[]; onRemove: (index: number) => void }) {
    const { t, L } = useLang();
    if (!items.length) return <p className="muted text-sm">{t('Nothing logged today. Add what you eat from the food list.')}</p>;
    return <div className="space-y-1.5">
        {items.map((it, i) => {
            const food = FOOD_BY_ID.get(it.id);
            if (!food) return null;
            const m = macrosFor(food, it.g);
            return <div key={`${it.id}-${i}`} className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm">
                <span aria-hidden="true">{food.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{L(food.name)} <span className="text-slate-400">· {it.g} {unit(food)}</span></span>
                <span className="shrink-0 text-slate-300">{round(m.kcal)} kcal · {t('P')} {round(m.p)}</span>
                <button className="shrink-0 px-1 text-slate-400 hover:text-red-400" aria-label={t('Remove')} onClick={() => onRemove(i)}>✕</button>
            </div>;
        })}
    </div>;
}

/** Plate picture, tips for the goal and an example day. */
export function NutritionTips({ goal }: { goal: Goal | null }) {
    const { t, L } = useLang();
    const [example, setExample] = useState<Goal>(goal || 'maintain');
    const day = EXAMPLE_DAYS[example];
    const total = sumMacros(day.flatMap(m => m.items));
    const goalName: Record<Goal, string> = { lose: t('Lose fat'), maintain: t('Maintain'), gain: t('Gain muscle') };

    return <div className="space-y-4">
        <div className="card space-y-3">
            <h3 className="text-lg font-bold">🍽️ {t('The ideal plate')}</h3>
            <div className="flex flex-wrap items-center gap-5">
                <div className="relative h-40 w-40 shrink-0 rounded-full border-4 border-slate-700"
                    style={{ background: 'conic-gradient(#22c55e 0 50%, #38bdf8 50% 75%, #f59e0b 75% 100%)' }} aria-hidden="true">
                    <span className="absolute start-6 top-14 text-3xl">🥦</span>
                    <span className="absolute end-6 top-6 text-3xl">🍗</span>
                    <span className="absolute bottom-6 end-6 text-3xl">🍚</span>
                </div>
                <ul className="min-w-0 flex-1 space-y-2 text-sm">
                    {PLATE.map((p, i) => <li key={p.emoji} className="flex gap-2">
                        <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${['bg-green-500', 'bg-sky-400', 'bg-amber-500'][i]}`} />
                        <span><b>{p.share === 50 ? '½' : '¼'} {L(p.name)}</b>: {L(p.examples)}</span>
                    </li>)}
                    <li className="text-slate-400">{t('+ a thumb of good fat (olive oil, avocado, nuts) and water to drink.')}</li>
                </ul>
            </div>
        </div>

        <div className="card space-y-2">
            <h3 className="text-lg font-bold">💡 {t('Tips')}</h3>
            {[...TIPS.general, ...(goal ? TIPS[goal] : [])].map(tip => <p key={tip.text.en} className="flex gap-3 text-sm">
                <span className="text-xl" aria-hidden="true">{tip.emoji}</span><span>{L(tip.text)}</span>
            </p>)}
        </div>

        <div className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">📋 {t('Example day')}</h3>
                <div className="flex gap-1">
                    {(['lose', 'maintain', 'gain'] as Goal[]).map(g => <button key={g} onClick={() => setExample(g)}
                        className={`rounded-full px-3 py-1 text-xs ${example === g ? 'bg-teal-400 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'}`}>{goalName[g]}</button>)}
                </div>
            </div>
            {day.map(meal => {
                const m = sumMacros(meal.items);
                return <div key={meal.meal.en} className="rounded-xl bg-slate-800 p-3">
                    <div className="flex justify-between gap-2"><p className="font-semibold">{L(meal.meal)}</p><p className="text-sm text-slate-400">{round(m.kcal)} kcal · {t('P')} {round(m.p)} g</p></div>
                    <p className="mt-1 text-sm">{meal.items.map(it => { const food = FOOD_BY_ID.get(it.id)!; return `${food.emoji} ${L(food.name)} (${it.g} ${unit(food)})`; }).join(' · ')}</p>
                </div>;
            })}
            <p className="text-sm font-semibold">{t('Total')}: {round(total.kcal)} kcal · {t('P')} {round(total.p)} g · {t('C')} {round(total.c)} g · {t('F')} {round(total.f)} g</p>
            <p className="text-xs text-slate-400">{t('An example only. Your coach adjusts the amounts to your goals.')}</p>
        </div>
    </div>;
}

// ---------------------------------------------------------------------------
// Supplements
// ---------------------------------------------------------------------------

/** Client (and coach preview): the supplements the coach chose, with what each one is for. */
export function SupplementList({ chosen, library }: { chosen: ChosenSupplement[]; library: Supplement[] }) {
    const { t, L } = useLang();
    const byId = new Map(library.map(s => [s.id, s]));
    const list = chosen.map(c => ({ c, s: byId.get(c.id) })).filter(x => x.s);
    if (!list.length) return null;
    return <div className="space-y-2">
        {list.map(({ c, s }) => <div key={c.id} className="rounded-xl bg-slate-800 p-3 space-y-1">
            <p className="font-semibold"><span className="text-xl" aria-hidden="true">{s!.emoji}</span> {L(s!.name)}</p>
            <GoalTags goals={s!.goals} />
            {L(s!.what) && <p className="text-sm"><span className="text-slate-400">{t('What it is for')}:</span> {L(s!.what)}</p>}
            <p className="text-sm"><span className="text-slate-400">{t('Dose')}:</span> {c.dose || L(s!.dose)}</p>
            <p className="text-sm"><span className="text-slate-400">{t('When')}:</span> {c.timing || L(s!.timing)}</p>
            {c.note && <p className="text-sm text-teal-300">📝 {c.note}</p>}
            {s!.caution && <p className="text-xs text-amber-300">⚠️ {L(s!.caution)}</p>}
        </div>)}
        <DailyRoutine list={list.filter(x => !x.c.timing).map(x => x.s!)} title={t('When to take them during the day')} />
        <p className="text-xs text-slate-400">{t('Supplements complement a good diet. If you have a health condition, take medicine or are pregnant, check with your doctor first.')}</p>
    </div>;
}

/** Coach: choose supplements for this client and adjust dose, timing or add a note. */
export function SupplementPicker({ value, onChange, library }: { value: ChosenSupplement[]; onChange: (v: ChosenSupplement[]) => void; library: Supplement[] }) {
    const { t, L } = useLang();
    const [open, setOpen] = useState('');
    const chosen = new Map(value.map(v => [v.id, v]));
    const toggle = (id: string) => onChange(chosen.has(id) ? value.filter(v => v.id !== id) : [...value, { id }].slice(0, 20));
    const patch = (id: string, p: Partial<ChosenSupplement>) => onChange(value.map(v => v.id === id ? { ...v, ...p } : v));

    return <div className="space-y-2">
        {library.map(s => {
            const c = chosen.get(s.id);
            return <div key={s.id} className={`rounded-xl border p-3 ${c ? 'border-teal-400/60 bg-teal-400/5' : 'border-slate-700'}`}>
                <div className="flex items-start gap-3">
                    <input type="checkbox" className="!mt-1 !h-5 !w-5 shrink-0" checked={!!c} onChange={() => toggle(s.id)} aria-label={L(s.name)} />
                    <div className="min-w-0 flex-1">
                        <button type="button" className="text-start font-semibold" onClick={() => setOpen(open === s.id ? '' : s.id)}>{s.emoji} {L(s.name)} <span className="text-xs text-slate-400">{open === s.id ? '▲' : '▼'}</span></button>
                        <GoalTags goals={s.goals} />
                        {(open === s.id || c) && <p className="text-sm text-slate-300">{L(s.what)}</p>}
                        {open === s.id && <p className="mt-1 text-xs text-slate-400">{t('Dose')}: {L(s.dose)} · {t('When')}: {L(s.timing)}</p>}
                        {open === s.id && s.caution && <p className="text-xs text-amber-300">⚠️ {L(s.caution)}</p>}
                    </div>
                </div>
                {c && <div className="mt-2 grid gap-2 md:grid-cols-3">
                    <input className="!py-1.5 text-sm" maxLength={80} placeholder={`${t('Dose')}: ${L(s.dose)}`} value={c.dose || ''} onChange={e => patch(s.id, { dose: e.target.value || undefined })} />
                    <input className="!py-1.5 text-sm" maxLength={80} placeholder={`${t('When')}: ${L(s.timing)}`} value={c.timing || ''} onChange={e => patch(s.id, { timing: e.target.value || undefined })} />
                    <input className="!py-1.5 text-sm" maxLength={160} placeholder={t('Note for the client (optional)')} value={c.note || ''} onChange={e => patch(s.id, { note: e.target.value || undefined })} />
                </div>}
            </div>;
        })}
    </div>;
}
