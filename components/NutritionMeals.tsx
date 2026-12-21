'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { EXAMPLE_DAYS, FOOD_BY_ID, FOODS, macrosFor, sumMacros, type Goal, type Lang3, type Macros } from '@/lib/foods';
import type { Targets } from './NutritionPlus';

/** A food from the app list (macros counted) or a free line of text ("black coffee"). */
export type MealItem = { id: string; g: number } | { text: string };
export type Meal = { name: string; time?: string; items: MealItem[]; note?: string };

const MAX_MEALS = 8;
const MAX_ITEMS = 15;
const DEFAULT_NAMES: Lang3[] = [
    { en: 'Breakfast', pt: 'Café da manhã', ar: 'الفطور' },
    { en: 'Morning snack', pt: 'Lanche da manhã', ar: 'وجبة خفيفة صباحية' },
    { en: 'Lunch', pt: 'Almoço', ar: 'الغداء' },
    { en: 'Afternoon snack', pt: 'Lanche da tarde', ar: 'وجبة خفيفة مسائية' },
    { en: 'Dinner', pt: 'Jantar', ar: 'العشاء' },
];
const DEFAULT_TIMES = ['07:00', '10:00', '13:00', '16:30', '20:00'];

const round = (n: number) => Math.round(n);
const isFood = (x: MealItem): x is { id: string; g: number } => 'id' in x && !!FOOD_BY_ID.get(x.id);
export const mealMacros = (meal: Meal): Macros => sumMacros(meal.items.filter(isFood));
export const planMacros = (meals: Meal[]): Macros => sumMacros(meals.flatMap(m => m.items.filter(isFood)));

/** Clean the plan before saving (drops empty meals and broken items). */
export function cleanMeals(meals: Meal[]): Meal[] {
    return meals.slice(0, MAX_MEALS).map(m => ({
        name: m.name.trim().slice(0, 60),
        ...(m.time ? { time: m.time.slice(0, 5) } : {}),
        items: m.items.map(it => 'text' in it ? { text: it.text.trim().slice(0, 120) } : { id: it.id, g: Math.min(2000, Math.max(1, Math.round(it.g))) })
            .filter(it => 'text' in it ? !!it.text : FOOD_BY_ID.has(it.id)).slice(0, MAX_ITEMS),
        ...(m.note?.trim() ? { note: m.note.trim().slice(0, 600) } : {}),
    })).filter(m => m.name || m.items.length);
}

function useL() {
    const { t, lang } = useT();
    return { t, lang, L: (x: Lang3) => x[lang as keyof Lang3] || x.en };
}

function MacroLine({ m, className = '' }: { m: Macros; className?: string }) {
    const { t } = useT();
    return <span className={`flex flex-wrap gap-x-3 text-xs ${className}`}>
        <span className="font-semibold text-teal-300">{round(m.kcal)} kcal</span>
        <span>{t('P')} {round(m.p)} g</span><span>{t('C')} {round(m.c)} g</span><span>{t('F')} {round(m.f)} g</span>
    </span>;
}

/** Plan total vs the targets: shows what is over or missing. */
function PlanTotals({ meals, targets }: { meals: Meal[]; targets: Targets | null }) {
    const { t } = useT();
    const total = planMacros(meals);
    const rows: [string, number, number | null, string][] = [
        [`🔥 ${t('Calories')}`, total.kcal, targets?.calories ?? null, 'kcal'],
        [`🍗 ${t('Protein')}`, total.p, targets?.protein_g ?? null, 'g'],
        [`🍚 ${t('Carbs')}`, total.c, targets?.carbs_g ?? null, 'g'],
        [`🥑 ${t('Fat')}`, total.f, targets?.fat_g ?? null, 'g'],
    ];
    return <div className="rounded-xl bg-slate-800 p-3">
        <p className="mb-2 text-sm font-semibold">{t('Plan total for the day')}</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {rows.map(([label, value, target, u]) => {
                const diff = target ? round(value - target) : null;
                const off = target ? Math.abs(value - target) / target > 0.1 : false;
                return <div key={label} className="rounded-lg bg-slate-900 p-2 text-center">
                    <p className="text-xs text-slate-400">{label}</p>
                    <p className="font-bold">{round(value)}{target ? <span className="text-xs font-normal text-slate-400"> / {target}</span> : null} <span className="text-xs font-normal text-slate-400">{u}</span></p>
                    {diff !== null && <p className={`text-xs ${off ? 'text-amber-300' : 'text-green-300'}`}>{diff > 0 ? '+' : ''}{diff} {u}</p>}
                </div>;
            })}
        </div>
    </div>;
}

