'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { sumMacros, suggestTargets, suggestTargetsFromLean, suggestTargetsMifflin, type Activity, type Goal } from '@/lib/foods';
import { FoodGuide, FoodLog, MacroBars, NutritionTips, ProteinHelper, SupplementList, SupplementPicker, TargetsCard, hasTargets, type FoodItem } from './NutritionPlus';
import type { ChosenSupplement } from '@/lib/supplements';
import { useSupplementLibrary } from './SupplementLibrary';
import SendMealPlanWhatsApp from './SendMealPlanWhatsApp';
import { FoodProfileCard, MealPlanEditor, MealPlanView, cleanMeals, type Meal } from './NutritionMeals';

type Plan = { client_id: string; water_ml: number; habits: string[]; notes: string | null; updated_at: string;
    calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; goal: Goal | null; supplements: ChosenSupplement[]; meals?: Meal[] };
type Day = { day: string; water_ml: number; habits_done: string[]; foods?: FoodItem[]; note?: string | null };
const MEAL_MARK = 'meal:';
const eatenMeals = (day?: Day) => (day?.habits_done || []).filter(h => h.startsWith(MEAL_MARK)).map(h => Number(h.slice(MEAL_MARK.length)));

const GLASS_ML = 250;
const SUGGESTIONS = [
    'Protein in every meal',
    'Fruit or vegetables in 2 meals',
    'No soft drinks or juice',
    'Eat slowly and stop before you feel full',
    'Sleep 7 hours or more',
    'No snacks after dinner'
];

