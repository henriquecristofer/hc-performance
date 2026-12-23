'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useBrand } from '@/lib/useBrand';
import { useT } from '@/lib/i18n';
import { supersetLabels } from '@/lib/superset';
import { THEMES, motivationText, themeFor, type Theme } from '@/lib/motivation';
import { useExerciseThumbs } from '@/lib/exerciseThumbs';
import { musclesFor } from '@/lib/muscles';
import { useFigure } from '@/lib/exercise3d';
import MuscleMap from '@/components/MuscleMap';

type Row = { id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null; superset_group?: string | null; load_pct?: number | null };
type Day = { id: string; title: string; title_pt?: string | null; position: number; rows: Row[] };
type Load = { last: string; date: string; best: number };
type Doc = {
    kind: 'Program' | 'Template';
    name: string;
    goal?: string | null;
    subtitle: { text: string; vars?: Record<string, number> }[];
    description: string | null;
    name_pt?: string | null;
    description_pt?: string | null;
    clientName: string | null;
    clientId: string | null;
    days: Day[];
};

function sortDays(days: Day[]) {
    return days
        .slice()
        .sort((a, b) => a.position - b.position)
        .map(d => ({ ...d, rows: d.rows.slice().sort((a, b) => a.position - b.position) }));
}

export default function PrintPage() {
    const { t, locale, lang } = useT();
    const [rawDoc, setDoc] = useState<Doc | null>(null);
    const doc = useMemo(() => {
        if (!rawDoc || lang !== 'pt') return rawDoc;
        return {
            ...rawDoc,
            name: rawDoc.name_pt || rawDoc.name,
            description: rawDoc.description_pt || rawDoc.description,
            days: rawDoc.days.map(d => ({ ...d, title: d.title_pt || d.title }))
        };
    }, [rawDoc, lang]);
    const [rawNames, setNames] = useState<Record<string, { name: string; name_pt?: string | null; muscle_group?: string | null }>>({});
    const names = useMemo(() => Object.fromEntries(Object.entries(rawNames).map(([id, n]) => [id, (lang === 'pt' && n.name_pt) || n.name])), [rawNames, lang]);
    const [layout, setLayout] = useState<'cards' | 'table'>('cards');
    const [loads, setLoads] = useState<Record<string, Load> | null>(null);
    const [error, setError] = useState('');
    // Motivational message that goes with the PDF (and can be copied for WhatsApp).
    const [theme, setTheme] = useState<Theme>('General Fitness');
    const [msgIndex, setMsgIndex] = useState(0);
    const [message, setMessage] = useState('');
    const [edited, setEdited] = useState(false);
    const [showMessage, setShowMessage] = useState(true);
    const [copied, setCopied] = useState(false);
    const [isCoach, setIsCoach] = useState(false);
    // Muscle drawings on the cards: any coach can turn them on before saving the PDF.
    const [showMuscles, setShowMuscles] = useState(false);
    const brand = useBrand(doc?.clientId, !!doc);
    const allIds = useMemo(() => (rawDoc?.days || []).flatMap(d => d.rows.map(r => r.exercise_id)), [rawDoc]);
    const [figure, chooseFigure] = useFigure(rawDoc?.clientId);
    const { thumbs, loading: thumbsLoading } = useExerciseThumbs(allIds, layout === 'cards', figure);

    useEffect(() => {
        async function load() {
            try {
                const params = new URLSearchParams(window.location.search);
                const templateId = params.get('template');
                const programId = params.get('program');
                const db = supabase();
                const { data: { user } } = await db.auth.getUser();
                if (!user) { window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }

                const { data: me } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
                setIsCoach(me?.role === 'trainer');

                let result: Doc;
                if (templateId) {
                    const { data, error } = await db.from('workout_templates')
                        .select('name,goal,level,days_per_week,duration_weeks,description,name_pt,description_pt,template_days(id,title,title_pt,position,template_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group))')
                        .eq('id', templateId).single();
                    if (error) throw error;
                    const t = data as unknown as {
                        name: string; goal: string; level: string; days_per_week: number | null; duration_weeks: number | null; description: string | null;
                        name_pt: string | null; description_pt: string | null;
                        template_days: { id: string; title: string; title_pt: string | null; position: number; template_exercises: Row[] }[];
                    };
                    result = {
                        kind: 'Template',
                        name: t.name,
                        goal: t.goal,
                        subtitle: [
                            { text: t.goal }, { text: t.level },
                            ...(t.days_per_week ? [{ text: '{count} days/week', vars: { count: t.days_per_week } }] : []),
                            ...(t.duration_weeks ? [{ text: '{count} weeks', vars: { count: t.duration_weeks } }] : [])
                        ],
                        description: t.description,
                        name_pt: t.name_pt,
                        description_pt: t.description_pt,
                        clientName: null,
                        clientId: null,
                        days: sortDays((t.template_days || []).map(d => ({ id: d.id, title: d.title, title_pt: d.title_pt, position: d.position, rows: d.template_exercises || [] })))
                    };
                } else if (programId) {
                    const { data, error } = await db.from('programs')
                        .select('name,client_id,workout_days(id,title,position,workout_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group,load_pct))')
                        .eq('id', programId).single();
                    if (error) throw error;
                    const p = data as unknown as {
                        name: string; client_id: string;
                        workout_days: { id: string; title: string; position: number; workout_exercises: Row[] }[];
                    };
                    const { data: person } = await db.from('profiles').select('full_name').eq('id', p.client_id).maybeSingle();
                    const days = sortDays((p.workout_days || []).map(d => ({ id: d.id, title: d.title, position: d.position, rows: d.workout_exercises || [] })));
                    result = {
                        kind: 'Program',
                        name: p.name,
                        subtitle: [{ text: '{count} training days', vars: { count: days.length } }],
                        description: null,
                        clientName: person?.full_name || null,
                        clientId: p.client_id,
                        days
                    };
                } else {
                    setError('Something went wrong. Try again.');
                    return;
                }

                const ids = Array.from(new Set(result.days.flatMap(d => d.rows.map(r => r.exercise_id))));
                if (ids.length) {
                    let res = await db.from('exercises').select('id,name,name_pt,muscle_group').in('id', ids);
                    if (res.error) res = await db.from('exercises').select('id,name').in('id', ids) as typeof res;
                    const map: Record<string, { name: string; name_pt?: string | null; muscle_group?: string | null }> = {};
                    for (const e of (res.data || []) as { id: string; name: string; name_pt?: string | null; muscle_group?: string | null }[]) map[e.id] = e;
                    setNames(map);
                }
                if (params.get('loads') === '1' && result.clientId && ids.length) {
                    const { data: sess } = await db.from('workout_sessions')
                        .select('completed_at,set_logs(exercise_id,weight_kg,reps)')
                        .eq('client_id', result.clientId).not('completed_at', 'is', null)
                        .order('completed_at', { ascending: false }).limit(500);
                    const map: Record<string, Load> = {};
                    const wanted = new Set(ids);
                    for (const s of (sess || []) as { completed_at: string; set_logs: { exercise_id: string; weight_kg: number; reps: number }[] }[]) {
                        const byEx: Record<string, { weight_kg: number; reps: number }> = {};
                        for (const l of s.set_logs || []) {
                            if (!wanted.has(l.exercise_id)) continue;
                            const cur = byEx[l.exercise_id];
                            if (!cur || Number(l.weight_kg) > Number(cur.weight_kg) || (Number(l.weight_kg) === Number(cur.weight_kg) && l.reps > cur.reps)) byEx[l.exercise_id] = l;
                        }
                        for (const [ex, top] of Object.entries(byEx)) {
                            const w = Number(top.weight_kg);
                            if (!map[ex]) map[ex] = { last: `${w} kg × ${top.reps}`, date: s.completed_at, best: w };
                            else map[ex].best = Math.max(map[ex].best, w);
                        }
                    }
                    setLoads(map);
                }
                setDoc(result);
            } catch (e) {
                setError((e as { message?: string } | null)?.message || 'Something went wrong. Try again.');
            }
        }
        void load();
    }, []);

    useEffect(() => {
        if (rawDoc) setTheme(themeFor(rawDoc.goal, `${rawDoc.name} ${rawDoc.name_pt || ''}`));
    }, [rawDoc]);
    useEffect(() => {
        if (!rawDoc || edited) return;
        setMessage(motivationText(theme, msgIndex, lang, rawDoc.clientName?.trim().split(/s+/)[0] || null));
    }, [rawDoc, theme, msgIndex, lang, edited]);

    async function copyMessage() {
        const text = `${message.trim()}

📄 ${doc?.name || ''}`;
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); }
        catch { window.prompt(t('Copy the message:'), text); }
    }

    useEffect(() => {
        if (doc) document.title = `${doc.name} - HC Performance`;
    }, [doc]);

    if (error) return <main className="p-8">{t(error)}</main>;
    if (!doc) return <main className="p-8">{t('Loading...')}</main>;

    const today = new Date().toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
    const shortDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: 'short' });
    const cols = loads ? 8 : 6;

    return (
        <div className="print-page">
            <div className="no-print print-toolbar flex-col !items-stretch">
                <div className="flex flex-wrap items-center gap-3">
                    <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                    <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                    <strong>{t('Layout')}:</strong>
                    <button type="button" className={layout === 'cards' ? 'btn !py-1 text-sm' : 'btn2 !py-1 text-sm'} onClick={() => setLayout('cards')}>🖼️ {t('Cards with pictures')}</button>
                    <button type="button" className={layout === 'table' ? 'btn !py-1 text-sm' : 'btn2 !py-1 text-sm'} onClick={() => setLayout('table')}>📋 {t('Table')}</button>
                    {layout === 'cards' && <select aria-label={t('Illustrations')} className="!w-auto !py-1 text-sm" value={figure} onChange={e => chooseFigure(e.target.value as 'male' | 'female')}>
                        <option value="male">{t('Male figure')}</option><option value="female">{t('Female figure')}</option>
                    </select>}
                    {layout === 'cards' && thumbsLoading && <span className="text-neutral-500">{t('Loading pictures...')}</span>}
                    {isCoach && layout === 'cards' && <label className="flex items-center gap-1"><input type="checkbox" className="!w-auto" checked={showMuscles} onChange={e => setShowMuscles(e.target.checked)} /> {t('Show worked muscles')}</label>}
                </div>
                {isCoach && <div className="space-y-2 rounded-lg border border-neutral-300 bg-white p-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <strong>💬 {t('Motivational message')}</strong>
                        <select className="!w-auto !border-neutral-300 !bg-white !py-1 !text-neutral-900" value={theme} aria-label={t('Theme')}
                            onChange={e => { setTheme(e.target.value as Theme); setEdited(false); setMsgIndex(0); }}>
                            {THEMES.map(th => <option key={th} value={th}>{t(th)}</option>)}
                        </select>
                        <button type="button" className="btn2 !py-1 text-sm" onClick={() => { setEdited(false); setMsgIndex(i => i + 1); }}>🔄 {t('Another message')}</button>
                        <label className="flex items-center gap-1 text-sm"><input type="checkbox" className="!w-auto" checked={showMessage} onChange={e => setShowMessage(e.target.checked)} /> {t('Show on the PDF')}</label>
                    </div>
                    <textarea rows={3} maxLength={800} className="!border-neutral-300 !bg-white !text-neutral-900" value={message}
                        onChange={e => { setMessage(e.target.value); setEdited(true); }} />
                    <div className="flex flex-wrap items-center gap-2">
                        <button type="button" className="btn !py-1.5 text-sm" onClick={() => void copyMessage()}>📋 {copied ? t('Copied!') : t('Copy message for WhatsApp')}</button>
                        <span className="text-xs text-neutral-500">{t('Paste it in the chat together with the PDF. The message follows the PDF language; you can edit it.')}</span>
                    </div>
                </div>}
            </div>

            <article className="print-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src={brand.logoUrl} alt="HC Performance" />
                        <h1>{doc.name}</h1>
                        <p className="print-meta">{doc.subtitle.map(s => t(s.text, s.vars)).join(' · ')}</p>
                    </div>
                    <div className="print-right">
                        {doc.clientName && <p><strong>{t('Athlete')}:</strong> {doc.clientName}</p>}
                        <p>{today}</p>
                    </div>
                </header>

                {doc.description && <p className="print-description">{doc.description}</p>}

                {isCoach && showMessage && message.trim() && <section className="print-motivation">
                    <p className="print-motivation-title">💬 {t('Message from your coach')}</p>
                    <p>{message.trim()}</p>
                </section>}

                {showMuscles && layout === 'cards' && <p className="print-meta print-muscle-legend">
                    <span style={{ background: '#b8902f' }} /> {t('Main muscle')} <span style={{ background: '#ecd28f' }} /> {t('Helper muscle')}
                </p>}

                {doc.days.map(day => { const labels = supersetLabels(day.rows); return (
                    <section key={day.id} className="print-day">
                        <h2>{day.title}</h2>
                        {layout === 'cards' ? <div className="print-cards">
                            {day.rows.map((r, i) => <div key={r.id} className="print-card">
                                <div className="print-card-pic">
                                    {thumbs[r.exercise_id] ? <img src={thumbs[r.exercise_id]} alt="" /> : <span>🏋️</span>}
                                    <b className="print-card-num">{labels[r.id] || i + 1}</b>
                                </div>
                                <div className="print-card-body">
                                    <p className="print-card-name">{names[r.exercise_id] || t('Exercise')}</p>
                                    <p className="print-card-dose" dir="ltr">{r.sets} × {r.reps}{r.load_pct ? ` @ ${Number(r.load_pct)}%` : ''}</p>
                                    {r.rest_seconds ? <p className="print-card-rest">{t('Rest')}: {r.rest_seconds}s</p> : null}
                                    {loads && loads[r.exercise_id] && <p className="print-card-rest">{t('Last load')}: <span dir="ltr">{loads[r.exercise_id].last}</span></p>}
                                    {r.instructions && <p className="print-card-note">{r.instructions}</p>}
                                </div>
                                {showMuscles && (() => { const n = rawNames[r.exercise_id]; const work = n && musclesFor(n.name, n.muscle_group); return work ? <div className="print-card-muscles"><MuscleMap work={work} height={78} label={t('Worked muscles')} /></div> : null; })()}
                            </div>)}
                            {!day.rows.length && <p>{t('No exercises added to this day yet.')}</p>}
                        </div> : <table>
                            <thead>
                                <tr>
                                    <th style={{ width: '5%' }}>#</th>
                                    <th style={{ width: loads ? '27%' : '35%' }}>{t('Exercise')}</th>
                                    <th style={{ width: '9%' }}>{t('Sets')}</th>
                                    <th style={{ width: '14%' }}>{t('Reps / time')}</th>
                                    <th style={{ width: '10%' }}>{t('Rest')}</th>
                                    {loads && <th style={{ width: '15%' }}>{t('Last load')}</th>}
                                    {loads && <th style={{ width: '8%' }}>{t('Best')}</th>}
                                    <th>{t('Notes')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {day.rows.map((r, i) => (
                                    <tr key={r.id}>
                                        <td><strong>{labels[r.id] || i + 1}</strong></td>
                                        <td><strong>{names[r.exercise_id] || t('Exercise')}</strong></td>
                                        <td>{r.sets}</td>
                                        <td dir="ltr">{r.reps}{r.load_pct ? ` @ ${Number(r.load_pct)}%` : ''}</td>
                                        <td>{r.rest_seconds ? `${r.rest_seconds}s` : '—'}</td>
                                        {loads && <td dir="ltr">{loads[r.exercise_id] ? <>{loads[r.exercise_id].last}<br /><small>{shortDate(loads[r.exercise_id].date)}</small></> : '—'}</td>}
                                        {loads && <td dir="ltr">{loads[r.exercise_id] ? `${loads[r.exercise_id].best} kg` : '—'}</td>}
                                        <td>{r.instructions || ''}</td>
                                    </tr>
                                ))}
                                {!day.rows.length && <tr><td colSpan={cols}>{t('No exercises added to this day yet.')}</td></tr>}
                            </tbody>
                        </table>}
                        {day.rows.some(r => labels[r.id]) && <p className="print-meta">{t('Same letter (A1, A2...) = superset: do one set of each, back to back, and rest after the last one.')}</p>}
                    </section>
                ); })}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · {t('Train with good technique and stop if you feel pain.')}
                </footer>
            </article>
            <style>{`
                .print-motivation{border:1px solid #e5c06a;background:#fbf6e9;border-radius:10px;padding:10px 14px;margin:0 0 16px;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .print-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:6px}
                .print-card{display:flex;gap:10px;border:1px solid #e5e5e5;border-radius:10px;padding:6px;break-inside:avoid;page-break-inside:avoid;background:#fff}
                .print-card-pic{position:relative;flex:0 0 112px;height:84px;border-radius:8px;overflow:hidden;background:#f4f1ea;display:flex;align-items:center;justify-content:center;font-size:28px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .print-card-pic img{width:100%;height:100%;object-fit:cover}
                .print-card-pic img[src^="/exercises/3d/"]{object-fit:contain;background:#fff}
                .print-card-num{position:absolute;left:4px;top:4px;min-width:22px;height:22px;padding:0 5px;border-radius:6px;background:#b8902f;color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .print-muscle-legend{display:flex;align-items:center;gap:6px;margin:0 0 10px}
                .print-muscle-legend span{display:inline-block;width:12px;height:12px;border-radius:3px;margin-inline-start:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .print-muscle-legend span:first-child{margin-inline-start:0}
                .print-card-muscles{flex:0 0 auto;margin-inline-start:auto;display:flex;align-items:center;padding-inline-end:2px}
                .print-card-body{min-width:0;display:flex;flex-direction:column;justify-content:center;gap:2px}
                .print-card-name{font-weight:700;font-size:13.5px;line-height:1.2;color:#171717}
                .print-card-dose{display:inline-block;align-self:flex-start;background:#171717;color:#e5c06a;font-weight:800;font-size:13px;border-radius:6px;padding:1px 8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .print-card-rest{font-size:11.5px;color:#525252}
                .print-card-note{font-size:11px;color:#404040;line-height:1.3}
                .print-motivation-title{font-weight:700;font-size:13px;color:#171717;margin-bottom:4px}
                .print-motivation p:last-child{font-size:13.5px;color:#262626;white-space:pre-wrap;line-height:1.5}
            `}</style>
        </div>
    );
}