/** Search the food list and add one with its usual portion, or add a free line of text. */
function AddItem({ onAdd }: { onAdd: (item: MealItem) => void }) {
    const { t, L } = useL();
    const [q, setQ] = useState('');
    const needle = q.trim().toLowerCase();
    const hits = useMemo(() => needle.length < 2 ? [] : FOODS.filter(x => [x.name.en, x.name.pt, x.name.ar].some(n => n.toLowerCase().includes(needle))).slice(0, 8), [needle]);
    return <div className="space-y-1.5">
        <div className="flex gap-2">
            <input className="!py-1.5 text-sm" placeholder={t('Add food: type to search (e.g. rice, egg)')} value={q} onChange={e => setQ(e.target.value)} />
            <button type="button" className="btn2 shrink-0 !py-1.5 text-xs" disabled={!q.trim()} title={t('Add as free text (no macros)')}
                onClick={() => { onAdd({ text: q.trim() }); setQ(''); }}>+ {t('Text')}</button>
        </div>
        {hits.length > 0 && <div className="flex flex-wrap gap-1.5">
            {hits.map(food => <button key={food.id} type="button" onClick={() => { onAdd({ id: food.id, g: food.portion }); setQ(''); }}
                className="rounded-full border border-slate-600 px-3 py-1 text-xs hover:border-teal-400">{food.emoji} {L(food.name)}</button>)}
        </div>}
    </div>;
}