export function localDay(d = new Date()) {
    const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
}
function daysBack(n: number) {
    return Array.from({ length: n }, (_, i) => localDay(new Date(Date.now() - (n - 1 - i) * 86400000)));
}
function liters(ml: number) {
    return (ml / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Share of today's goals done: water counts as one item, each habit as one. */
export function dayScore(plan: Plan, day?: Day) {
    const total = plan.habits.length + 1;
    if (!day) return { done: 0, total };
    const water = day.water_ml >= plan.water_ml ? 1 : 0;
    return { done: water + plan.habits.filter(h => day.habits_done.includes(h)).length, total };
}

async function loadPlanAndDays(clientId: string, from: string) {
    const db = supabase();
    const [p, d] = await Promise.all([
        db.from('nutrition_plans').select('client_id,water_ml,habits,notes,updated_at,calories,protein_g,carbs_g,fat_g,goal,supplements,meals').eq('client_id', clientId).maybeSingle(),
        db.from('nutrition_days').select('day,water_ml,habits_done,foods,note').eq('client_id', clientId).gte('day', from).order('day')
    ]);
    return { plan: (p.data as Plan | null) || null, days: (d.data || []) as Day[], error: p.error || d.error };
}

function scoreColor(done: number, total: number) {
    if (!done) return 'bg-slate-800 text-slate-500';
    const pct = done / total;
    return pct >= 0.99 ? 'bg-green-500/30 text-green-200' : pct >= 0.5 ? 'bg-teal-400/25 text-teal-200' : 'bg-amber-500/20 text-amber-200';
}

function History({ plan, days, count }: { plan: Plan; days: Day[]; count: number }) {
    const { locale } = useT();
    const byDay = Object.fromEntries(days.map(d => [d.day, d]));
    return <div className="flex flex-wrap gap-1.5">
        {daysBack(count).map(key => {
            const { done, total } = dayScore(plan, byDay[key]);
            const date = new Date(`${key}T12:00:00`);
            return <div key={key} className={`flex w-11 flex-col items-center rounded-lg py-1.5 text-xs ${scoreColor(done, total)}`} title={`${done}/${total}`}>
                <span className="opacity-80">{date.toLocaleDateString(locale, { weekday: 'narrow' })}</span>
                <span className="font-bold">{done}/{total}</span>
            </div>;
        })}
    </div>;
}

/** Home card for the athlete: today's water and habits at a glance. */
export function NutritionPrompt({ clientId, onOpen }: { clientId: string; onOpen: () => void }) {
    const { t } = useT();
    const [plan, setPlan] = useState<Plan | null>(null);
    const [today, setToday] = useState<Day | undefined>();
    useEffect(() => {
        const key = localDay();
        void loadPlanAndDays(clientId, key).then(r => { setPlan(r.plan); setToday(r.days.find(d => d.day === key)); });
    }, [clientId]);
    if (!plan) return null;
    const { done, total } = dayScore(plan, today);
    return <button onClick={onOpen} className="card flex w-full items-center gap-3 text-start hover:border-teal-500/50">
        <span className="text-2xl" aria-hidden="true">🥗</span>
        <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("Today's nutrition")}</p>
            <p className="muted text-sm">💧 {liters(today?.water_ml || 0)} / {liters(plan.water_ml)} L · ✓ {done}/{total}{plan.calories ? ` · 🔥 ${Math.round(sumMacros(today?.foods || []).kcal)} / ${plan.calories} kcal` : ''}</p>
        </div>
        <span className="text-teal-300 rtl:rotate-180" aria-hidden="true">›</span>
    </button>;
}

export default function Nutrition({ clientId, isCoach }: { clientId: string; isCoach: boolean }) {
    const { t, locale } = useT();
    const [plan, setPlan] = useState<Plan | null>(null);
    const [days, setDays] = useState<Day[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    // Coach editor state
    const [water, setWater] = useState(2500);
    const [habits, setHabits] = useState<string[]>([]);
    const [newHabit, setNewHabit] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const [tab, setTab] = useState<'today' | 'meals' | 'foods' | 'supps' | 'tips' | 'me'>('today');
    const [meals, setMeals] = useState<Meal[]>([]);
    const [noteDraft, setNoteDraft] = useState<string | null>(null);
    const { all: supplementLibrary } = useSupplementLibrary();
    const [macros, setMacros] = useState({ calories: '', protein: '', carbs: '', fat: '' });
    const [goal, setGoal] = useState<Goal | ''>('');
    const [supps, setSupps] = useState<ChosenSupplement[]>([]);
    const [calc, setCalc] = useState({ weight: '', fat: '', lean: '', bmr: '', activity: 'moderate' as Activity, sex: '' as '' | 'male' | 'female', age: '', height: '' });
    const [calcInfo, setCalcInfo] = useState('');
    const [bodyInfo, setBodyInfo] = useState('');

    const todayKey = localDay();
    const from = useMemo(() => daysBack(14)[0], []);

    async function load() {
        setLoading(true);
        const r = await loadPlanAndDays(clientId, from);
        if (r.error) setMessage(r.error.message);
        setPlan(r.plan);
        setDays(r.days);
        if (r.plan) {
            setWater(r.plan.water_ml); setHabits(r.plan.habits); setNotes(r.plan.notes || '');
            setMacros({ calories: r.plan.calories ? String(r.plan.calories) : '', protein: r.plan.protein_g ? String(r.plan.protein_g) : '', carbs: r.plan.carbs_g ? String(r.plan.carbs_g) : '', fat: r.plan.fat_g ? String(r.plan.fat_g) : '' });
            setGoal(r.plan.goal || '');
            setSupps(Array.isArray(r.plan.supplements) ? r.plan.supplements : []);
            setMeals(Array.isArray(r.plan.meals) ? r.plan.meals : []);
        }
        else { setWater(2500); setHabits(SUGGESTIONS.slice(0, 3).map(s => t(s))); setNotes(''); }
        // Latest body weight, for the calorie calculator.
        if (isCoach) {
            const { data: w } = await supabase().from('body_assessments').select('measured_on,sex,age_years,height_cm,weight_kg,body_fat_pct,body_fat_kg,skeletal_muscle_kg,fat_free_mass_kg,bmr_kcal').eq('client_id', clientId).not('weight_kg', 'is', null).order('measured_on', { ascending: false }).limit(1).maybeSingle();
            if (w?.weight_kg) {
                const kg = Number(w.weight_kg);
                const pct = w.body_fat_pct != null ? Number(w.body_fat_pct) : null;
                const lean = w.fat_free_mass_kg != null ? Number(w.fat_free_mass_kg) : null;
                setCalc(c => ({ ...c, weight: String(Math.round(kg * 10) / 10), fat: pct != null ? String(Math.round(pct * 10) / 10) : '',
                    lean: lean != null ? String(Math.round(lean * 10) / 10) : '', bmr: w.bmr_kcal ? String(w.bmr_kcal) : '',
                    sex: w.sex === 'male' || w.sex === 'female' ? w.sex : c.sex, age: w.age_years ? String(w.age_years) : c.age, height: w.height_cm ? String(Number(w.height_cm)) : c.height }));
                const parts = [
                    w.age_years ? `${w.age_years} ${t('years')}` : '', w.height_cm ? `${Number(w.height_cm)} cm` : '', `${kg} kg`,
                    pct != null ? `${t('Fat')} ${pct}%` : '', w.skeletal_muscle_kg ? `${t('Muscle')} ${Number(w.skeletal_muscle_kg)} kg` : '',
                    w.bmr_kcal ? `TMB ${w.bmr_kcal} kcal` : ''
                ].filter(Boolean);
                setBodyInfo(`📊 ${t('Latest InBody')} (${new Date(`${w.measured_on}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}): ${parts.join(' · ')}`);
            }
        }
        setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, [clientId]);

    const today = days.find(d => d.day === todayKey);

    /** Save the note, then tell the coach on the phone (best effort). */
    async function sendNote(text: string) {
        const note = text.trim() || null;
        setNoteDraft(null);
        const ok = await saveToday({ day: todayKey, water_ml: today?.water_ml || 0, habits_done: today?.habits_done || [], foods: today?.foods || [], note });
        if (!ok) return;
        setMessage(t('Note sent to your coach.'));
        if (!note) return;
        const { data: { session } } = await supabase().auth.getSession();
        if (session) void fetch('/api/nutrition/note', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ day: todayKey }) }).catch(() => undefined);
    }

    async function saveToday(next: Day) {
        setDays(old => [...old.filter(d => d.day !== next.day), next]);
        const { error } = await supabase().from('nutrition_days').upsert({
            client_id: clientId, day: next.day, water_ml: next.water_ml, habits_done: next.habits_done, foods: next.foods || [], note: next.note ?? null, updated_at: new Date().toISOString()
        }, { onConflict: 'client_id,day' });
        if (error) { setMessage(t('Could not save. Check your connection and try again.')); return false; }
        return true;
    }

    /** Change today's entry, keeping everything else. */
    function patchToday(p: Partial<Day>) {
        void saveToday({ day: todayKey, water_ml: today?.water_ml || 0, habits_done: today?.habits_done || [], foods: today?.foods || [], note: today?.note ?? null, ...p });
    }

    /** "I ate this meal": ticks it and adds its foods to today's log (untick removes them). */
    function toggleMeal(index: number) {
        const mark = MEAL_MARK + index;
        const marks = today?.habits_done || [];
        const foods = today?.foods || [];
        if (marks.includes(mark)) {
            patchToday({ habits_done: marks.filter(h => h !== mark), foods: foods.filter(f => f.meal !== index) });
        } else {
            const meal = (plan?.meals || [])[index];
            const add = (meal?.items || []).filter((it): it is { id: string; g: number } => 'id' in it).map(it => ({ id: it.id, g: it.g, meal: index }));
            patchToday({ habits_done: [...marks, mark], foods: [...foods.filter(f => f.meal !== index), ...add].slice(-80) });
        }
    }

    function tapGlass(index: number) {
        const current = today?.water_ml || 0;
        const target = (index + 1) * GLASS_ML;
        const water_ml = current >= target ? index * GLASS_ML : target; // tap the last full glass to undo it
        patchToday({ water_ml });
    }

    function toggleHabit(habit: string) {
        const doneList = today?.habits_done || [];
        const habits_done = doneList.includes(habit) ? doneList.filter(h => h !== habit) : [...doneList, habit];
        patchToday({ habits_done });
    }

    function addFood(item: FoodItem) {
        patchToday({ foods: [...(today?.foods || []), item].slice(-80) });
        setMessage(t('Added to today.'));
    }
    function removeFood(index: number) {
        patchToday({ foods: (today?.foods || []).filter((_, i) => i !== index) });
    }
    function calculate() {
        const kg = Number(calc.weight);
        if (!(kg >= 30 && kg <= 300)) { setMessage(t('Enter the body weight (kg) first.')); return; }
        const lean = Number(calc.lean);
        const g = (goal || 'maintain') as Goal;
        if (!goal) setGoal('maintain');
        if (lean >= 20 && lean < kg) {
            const s = suggestTargetsFromLean(lean, g, calc.activity, Number(calc.bmr) || null);
            setMacros({ calories: String(s.calories), protein: String(s.protein), carbs: String(s.carbs), fat: String(s.fat) });
            setCalcInfo(t('Basal metabolism {bmr} kcal · daily expenditure {tdee} kcal · lean mass {lean} kg. Calculated from body composition.', { bmr: s.bmr, tdee: s.tdee, lean: Math.round(lean * 10) / 10 }));
        } else if (calc.sex && Number(calc.age) >= 18 && Number(calc.age) <= 100 && Number(calc.height) >= 120 && Number(calc.height) <= 230) {
            const s = suggestTargetsMifflin(kg, Number(calc.height), Number(calc.age), calc.sex, g, calc.activity);
            setMacros({ calories: String(s.calories), protein: String(s.protein), carbs: String(s.carbs), fat: String(s.fat) });
            setCalcInfo(t('Basal metabolism {bmr} kcal · daily expenditure {tdee} kcal. Calculated from sex, age, height and weight (Mifflin-St Jeor). It is an estimate: adjust after 2-3 weeks.', { bmr: s.bmr, tdee: s.tdee }));
        } else {
            const s = suggestTargets(kg, g, calc.activity);
            setMacros({ calories: String(s.calories), protein: String(s.protein), carbs: String(s.carbs), fat: String(s.fat) });
            setCalcInfo(t('Calculated from body weight only. Add the lean mass for a more precise result.'));
        }
        setMessage('');
    }
    const num = (v: string, max: number) => { const n = Math.round(Number(v)); return n > 0 && n <= max ? n : null; };

    async function savePlan() {
        setSaving(true);
        setMessage('');
        const clean = habits.map(h => h.trim()).filter(Boolean).slice(0, 10);
        const { error } = await supabase().from('nutrition_plans').upsert({
            client_id: clientId, water_ml: water, habits: clean, notes: notes.trim() || null, updated_at: new Date().toISOString(),
            calories: num(macros.calories, 8000), protein_g: num(macros.protein, 600), carbs_g: num(macros.carbs, 1200), fat_g: num(macros.fat, 400), goal: goal || null,
            meals: cleanMeals(meals),
            supplements: supps.map(s => ({ id: s.id, ...(s.dose?.trim() ? { dose: s.dose.trim() } : {}), ...(s.timing?.trim() ? { timing: s.timing.trim() } : {}), ...(s.note?.trim() ? { note: s.note.trim() } : {}) }))
        }, { onConflict: 'client_id' });
        setSaving(false);
        if (error) { setMessage(error.message); return; }
        setMessage(t('Nutrition plan saved. The client sees it now.'));
        await load();
    }

    function addHabit(text: string) {
        const clean = text.trim();
        if (!clean || habits.includes(clean) || habits.length >= 10) return;
        setHabits([...habits, clean]);
        setNewHabit('');
    }

    if (loading) return <section className="card"><p className="muted">{t('Loading...')}</p></section>;

    const tabs = <div className="space-y-2">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-800 p-1 md:grid-cols-6">
            {([['today', isCoach ? 'Plan' : 'Today', '🎯'], ['meals', 'Meal plan', '🍱'], ['foods', 'Foods', '🍽️'], ['supps', 'Supplements', '💊'], ['tips', 'Tips', '💡'], ['me', isCoach ? 'Client info' : 'About me', '🧑‍🍳']] as const).map(([id, label, icon]) =>
                <button key={id} type="button" onClick={() => setTab(id)}
                    className={`rounded-lg py-2 text-sm font-semibold ${tab === id ? 'bg-teal-400 text-slate-950' : 'text-slate-300'}`}>{icon} {t(label)}</button>)}
        </div>
        {plan && <a className="btn2 inline-flex items-center gap-2 text-sm" href={`/nutrition-report${isCoach ? `?client=${clientId}` : ''}`} target="_blank" rel="noopener">📄 {t('Nutrition PDF (tips and supplements)')}</a>}
    </div>;
    if (tab === 'foods') return <section className="space-y-4">{tabs}<div className="card space-y-3">
        <h2 className="text-lg font-bold">🍽️ {t('Food guide')}</h2>
        <FoodGuide onAdd={!isCoach && plan ? addFood : undefined} />
        {message && <p role="status" className="text-sm text-green-300">{message}</p>}
    </div></section>;
    if (tab === 'supps') return <section className="space-y-4">{tabs}<div className="card space-y-3">
        {isCoach ? <>
            <h2 className="text-lg font-bold">💊 {t('Supplements')} ({supps.length})</h2>
            <p className="text-xs text-slate-400">{t('Tick the ones for this client. Tap a name to read what it is for. Dose and time are optional (the usual ones are shown).')}</p>
            <SupplementPicker value={supps} onChange={setSupps} library={supplementLibrary} />
            <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={savePlan} disabled={saving}>{saving ? t('Please wait...') : t('Save supplements')}</button>
                {(plan?.supplements || []).length > 0 && <a className="btn2" href={`/supplement-guide?client=${clientId}`} target="_blank" rel="noopener">📄 {t('Supplements PDF for the client')}</a>}
            </div>
        </> : <>
            <h2 className="text-lg font-bold">💊 {t('My supplements')}</h2>
            {(plan?.supplements || []).length
                ? <><SupplementList chosen={plan!.supplements} library={supplementLibrary} />
                    <a className="btn2 inline-flex text-sm" href="/supplement-guide" target="_blank" rel="noopener">📄 {t('Save as PDF')}</a></>
                : <p className="muted text-sm">{t('Your coach has not recommended supplements.')}</p>}
        </>}
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </div></section>;
    if (tab === 'me') return <section className="space-y-4">{tabs}<FoodProfileCard clientId={clientId} isCoach={isCoach} /></section>;
    if (tab === 'meals' && isCoach) return <section className="space-y-4">{tabs}
        <FoodProfileCard clientId={clientId} isCoach compact />
        <div className="card space-y-3">
            <div>
                <h2 className="text-lg font-bold">🍱 {t('Meal plan')}</h2>
                <p className="muted text-sm">{t('What to eat in each meal, with amounts. The client sees it as cards and ticks each meal eaten.')}</p>
            </div>
            <MealPlanEditor value={meals} onChange={setMeals} goal={goal || null}
                targets={{ calories: num(macros.calories, 8000), protein_g: num(macros.protein, 600), carbs_g: num(macros.carbs, 1200), fat_g: num(macros.fat, 400), goal: goal || null }} />
            <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={savePlan} disabled={saving}>{saving ? t('Please wait...') : t('Save meal plan')}</button>
                <SendMealPlanWhatsApp clientId={clientId} meals={cleanMeals(meals)} />
            </div>
            {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
        </div>
    </section>;
    if (tab === 'meals') return <section className="space-y-4">{tabs}<div className="card space-y-3">
        <h2 className="text-lg font-bold">🍱 {t('My meal plan')}</h2>
        <MealPlanView meals={plan?.meals || []} eaten={eatenMeals(today)} onToggle={plan ? toggleMeal : undefined} />
        {message && <p role="status" className="text-sm text-amber-200">{message}</p>}
    </div></section>;
    if (tab === 'tips') return <section className="space-y-4">{tabs}<NutritionTips goal={(isCoach ? goal || null : plan?.goal) || null} /></section>;

    // ---------- Coach ----------
    if (isCoach) {
        const last7 = daysBack(7).map(k => plan ? dayScore(plan, days.find(d => d.day === k)) : { done: 0, total: 1 });
        const avg = plan ? Math.round(100 * last7.reduce((a, s) => a + s.done / s.total, 0) / 7) : 0;
        const waterOptions = Array.from({ length: 15 }, (_, i) => 1000 + i * 250);
        const logged = daysBack(7).map(k => days.find(d => d.day === k)).filter(d => d?.foods?.length).map(d => sumMacros(d!.foods!));
        const avgLog = logged.length ? { kcal: Math.round(logged.reduce((a, m) => a + m.kcal, 0) / logged.length), p: Math.round(logged.reduce((a, m) => a + m.p, 0) / logged.length) } : null;
        const goalName: Record<Goal, string> = { lose: t('Lose fat'), maintain: t('Maintain'), gain: t('Gain muscle') };
        return <section className="space-y-4">
            {tabs}
            {avgLog && <div className="card space-y-1">
                <h2 className="text-lg font-bold">🍽️ {t('Food log')}</h2>
                <p className="text-sm text-slate-300">{t('Last 7 days ({count} days logged): average {kcal} kcal and {protein} g protein per day.', { count: logged.length, kcal: avgLog.kcal, protein: avgLog.p })}</p>
            </div>}
            {days.some(d => d.note) && <div className="card space-y-2">
                <h2 className="text-lg font-bold">💬 {t('Notes from the client')}</h2>
                {[...days].filter(d => d.note).sort((a, b) => b.day.localeCompare(a.day)).map(d => <div key={d.day} className="rounded-lg bg-slate-800 p-2 text-sm">
                    <p className="text-xs text-slate-400">{new Date(`${d.day}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}{(plan?.meals || []).length ? ` · 🍱 ${t('{done} of {total} meals', { done: eatenMeals(d).length, total: (plan?.meals || []).length })}` : ''}</p>
                    <p className="whitespace-pre-wrap">{d.note}</p>
                </div>)}
            </div>}
            {plan && <div className="card space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold">{t('Last 14 days')}</h2>
                    <p className="text-sm text-slate-300">{t('Last 7 days: {pct}% of goals done', { pct: avg })}</p>
                </div>
                <History plan={plan} days={days} count={14} />
            </div>}

            <div className="card space-y-4">
                <div>
                    <h2 className="text-lg font-bold">{plan ? t('Nutrition plan') : t('Create a simple nutrition plan')}</h2>
                    <p className="muted text-sm">{t('A water goal and a few daily habits. The client ticks them every day.')}</p>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-700 p-3">
                    <label className="label">🎯 {t('Daily targets (calories and macros)')}</label>
                    <div className="grid gap-2 md:grid-cols-3">
                        <label className="text-xs text-slate-400">{t('Goal')}
                            <select value={goal} onChange={e => setGoal(e.target.value as Goal | '')}>
                                <option value="">-</option>
                                {(['lose', 'maintain', 'gain'] as Goal[]).map(g => <option key={g} value={g}>{goalName[g]}</option>)}
                            </select>
                        </label>
                        <label className="text-xs text-slate-400">{t('Body weight (kg)')}
                            <input type="number" min={30} max={300} step="0.1" value={calc.weight} onChange={e => {
                                setCalc({ ...calc, weight: e.target.value });
                            }} />
                        </label>
                        <label className="text-xs text-slate-400">{t('Activity')}
                            <select value={calc.activity} onChange={e => setCalc({ ...calc, activity: e.target.value as Activity })}>
                                <option value="low">{t('Low (desk job, trains 2-3x)')}</option>
                                <option value="moderate">{t('Moderate (trains 3-5x)')}</option>
                                <option value="high">{t('High (active job or trains 6x+)')}</option>
                            </select>
                        </label>
                    </div>
                    <div className="grid gap-2 md:grid-cols-3">
                        <label className="text-xs text-slate-400">{t('Body fat (%)')}
                            <input type="number" min={3} max={70} step="0.1" value={calc.fat} placeholder={t('optional')} onChange={e => {
                                setCalc({ ...calc, fat: e.target.value });
                            }} />
                        </label>
                        <label className="text-xs text-slate-400">{t('Lean mass (kg)')}
                            <input type="number" min={20} max={200} step="0.1" value={calc.lean} placeholder={t('optional')} onChange={e => {
                                setCalc({ ...calc, lean: e.target.value });
                            }} />
                        </label>
                        <label className="text-xs text-slate-400">{t('Basal metabolism - BMR (kcal)')}
                            <input type="number" min={500} max={5000} value={calc.bmr} placeholder={t('optional, from InBody')} onChange={e => setCalc({ ...calc, bmr: e.target.value })} />
                        </label>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        <label className="text-xs text-slate-400">{t('Sex')}
                            <select value={calc.sex} onChange={e => setCalc({ ...calc, sex: e.target.value as '' | 'male' | 'female' })}>
                                <option value="">-</option><option value="male">{t('Male')}</option><option value="female">{t('Female')}</option>
                            </select>
                        </label>
                        <label className="text-xs text-slate-400">{t('Age')}<input type="number" min={18} max={100} value={calc.age} onChange={e => setCalc({ ...calc, age: e.target.value })} /></label>
                        <label className="text-xs text-slate-400">{t('Height (cm)')}<input type="number" min={120} max={230} value={calc.height} onChange={e => setCalc({ ...calc, height: e.target.value })} /></label>
                    </div>
                    {bodyInfo && <p className="text-xs text-slate-300">{bodyInfo}</p>}
                    <p className="text-xs text-slate-400">{t('Filled in from the latest InBody/assessment when there is one. Lean mass is typed by you; the targets use it when filled in.')}</p>
                    <button type="button" className="btn2 text-sm" onClick={calculate}>🧮 {t('Calculate targets')}</button>
                    {calcInfo && <p className="text-xs text-teal-300">{calcInfo}</p>}
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                        <label className="text-xs text-slate-400">🔥 {t('Calories')} (kcal)<input type="number" min={800} max={8000} value={macros.calories} onChange={e => setMacros({ ...macros, calories: e.target.value })} /></label>
                        <label className="text-xs text-slate-400">🍗 {t('Protein')} (g)<input type="number" min={0} max={600} value={macros.protein} onChange={e => setMacros({ ...macros, protein: e.target.value })} /></label>
                        <label className="text-xs text-slate-400">🍚 {t('Carbs')} (g)<input type="number" min={0} max={1200} value={macros.carbs} onChange={e => setMacros({ ...macros, carbs: e.target.value })} /></label>
                        <label className="text-xs text-slate-400">🥑 {t('Fat')} (g)<input type="number" min={0} max={400} value={macros.fat} onChange={e => setMacros({ ...macros, fat: e.target.value })} /></label>
                    </div>
                    <p className="text-xs text-slate-400">{t('With body composition: BMR from lean mass (or InBody) × activity, -20% to lose fat or +10% to gain; protein 2.2-2.6 g per kg of lean mass. Fat 25% of calories, carbs the rest. Adjust after 2-3 weeks by results. Leave empty to not show targets.')}</p>
                </div>

                <div>
                    <label className="label">💧 {t('Water per day')}</label>
                    <select value={water} onChange={e => setWater(Number(e.target.value))} className="!w-auto">
                        {waterOptions.map(ml => <option key={ml} value={ml}>{liters(ml)} L ({t('{count} glasses', { count: Math.ceil(ml / GLASS_ML) })})</option>)}
                    </select>
                </div>

                <div className="space-y-2">
                    <label className="label">✓ {t('Daily habits (up to 10)')}</label>
                    {habits.map((h, i) => <div key={i} className="flex gap-2">
                        <input value={h} maxLength={120} onChange={e => setHabits(habits.map((x, j) => j === i ? e.target.value : x))} />
                        <button className="btn2 px-3" onClick={() => setHabits(habits.filter((_, j) => j !== i))} aria-label={t('Remove')}>✕</button>
                    </div>)}
                    {habits.length < 10 && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); addHabit(newHabit); }}>
                        <input placeholder={t('New habit, e.g. "Breakfast with eggs"')} value={newHabit} maxLength={120} onChange={e => setNewHabit(e.target.value)} />
                        <button className="btn2 whitespace-nowrap" disabled={!newHabit.trim()}>+ {t('Add')}</button>
                    </form>}
                    <div className="flex flex-wrap gap-1.5">
                        {SUGGESTIONS.map(s => t(s)).filter(s => !habits.includes(s)).map(s =>
                            <button key={s} type="button" onClick={() => addHabit(s)} className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300 hover:border-teal-400">+ {s}</button>)}
                    </div>
                </div>

                <div>
                    <label className="label">📝 {t('Guidance for the client (optional)')}</label>
                    <textarea rows={4} maxLength={3000} value={notes} onChange={e => setNotes(e.target.value)}
                        placeholder={t('e.g. Breakfast: 3 eggs + fruit. Lunch: rice, chicken and salad.')} />
                </div>

                <button className="btn" onClick={savePlan} disabled={saving}>{saving ? t('Please wait...') : t('Save plan')}</button>
                {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
            </div>
        </section>;
    }

    // ---------- Athlete ----------
    if (!plan) return <section className="space-y-4">{tabs}<div className="card space-y-2">
        <h2 className="text-lg font-bold">🥗 {t('Nutrition')}</h2>
        <p className="muted">{t('Your coach has not set your nutrition goals yet.')}</p>
    </div></section>;

    const glasses = Math.ceil(plan.water_ml / GLASS_ML);
    const drank = today?.water_ml || 0;
    const { done, total } = dayScore(plan, today);
    const eaten = sumMacros(today?.foods || []);
    const targets = { calories: plan.calories, protein_g: plan.protein_g, carbs_g: plan.carbs_g, fat_g: plan.fat_g, goal: plan.goal };
    return <section className="space-y-4">
        {tabs}
        {hasTargets(targets) && <div className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">🎯 {t('My targets today')}</h2>
                <button className="btn text-sm" onClick={() => setTab('foods')}>+ {t('Add food')}</button>
            </div>
            {(today?.foods || []).length ? <MacroBars eaten={eaten} targets={targets} /> : <TargetsCard targets={targets} />}
            {plan.protein_g ? <ProteinHelper missing={plan.protein_g - eaten.p} /> : null}
            <FoodLog items={today?.foods || []} onRemove={removeFood} />
        </div>}
        {(plan.meals || []).length > 0 && <button type="button" onClick={() => setTab('meals')} className="card flex w-full items-center gap-3 text-start hover:border-teal-500/50">
            <span className="text-2xl" aria-hidden="true">🍱</span>
            <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t('My meal plan')}</span>
                <span className="muted block text-sm">{t('{done} of {total} meals today', { done: eatenMeals(today).length, total: (plan.meals || []).length })}</span>
            </span>
            <span className="text-teal-300 rtl:rotate-180" aria-hidden="true">›</span>
        </button>}
        <div className="card space-y-1">
            <p className="text-sm text-slate-400">{t('Today')}</p>
            <p className="text-3xl font-bold">{done}<span className="text-lg text-slate-400"> / {total}</span></p>
            <p className="muted text-sm">{done === total ? `🎉 ${t('All goals done today!')}` : t('Tap to tick what you did today.')}</p>
        </div>

        <div className="card space-y-3">
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">💧 {t('Water')}</h2>
                <p className={drank >= plan.water_ml ? 'font-semibold text-green-300' : 'text-slate-300'}>{liters(drank)} / {liters(plan.water_ml)} L</p>
            </div>
            <p className="muted text-xs">{t('Each glass = 250 ml. Tap a glass when you drink it.')}</p>
            <div className="flex flex-wrap gap-2">
                {Array.from({ length: glasses }, (_, i) => {
                    const full = drank >= (i + 1) * GLASS_ML;
                    return <button key={i} type="button" onClick={() => tapGlass(i)} aria-pressed={full} aria-label={t('Glass {n}', { n: i + 1 })}
                        className={`flex h-12 w-10 items-center justify-center rounded-b-xl rounded-t-sm border-2 text-lg transition-colors ${full ? 'border-sky-400 bg-sky-400/30' : 'border-slate-600 bg-transparent'}`}>
                        {full ? '💧' : ''}
                    </button>;
                })}
            </div>
        </div>

        {plan.habits.length > 0 && <div className="card space-y-2">
            <h2 className="text-lg font-bold">✓ {t('Daily habits')}</h2>
            {plan.habits.map(h => {
                const checked = (today?.habits_done || []).includes(h);
                return <button key={h} type="button" onClick={() => toggleHabit(h)} aria-pressed={checked}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-start ${checked ? 'border-green-500/40 bg-green-500/10' : 'border-slate-700 bg-slate-800/60'}`}>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-bold ${checked ? 'border-green-400 bg-green-400 text-slate-950' : 'border-slate-500'}`}>{checked ? '✓' : ''}</span>
                    <span className={checked ? 'text-green-100' : ''}>{h}</span>
                </button>;
            })}
        </div>}

        {(plan.supplements || []).length > 0 && <button type="button" onClick={() => setTab('supps')} className="card flex w-full items-center gap-3 text-start hover:border-teal-500/50">
            <span className="text-2xl" aria-hidden="true">💊</span>
            <span className="min-w-0 flex-1 font-semibold">{t('My supplements')} ({plan.supplements.length})</span>
            <span className="text-teal-300 rtl:rotate-180" aria-hidden="true">›</span>
        </button>}

        {plan.notes && <div className="card space-y-2">
            <h2 className="text-lg font-bold">📝 {t('Guidance from your coach')}</h2>
            <p className="whitespace-pre-wrap text-slate-200">{plan.notes}</p>
        </div>}

        <div className="card space-y-2">
            <h2 className="text-lg font-bold">💬 {t('Note to my coach')}</h2>
            <p className="muted text-xs">{t('What you ate off the plan, how you felt, questions. Your coach reads it.')}</p>
            <textarea rows={3} maxLength={1000} value={noteDraft ?? today?.note ?? ''} onChange={e => setNoteDraft(e.target.value)}
                placeholder={t('e.g. Lunch at a restaurant: burger and fries. Very hungry at night.')} />
            {noteDraft !== null && noteDraft !== (today?.note ?? '') && <button type="button" className="btn text-sm" onClick={() => void sendNote(noteDraft)}>{t('Send note')}</button>}
        </div>

        <div className="card space-y-2">
            <h2 className="text-lg font-bold">{t('Last 7 days')}</h2>
            <History plan={plan} days={days} count={7} />
        </div>
        {message && <p role="status" className="text-sm text-amber-200">{message}</p>}
    </section>;
}
