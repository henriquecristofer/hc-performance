'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import { musclePct } from '@/lib/inbody';
import { EXAMPLE_DAYS, FOODS, FOOD_BY_ID, PLATE, TIPS, macrosFor, type Goal, type Lang3 } from '@/lib/foods';
import type { ChosenSupplement } from '@/lib/supplements';
import { mealMacros, planMacros, type Meal } from '@/components/NutritionMeals';
import { useSupplementLibrary } from '@/components/SupplementLibrary';

const GOLD = '#bf9140';
const PLATE_COLORS = ['#4d9a5b', '#c0603f', '#d9a640'];

type Body = {
    measured_on: string; age_years: number | null; height_cm: number | null; weight_kg: number | null;
    body_fat_pct: number | null; body_fat_kg: number | null; skeletal_muscle_kg: number | null;
    fat_free_mass_kg: number | null; bmr_kcal: number | null;
};
type Plan = {
    water_ml: number; habits: string[]; notes: string | null; calories: number | null; protein_g: number | null;
    carbs_g: number | null; fat_g: number | null; goal: Goal | null; supplements: ChosenSupplement[]; meals?: Meal[];
};

/** Printable nutrition guide for the client: InBody data, daily targets, tips, example day and supplements. */
export default function NutritionReportPage() {
    const { t, lang, locale } = useT();
    const L = (x: Lang3) => x[lang as keyof Lang3] || x.en;
    const [clientId, setClientId] = useState('');
    const [isCoach, setIsCoach] = useState(false);
    const [clientName, setClientName] = useState('');
    const [body, setBody] = useState<Body | null>(null);
    const [plan, setPlan] = useState<Plan | null>(null);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const brand = useBrand(clientId, !!clientId);
    const { all: library } = useSupplementLibrary();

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
            const [person, b, p] = await Promise.all([
                db.from('profiles').select('full_name').eq('id', id).maybeSingle(),
                db.from('body_assessments').select('measured_on,age_years,height_cm,weight_kg,body_fat_pct,body_fat_kg,skeletal_muscle_kg,fat_free_mass_kg,bmr_kcal')
                    .eq('client_id', id).order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle(),
                db.from('nutrition_plans').select('water_ml,habits,notes,calories,protein_g,carbs_g,fat_g,goal,supplements,meals').eq('client_id', id).maybeSingle()
            ]);
            if (p.error) { setError(p.error.message); setLoading(false); return; }
            setClientName(person.data?.full_name || '');
            setBody((b.data || null) as Body | null);
            setPlan((p.data || null) as Plan | null);
            setLoading(false);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const msgKey = `hc-nutrition-msg:${clientId}`;
    useEffect(() => {
        if (!clientId) return;
        try { setMessage(localStorage.getItem(msgKey) || ''); } catch { /* ignore */ }
    }, [clientId, msgKey]);

    if (error) return <main className="p-8">{error}</main>;

    const fmtDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    const num = (v: number | null | undefined) => v == null ? null : Number(v);
    const lean = body ? num(body.fat_free_mass_kg) : null;
    const fatKg = body ? num(body.body_fat_kg) ?? (body.weight_kg && body.body_fat_pct != null ? Math.round(Number(body.weight_kg) * Number(body.body_fat_pct) / 10) / 10 : null) : null;
    const bodyItems: [string, number | null, string][] = body ? [
        [t('Age'), num(body.age_years), t('years')],
        [t('Height'), num(body.height_cm), 'cm'],
        [t('Weight'), num(body.weight_kg), 'kg'],
        [t('Body fat'), num(body.body_fat_pct), '%'],
        [t('Body fat mass'), fatKg, 'kg'],
        [t('Skeletal muscle mass'), num(body.skeletal_muscle_kg), 'kg'],
        [t('Muscle mass (%)'), musclePct(body.skeletal_muscle_kg, body.weight_kg), '%'],
        [t('Fat-free mass'), lean, 'kg'],
        [t('Basal metabolic rate'), num(body.bmr_kcal), 'kcal'],
    ] : [];
    const shownBody = bodyItems.filter(([, v]) => v != null);

    const goal = plan?.goal || null;
    const goalName: Record<Goal, string> = { lose: t('Lose fat'), maintain: t('Maintain'), gain: t('Gain muscle') };
    const hasTargets = !!(plan?.calories || plan?.protein_g);
    const perMeal = plan?.protein_g ? Math.round(plan.protein_g / 4) : null;

    // Best protein sources, by protein per usual portion.
    const proteinFoods = FOODS.filter(f => f.cat === 'protein' || f.cat === 'dairy')
        .map(f => ({ f, m: macrosFor(f, f.portion) }))
        .sort((a, b) => b.m.p - a.m.p).slice(0, 10);

    const tips = [...TIPS.general, ...(goal ? TIPS[goal] : [])];
    const myMeals = plan?.meals || [];
    const myTotal = planMacros(myMeals);
    const example = goal && !myMeals.length ? EXAMPLE_DAYS[goal].map(meal => {
        const items = meal.items.map(i => ({ i, f: FOOD_BY_ID.get(i.id) })).filter(x => x.f);
        const m = items.reduce((a, x) => { const r = macrosFor(x.f!, x.i.g); return { kcal: a.kcal + r.kcal, p: a.p + r.p }; }, { kcal: 0, p: 0 });
        return { meal, items, m };
    }) : [];
    const exampleTotal = example.reduce((a, x) => ({ kcal: a.kcal + x.m.kcal, p: a.p + x.m.p }), { kcal: 0, p: 0 });

    const byId = new Map(library.map(s => [s.id, s]));
    const supps = (plan?.supplements || []).map(c => ({ c, s: byId.get(c.id) })).filter(x => x.s);

    let acc = 0;
    const plateGradient = PLATE.map((p, i) => { const from = acc; acc += p.share; return `${PLATE_COLORS[i]} ${from}% ${acc}%`; }).join(',');

    return (
        <div className="print-page">
            <div className="no-print print-toolbar flex-col !items-stretch">
                <div className="flex flex-wrap items-center gap-3">
                    <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                    <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
                </div>
                {isCoach && plan && <div className="space-y-2">
                    <label className="block font-semibold">{t('Message to your client (appears on the report)')}</label>
                    <textarea rows={3} className="!bg-white !text-neutral-900 !border-neutral-300" value={message} maxLength={800}
                        onChange={e => { setMessage(e.target.value); try { localStorage.setItem(msgKey, e.target.value); } catch { /* ignore */ } }}
                        placeholder={t('e.g. Focus on protein at every meal this month...')} />
                </div>}
            </div>

            <article className="print-sheet report-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="" />
                        <h1>{t('Nutrition guide')}</h1>
                        <p className="print-meta">{clientName}</p>
                    </div>
                    <div className="print-right">
                        <p>{fmtDate(new Date().toISOString().slice(0, 10))}</p>
                        {goal && <p>{t('Goal')}: <strong>{goalName[goal]}</strong></p>}
                    </div>
                </header>

                {loading ? <p>{t('Loading...')}</p> : !plan ? <p className="nr-empty">{t('No nutrition plan yet.')}</p> : <>
                    {shownBody.length > 0 && <section className="nr-block">
                        <h2>📊 {t('Your body today')} <span className="nr-small">· InBody {fmtDate(body!.measured_on)}</span></h2>
                        <div className="nr-grid">
                            {shownBody.map(([label, v, unit]) => <div key={label} className="nr-kpi">
                                <p className="nr-kpi-v" dir="ltr">{v}<span> {unit}</span></p>
                                <p>{label}</p>
                            </div>)}
                        </div>
                    </section>}

                    {hasTargets && <section className="nr-block">
                        <h2>🎯 {t('Your daily targets')}</h2>
                        <div className="nr-grid nr-grid-4">
                            {plan.calories ? <div className="nr-kpi nr-gold"><p className="nr-kpi-v">{plan.calories}<span> kcal</span></p><p>🔥 {t('Calories')}</p></div> : null}
                            {plan.protein_g ? <div className="nr-kpi"><p className="nr-kpi-v">{plan.protein_g}<span> g</span></p><p>🍗 {t('Protein')}</p></div> : null}
                            {plan.carbs_g ? <div className="nr-kpi"><p className="nr-kpi-v">{plan.carbs_g}<span> g</span></p><p>🍚 {t('Carbs')}</p></div> : null}
                            {plan.fat_g ? <div className="nr-kpi"><p className="nr-kpi-v">{plan.fat_g}<span> g</span></p><p>🥑 {t('Fat')}</p></div> : null}
                        </div>
                        <p className="nr-text">💧 {t('Water')}: <strong>{(plan.water_ml / 1000).toLocaleString(locale)} L</strong> {t('per day')}
                            {perMeal ? <> · 🍗 {t('About {g} g of protein per meal (4 meals).', { g: perMeal })}</> : null}</p>
                    </section>}

                    <section className="nr-block nr-plate">
                        <div className="nr-plate-img" style={{ background: `conic-gradient(${plateGradient})` }} aria-hidden="true" />
                        <div>
                            <h2>🍽️ {t('The ideal plate')}</h2>
                            {PLATE.map((p, i) => <p key={i} className="nr-text"><span className="nr-dot" style={{ background: PLATE_COLORS[i] }} />
                                <strong>{p.share}% {L(p.name)}</strong> {p.emoji} – {L(p.examples)}</p>)}
                        </div>
                    </section>

                    <section className="nr-block">
                        <h2>🍗 {t('Best protein sources')}</h2>
                        <table className="nr-table">
                            <thead><tr><th>{t('Food')}</th><th>{t('Portion')}</th><th>{t('Protein')}</th><th>kcal</th></tr></thead>
                            <tbody>{proteinFoods.map(({ f, m }) => <tr key={f.id}>
                                <td>{f.emoji} {L(f.name)}</td>
                                <td>{L(f.portionName)} ({f.portion} {f.ml ? 'ml' : 'g'})</td>
                                <td><strong>{Math.round(m.p)} g</strong></td>
                                <td>{Math.round(m.kcal)}</td>
                            </tr>)}</tbody>
                        </table>
                    </section>

                    <section className="nr-block">
                        <h2>💡 {t('Tips')}</h2>
                        <ul className="nr-list">{tips.map((x, i) => <li key={i}><span aria-hidden="true">{x.emoji}</span> {L(x.text)}</li>)}</ul>
                    </section>

                    {(plan.habits || []).length > 0 && <section className="nr-block">
                        <h2>✅ {t('Daily habits')}</h2>
                        <ul className="nr-list">{plan.habits.map((h, i) => <li key={i}>☐ {h}</li>)}</ul>
                    </section>}

                    {myMeals.length > 0 && <section className="nr-block">
                        <h2>🍱 {t('My meal plan')} <span className="nr-small">· ≈ {Math.round(myTotal.kcal)} kcal · P {Math.round(myTotal.p)} g · C {Math.round(myTotal.c)} g · G {Math.round(myTotal.f)} g</span></h2>
                        {myMeals.map((meal, i) => {
                            const m = mealMacros(meal);
                            return <div key={i} className="nr-meal">
                                <p><strong>{meal.time ? `${meal.time} · ` : ''}{meal.name}</strong> {m.kcal > 0 && <span className="nr-small">≈ {Math.round(m.kcal)} kcal · {Math.round(m.p)} g {t('Protein').toLowerCase()}</span>}</p>
                                <p className="nr-text">{meal.items.map(it => { if ('text' in it) return it.text; const f = FOOD_BY_ID.get(it.id); return f ? `${f.emoji} ${L(f.name)} ${it.g}${f.ml ? 'ml' : 'g'}` : ''; }).filter(Boolean).join(' · ')}</p>
                                {meal.note && <p className="nr-small">📝 {meal.note}</p>}
                            </div>;
                        })}
                    </section>}

                    {example.length > 0 && <section className="nr-block">
                        <h2>📅 {t('Example day')} <span className="nr-small">· ≈ {Math.round(exampleTotal.kcal)} kcal · {Math.round(exampleTotal.p)} g {t('Protein').toLowerCase()}</span></h2>
                        {example.map(({ meal, items, m }, i) => <div key={i} className="nr-meal">
                            <p><strong>{L(meal.meal)}</strong> <span className="nr-small">≈ {Math.round(m.kcal)} kcal · {Math.round(m.p)} g</span></p>
                            <p className="nr-text">{items.map(({ i: it, f }) => `${f!.emoji} ${L(f!.name)} ${it.g}${f!.ml ? 'ml' : 'g'}`).join(' · ')}</p>
                        </div>)}
                        <p className="nr-small">{t('An example to guide you; adjust portions to your targets.')}</p>
                    </section>}

                    {supps.length > 0 && <section className="nr-block">
                        <h2>💊 {t('Supplements')}</h2>
                        {supps.map(({ c, s }) => <div key={c.id} className="nr-supp">
                            <p><strong>{s!.emoji} {L(s!.name)}</strong></p>
                            {L(s!.what) && <p className="nr-text">{L(s!.what)}</p>}
                            <p className="nr-text"><span className="nr-label">{t('Dose')}:</span> {c.dose || L(s!.dose)} · <span className="nr-label">{t('When')}:</span> {c.timing || L(s!.timing)}</p>
                            {c.note && <p className="nr-text">📝 {c.note}</p>}
                            {s!.caution && <p className="nr-small">⚠️ {L(s!.caution)}</p>}
                        </div>)}
                    </section>}

                    {plan.notes && <section className="nr-block">
                        <h2>📝 {t('Notes')}</h2>
                        <p className="nr-text nr-pre">{plan.notes}</p>
                    </section>}

                    {message.trim() && <section className="nr-message">
                        <h2>{t('Message from your coach')}</h2>
                        <p>{message}</p>
                    </section>}

                    <p className="nr-small nr-disclaimer">{t('General guidance for healthy adults. It does not replace a doctor or dietitian. If you have a health condition, take medicine or are pregnant, check with your doctor first.')}</p>
                </>}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · Private personal training · Strength &amp; performance
                </footer>
            </article>
            <style>{`
                .nr-block{margin-bottom:18px;break-inside:avoid}
                .nr-block h2,.nr-message h2{font-size:14px;font-weight:700;color:#171717;border-inline-start:4px solid ${GOLD};padding:4px 10px;background:#fbf6e9;margin-bottom:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .nr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
                .nr-grid-4{grid-template-columns:repeat(4,1fr);margin-bottom:8px}
                .nr-kpi{border:1px solid #eadbb8;border-radius:10px;padding:8px;text-align:center;font-size:12px;color:#525252}
                .nr-gold{background:#fbf6e9;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .nr-kpi-v{font-size:20px;font-weight:800;color:#171717;line-height:1.2}
                .nr-kpi-v span{font-size:12px;font-weight:600;color:#525252}
                .nr-text{font-size:13px;color:#262626;line-height:1.5}
                .nr-pre{white-space:pre-wrap}
                .nr-small{font-size:12px;color:#737373;font-weight:400}
                .nr-label{color:#737373}
                .nr-plate{display:flex;gap:18px;align-items:center}
                .nr-plate>div:last-child{flex:1}
                .nr-plate-img{width:120px;height:120px;border-radius:50%;flex:none;border:6px solid #f5f5f5;box-shadow:0 0 0 1px #d4d4d4;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .nr-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-end:6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .nr-table{width:100%;border-collapse:collapse;font-size:12.5px}
                .nr-table th{text-align:start;font-size:11px;color:#737373;font-weight:600;border-bottom:1px solid #d4d4d4;padding:5px 6px}
                .nr-table td{border-bottom:1px solid #e5e5e5;padding:5px 6px;color:#262626}
                .nr-list{font-size:13px;color:#262626;line-height:1.5;display:grid;gap:4px;padding:0;list-style:none}
                .nr-meal{border-bottom:1px solid #eee;padding:6px 0;font-size:13px;color:#171717}
                .nr-supp{border:1px solid #e5e5e5;border-radius:10px;padding:8px 10px;margin-bottom:6px;font-size:13px;color:#171717;break-inside:avoid}
                .nr-message{border:1px solid #e5c06a;border-radius:10px;padding:12px;margin-top:8px;break-inside:avoid}
                .nr-message p{font-size:14px;color:#262626;white-space:pre-wrap;margin-top:6px}
                .nr-empty{color:#737373;font-size:14px;margin:12px 0}
                .nr-disclaimer{margin-top:12px}
                @media (max-width:640px){.nr-grid,.nr-grid-4{grid-template-columns:repeat(2,1fr)}.nr-plate{flex-direction:column}.print-sheet{padding:20px 16px}}
            `}</style>
        </div>
    );
}