/** Coach: build the day meal by meal. */
export function MealPlanEditor({ value, onChange, targets, goal }: { value: Meal[]; onChange: (m: Meal[]) => void; targets: Targets | null; goal: Goal | null }) {
    const { t, L } = useL();
    const patch = (i: number, p: Partial<Meal>) => onChange(value.map((m, j) => j === i ? { ...m, ...p } : m));
    const move = (i: number, d: number) => { const n = [...value]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };

    function emptyDay() {
        onChange(DEFAULT_NAMES.map((n, i) => ({ name: L(n), time: DEFAULT_TIMES[i], items: [] })));
    }
    /** Example day for the goal, with the amounts scaled to the calorie target. The coach reviews it. */
    function fromExample() {
        const base = EXAMPLE_DAYS[goal || 'maintain'];
        const kcal = sumMacros(base.flatMap(m => m.items)).kcal;
        const k = targets?.calories && kcal ? targets.calories / kcal : 1;
        const scale = (id: string, g: number) => {
            const food = FOOD_BY_ID.get(id)!;
            const step = food.portion <= 60 ? 5 : 10;
            return Math.max(step, Math.round((g * k) / step) * step);
        };
        if (value.some(m => m.items.length) && !window.confirm(t('Replace the current meals with the example?'))) return;
        onChange(base.map((m, i) => ({ name: L(m.meal), time: DEFAULT_TIMES[Math.min(i, DEFAULT_TIMES.length - 1)], items: m.items.map(it => ({ id: it.id, g: scale(it.id, it.g) })) })));
    }

    return <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
            {!value.length && <button type="button" className="btn2 text-sm" onClick={emptyDay}>📋 {t('Start with 5 empty meals')}</button>}
            <button type="button" className="btn2 text-sm" onClick={fromExample}>✨ {t('Fill with an example adjusted to the targets')}</button>
        </div>
        <p className="text-xs text-slate-400">{t('The example uses the goal and the calorie target. Review the foods and amounts before saving: it is a starting point, not a prescription.')}</p>

        {value.map((meal, i) => {
            const m = mealMacros(meal);
            return <div key={i} className="space-y-2 rounded-xl border border-slate-700 p-3">
                <div className="flex flex-wrap items-center gap-2">
                    <input className="!w-auto min-w-0 flex-1 !py-1.5 font-semibold" maxLength={60} value={meal.name} placeholder={t('Meal name')} onChange={e => patch(i, { name: e.target.value })} />
                    <input type="time" className="!w-28 !py-1.5 text-sm" value={meal.time || ''} onChange={e => patch(i, { time: e.target.value || undefined })} aria-label={t('Time')} />
                    <div className="flex gap-1">
                        <button type="button" className="btn2 !px-2 !py-1 text-xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('Move up')}>▲</button>
                        <button type="button" className="btn2 !px-2 !py-1 text-xs" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={t('Move down')}>▼</button>
                        <button type="button" className="btn2 !px-2 !py-1 text-xs hover:text-red-400" aria-label={t('Remove meal')}
                            onClick={() => { if (!meal.items.length || window.confirm(t('Remove this meal?'))) onChange(value.filter((_, j) => j !== i)); }}>✕</button>
                    </div>
                </div>
                {meal.items.map((it, k) => {
                    const food = 'id' in it ? FOOD_BY_ID.get(it.id) : undefined;
                    const setItems = (items: MealItem[]) => patch(i, { items });
                    return <div key={k} className="flex items-center gap-2 rounded-lg bg-slate-800 px-2 py-1.5 text-sm">
                        {food && 'g' in it ? <>
                            <span aria-hidden="true">{food.emoji}</span>
                            <span className="min-w-0 flex-1 truncate">{L(food.name)}</span>
                            <input type="number" min={1} max={2000} className="!w-20 !py-1 text-sm" value={it.g}
                                onChange={e => setItems(meal.items.map((x, j) => j === k ? { id: it.id, g: Number(e.target.value) } : x))} />
                            <span className="w-8 text-xs text-slate-400">{food.ml ? 'ml' : 'g'}</span>
                            <span className="hidden w-16 text-end text-xs text-slate-300 sm:inline">{round(macrosFor(food, it.g).kcal)} kcal</span>
                        </> : <span className="min-w-0 flex-1 truncate">📝 {'text' in it ? it.text : ''}</span>}
                        <button type="button" className="px-1 text-slate-400 hover:text-red-400" aria-label={t('Remove')} onClick={() => setItems(meal.items.filter((_, j) => j !== k))}>✕</button>
                    </div>;
                })}
                {meal.items.length < MAX_ITEMS && <AddItem onAdd={item => patch(i, { items: [...meal.items, item] })} />}
                <textarea rows={2} maxLength={600} className="text-sm" value={meal.note || ''} onChange={e => patch(i, { note: e.target.value })}
                    placeholder={t('Note: how to prepare, swaps (e.g. chicken or fish), tips')} />
                {meal.items.some(isFood) && <MacroLine m={m} />}
            </div>;
        })}
        {value.length > 0 && value.length < MAX_MEALS && <button type="button" className="btn2 text-sm" onClick={() => onChange([...value, { name: '', items: [] }])}>+ {t('Add meal')}</button>}
        {value.length > 0 && <PlanTotals meals={value} targets={targets} />}
    </div>;
}

