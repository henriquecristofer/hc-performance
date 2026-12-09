'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import type { Lang3 } from '@/lib/foods';
import { GOAL_INFO, SUPPLEMENT_TIPS, type ChosenSupplement, type Supplement, type SuppGoal } from '@/lib/supplements';
import { useSupplementLibrary } from '@/components/SupplementLibrary';
import { routineOf } from '@/components/SupplementExtras';

const GOLD = '#bf9140';
const GOAL_COLORS: Record<SuppGoal, string> = { muscle: '#dbeafe', fatloss: '#fde9d6', bones: '#d5efe9', wellbeing: '#dcf3d8', performance: '#ece3fb' };
const ORDER: SuppGoal[] = ['muscle', 'fatloss', 'bones', 'wellbeing', 'performance'];

/** Printable supplement guide: the whole library (to present) or one client's supplements with their routine. */
export default function SupplementGuidePage() {
    const { t, lang } = useT();
    const L = (x: Lang3) => x[lang as keyof Lang3] || x.en;
    const { all } = useSupplementLibrary();
    const [clientId, setClientId] = useState('');
    const [mode, setMode] = useState<'library' | 'client' | ''>('');
    const [clientName, setClientName] = useState('');
    const [chosen, setChosen] = useState<ChosenSupplement[]>([]);
    const [goal, setGoal] = useState<SuppGoal | ''>('');
    const [error, setError] = useState('');
    const brand = useBrand(clientId, !!clientId);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) { window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
            const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
            const coach = me?.role === 'trainer';
            const id = params.get('client') || (coach ? '' : user.id);
            if (!id) { setMode('library'); return; }
            setClientId(id);
            const [person, plan] = await Promise.all([
                db.from('profiles').select('full_name').eq('id', id).maybeSingle(),
                db.from('nutrition_plans').select('supplements').eq('client_id', id).maybeSingle()
            ]);
            if (plan.error) { setError(plan.error.message); return; }
            setClientName(person.data?.full_name || '');
            setChosen(Array.isArray(plan.data?.supplements) ? plan.data!.supplements as ChosenSupplement[] : []);
            setMode('client');
        })();
    }, []);

    if (error) return <main className="p-8">{error}</main>;

    const byId = new Map(all.map(s => [s.id, s]));
    const own = chosen.map(c => ({ c, s: byId.get(c.id) })).filter((x): x is { c: ChosenSupplement; s: Supplement } => !!x.s);
    const shown: { c?: ChosenSupplement; s: Supplement }[] = mode === 'client' ? own : all.filter(s => !goal || s.goals?.includes(goal)).map(s => ({ s }));
    const routine = routineOf(shown.filter(x => !x.c?.timing).map(x => x.s));
    const groups = mode === 'client'
        ? [{ key: 'all', title: '', items: shown }]
        : [...ORDER.filter(g => !goal || g === goal).map(g => ({ key: g, title: `${GOAL_INFO[g].icon} ${L(GOAL_INFO[g].label)}`, items: shown.filter(x => x.s.goals?.[0] === g) })),
            { key: 'other', title: `💊 ${t('Other')}`, items: goal ? [] : shown.filter(x => !x.s.goals?.length) }].filter(g => g.items.length);

    return (
        <div className="print-page">
            <div className="no-print print-toolbar">
                <a className="btn2" href="/">← {t('Back to the app')}</a>
                {mode === 'library' && <select className="!w-auto !bg-white !text-neutral-900 !border-neutral-300" value={goal} aria-label={t('Goal')} onChange={e => setGoal(e.target.value as SuppGoal | '')}>
                    <option value="">{t('All goals')}</option>
                    {ORDER.map(g => <option key={g} value={g}>{GOAL_INFO[g].icon} {L(GOAL_INFO[g].label)}</option>)}
                </select>}
                <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
            </div>
            <article className="print-sheet sg-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="" />
                        <h1>{t('Supplements: benefits and timing')}</h1>
                        <p className="print-meta">{mode === 'client' ? clientName : goal ? `${GOAL_INFO[goal].icon} ${L(GOAL_INFO[goal].label)}` : ORDER.map(g => L(GOAL_INFO[g].label)).join(' · ')}</p>
                    </div>
                </header>

                {!mode ? <p>{t('Loading...')}</p> : !shown.length ? <p className="sg-small">{t('Your coach has not recommended supplements.')}</p> : <>
                    {groups.map(g => <section key={g.key} className="sg-block">
                        {g.title && <h2>{g.title}</h2>}
                        <div className="sg-grid">
                            {g.items.map(({ c, s }) => <div key={s.id} className="sg-card">
                                <p className="sg-name">{s.emoji} {L(s.name)}</p>
                                {!!s.goals?.length && <p className="sg-tags">{s.goals.map(x => <span key={x} style={{ background: GOAL_COLORS[x] }}>{L(GOAL_INFO[x].label)}</span>)}</p>}
                                {L(s.what) && <p><span className="sg-label">{t('What it is for')}:</span> {L(s.what)}</p>}
                                <p><span className="sg-label">{t('When')}:</span> {c?.timing || L(s.timing)}</p>
                                <p><span className="sg-label">{t('Dose')}:</span> {c?.dose || L(s.dose)}</p>
                                {c?.note && <p>📝 {c.note}</p>}
                                {s.caution && L(s.caution) && <p className="sg-caution">⚠️ {L(s.caution)}</p>}
                            </div>)}
                        </div>
                    </section>)}

                    {routine.length > 0 && <section className="sg-block">
                        <h2>🗓️ {t('Daily routine')}</h2>
                        <table className="sg-table"><tbody>
                            {routine.map(({ slot, items }) => <tr key={slot.id}><th>{slot.icon} {L(slot.label)}</th><td>{items.map(s => L(s.name)).join(', ')}</td></tr>)}
                        </tbody></table>
                    </section>}

                    <section className="sg-block">
                        <h2>💡 {t('Tips')}</h2>
                        <ul className="sg-tips">{SUPPLEMENT_TIPS.map((tip, i) => <li key={i}>{L(tip)}</li>)}</ul>
                    </section>
                    <p className="sg-small">{t('Information only. It does not replace the advice of a doctor or dietitian.')}</p>
                </>}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · Private personal training · Strength &amp; performance
                </footer>
            </article>
            <style>{`
                .sg-block{margin-bottom:18px}
                .sg-block h2{font-size:15px;font-weight:700;color:#171717;border-inline-start:4px solid ${GOLD};padding:4px 10px;background:#fbf6e9;margin-bottom:8px}
                .sg-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
                .sg-card{border:1px solid #e5e5e5;border-radius:10px;padding:9px 11px;font-size:12.5px;line-height:1.45;color:#262626;break-inside:avoid}
                .sg-card p{margin-bottom:3px}
                .sg-name{font-size:14px;font-weight:800;color:#111}
                .sg-tags span{display:inline-block;border-radius:999px;padding:1px 8px;font-size:10.5px;font-weight:600;color:#262626;margin-inline-end:4px}
                .sg-label{font-weight:700;color:#525252}
                .sg-caution{color:#92400e}
                .sg-table{width:100%;border-collapse:collapse;font-size:13px}
                .sg-table th{text-align:start;width:38%;padding:6px 8px;border-bottom:1px solid #e5e5e5;color:#171717}
                .sg-table td{padding:6px 8px;border-bottom:1px solid #e5e5e5;color:#262626}
                .sg-tips{list-style:disc;padding-inline-start:20px;font-size:13px;color:#262626}
                .sg-tips li{margin-bottom:4px}
                .sg-small{font-size:11.5px;color:#737373;margin-top:8px}
                @media (max-width:640px){.sg-grid{grid-template-columns:1fr}}
            `}</style>
        </div>
    );
}