/** Client: the meal plan as cards, with "I ate it". */
export function MealPlanView({ meals, eaten, onToggle }: { meals: Meal[]; eaten: number[]; onToggle?: (index: number) => void }) {
    const { t, L } = useL();
    const [open, setOpen] = useState<number | null>(null);
    if (!meals.length) return <p className="muted text-sm">{t('Your coach has not built your meal plan yet.')}</p>;
    const total = planMacros(meals);
    return <div className="space-y-3">
        {onToggle && <div className="space-y-1">
            <p className="text-sm text-slate-300">{t('{done} of {total} meals today', { done: eaten.length, total: meals.length })}</p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-teal-400" style={{ width: `${(eaten.length / meals.length) * 100}%` }} /></div>
        </div>}
        <div className="flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:overflow-visible">
            {meals.map((meal, i) => {
                const done = eaten.includes(i);
                const m = mealMacros(meal);
                const foods = meal.items.filter(isFood);
                const emojis = Array.from(new Set(foods.map(it => FOOD_BY_ID.get(it.id)!.emoji))).slice(0, 4).join(' ');
                return <div key={i} className={`w-[85%] shrink-0 snap-start space-y-2 rounded-2xl border p-4 md:w-auto ${done ? 'border-green-500/50 bg-green-500/10' : 'border-slate-700 bg-slate-800/60'}`}>
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <p className="text-lg font-bold">{meal.name || t('Meal {n}', { n: i + 1 })}</p>
                            {meal.time && <p className="text-xs text-slate-400">🕒 {meal.time}</p>}
                        </div>
                        {emojis && <span className="text-2xl" aria-hidden="true">{emojis}</span>}
                    </div>
                    <ul className="space-y-1 text-sm">
                        {meal.items.map((it, k) => {
                            if ('text' in it) return <li key={k}>• {it.text}</li>;
                            const food = FOOD_BY_ID.get(it.id);
                            if (!food) return null;
                            const portions = it.g / food.portion;
                            const hint = Math.abs(portions - Math.round(portions * 2) / 2) < 0.05 && portions >= 0.5 && portions <= 4
                                ? ` (≈ ${Math.round(portions * 2) / 2 === 1 ? '' : `${Math.round(portions * 2) / 2} × `}${L(food.portionName)})` : '';
                            return <li key={k}>{food.emoji} {L(food.name)} · <b>{it.g} {food.ml ? 'ml' : 'g'}</b><span className="text-slate-400">{hint}</span></li>;
                        })}
                    </ul>
                    {foods.length > 0 && <MacroLine m={m} />}
                    {meal.note && <button type="button" onClick={() => setOpen(open === i ? null : i)} className="block text-start text-xs text-teal-300">
                        {open === i ? <span className="whitespace-pre-wrap text-slate-200">📝 {meal.note}</span> : `📝 ${t('Coach tip')} ▼`}
                    </button>}
                    {onToggle && <button type="button" onClick={() => onToggle(i)} aria-pressed={done}
                        className={`w-full rounded-xl py-2 text-sm font-semibold ${done ? 'bg-green-400 text-slate-950' : 'bg-slate-700 text-slate-100'}`}>
                        {done ? `✓ ${t('Eaten')}` : t('I ate this meal')}
                    </button>}
                </div>;
            })}
        </div>
        <p className="text-xs text-slate-400">{t('Day total')}: {round(total.kcal)} kcal · {t('P')} {round(total.p)} g · {t('C')} {round(total.c)} g · {t('F')} {round(total.f)} g. {t('Amounts are cooked weight unless the coach says otherwise.')}</p>
    </div>;
}

// ---------------------------------------------------------------------------
// Client food info: both the client and the coach can fill it in.
// ---------------------------------------------------------------------------
type FoodProfile = { allergies: string; restrictions: string; likes: string; dislikes: string; routine: string; preferences: string; meals_per_day: string };
const EMPTY: FoodProfile = { allergies: '', restrictions: '', likes: '', dislikes: '', routine: '', preferences: '', meals_per_day: '' };

export function FoodProfileCard({ clientId, isCoach, compact = false }: { clientId: string; isCoach: boolean; compact?: boolean }) {
    const { t } = useT();
    const [form, setForm] = useState<FoodProfile>(EMPTY);
    const [saved, setSaved] = useState<FoodProfile>(EMPTY);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        void supabase().from('nutrition_profiles').select('allergies,restrictions,likes,dislikes,routine,preferences,meals_per_day').eq('client_id', clientId).maybeSingle()
            .then(({ data, error }) => {
                if (!active) return;
                if (error) setMessage(error.message);
                const d = (data || {}) as Partial<Record<keyof FoodProfile, string | number | null>>;
                const f = Object.fromEntries(Object.keys(EMPTY).map(k => [k, d[k as keyof FoodProfile] == null ? '' : String(d[k as keyof FoodProfile])])) as FoodProfile;
                setForm(f); setSaved(f); setLoading(false);
                if (!isCoach && !Object.values(f).some(Boolean)) setEditing(true);
            });
        return () => { active = false; };
    }, [clientId, isCoach]);

    async function save() {
        setBusy(true); setMessage('');
        const { data: { user } } = await supabase().auth.getUser();
        const clean = (s: string) => s.trim().slice(0, 1000) || null;
        const n = Math.round(Number(form.meals_per_day));
        const { error } = await supabase().from('nutrition_profiles').upsert({
            client_id: clientId, allergies: clean(form.allergies), restrictions: clean(form.restrictions), likes: clean(form.likes),
            dislikes: clean(form.dislikes), routine: clean(form.routine), preferences: clean(form.preferences),
            meals_per_day: n >= 1 && n <= 8 ? n : null, updated_by: user?.id || null, updated_at: new Date().toISOString()
        }, { onConflict: 'client_id' });
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setSaved(form); setEditing(false);
        setMessage(isCoach ? t('Saved.') : t('Saved. Your coach can see it now.'));
    }

    const fields: [keyof FoodProfile, string, string][] = [
        ['allergies', `⚠️ ${t('Allergies or intolerances')}`, t('e.g. lactose, peanuts, shellfish')],
        ['restrictions', `🚫 ${t('Restrictions')}`, t('e.g. halal, vegetarian, no pork, Ramadan fasting')],
        ['likes', `😋 ${t('Foods I like')}`, t('e.g. eggs, chicken, rice, fruit, Arabic bread')],
        ['dislikes', `🙅 ${t('Foods I do not eat')}`, t('e.g. fish, broccoli')],
        ['routine', `🕒 ${t('My routine')}`, t('e.g. wake up 6:00, work 8-17, train 18:00, sleep 23:00')],
        ['preferences', `💬 ${t('Anything else (cooking, eating out, budget, goal)')}`, t('e.g. I eat lunch at the office, I do not cook at night')],
    ];
    if (loading) return null;
    const filled = fields.filter(([k]) => saved[k]);

    return <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
                <h2 className="text-lg font-bold">🧑‍🍳 {isCoach ? t('Client food info') : t('About my eating')}</h2>
                <p className="muted text-xs">{isCoach ? t('Filled in by the client (you can also edit). Use it to build the meal plan.') : t('Tell your coach what you like, what you cannot eat and your routine. It helps build your meal plan.')}</p>
            </div>
            {!editing && <button type="button" className="btn2 text-sm" onClick={() => setEditing(true)}>✏️ {t('Edit')}</button>}
        </div>
        {editing ? <>
            <div className={`grid gap-2 ${compact ? '' : 'md:grid-cols-2'}`}>
                {fields.map(([k, label, ph]) => <label key={k} className="text-xs text-slate-400">{label}
                    <textarea rows={2} maxLength={1000} className="text-sm" value={form[k]} placeholder={ph} onChange={e => setForm({ ...form, [k]: e.target.value })} />
                </label>)}
                <label className="text-xs text-slate-400">🍽️ {t('Meals per day')}
                    <select value={form.meals_per_day} onChange={e => setForm({ ...form, meals_per_day: e.target.value })}>
                        <option value="">-</option>{[2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                </label>
            </div>
            <div className="flex gap-2">
                <button type="button" className="btn" disabled={busy} onClick={() => void save()}>{busy ? t('Please wait...') : t('Save')}</button>
                {Object.values(saved).some(Boolean) && <button type="button" className="btn2" onClick={() => { setForm(saved); setEditing(false); }}>{t('Cancel')}</button>}
            </div>
        </> : filled.length || saved.meals_per_day ? <dl className="grid gap-2 text-sm md:grid-cols-2">
            {filled.map(([k, label]) => <div key={k} className={`rounded-lg p-2 ${k === 'allergies' ? 'bg-amber-500/10' : 'bg-slate-800'}`}>
                <dt className="text-xs text-slate-400">{label}</dt><dd className="whitespace-pre-wrap">{saved[k]}</dd>
            </div>)}
            {saved.meals_per_day && <div className="rounded-lg bg-slate-800 p-2"><dt className="text-xs text-slate-400">🍽️ {t('Meals per day')}</dt><dd>{saved.meals_per_day}</dd></div>}
        </dl> : <p className="muted text-sm">{isCoach ? t('The client has not filled this in yet.') : t('Nothing filled in yet.')}</p>}
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </div>;
}
