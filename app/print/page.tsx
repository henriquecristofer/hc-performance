'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useBrand } from '@/lib/useBrand';
import { useT } from '@/lib/i18n';
import { supersetLabels } from '@/lib/superset';

type Row = { id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null; superset_group?: string | null };
type Day = { id: string; title: string; title_pt?: string | null; position: number; rows: Row[] };
type Load = { last: string; date: string; best: number };
type Doc = {
    kind: 'Program' | 'Template';
    name: string;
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
    const [names, setNames] = useState<Record<string, string>>({});
    const [loads, setLoads] = useState<Record<string, Load> | null>(null);
    const [error, setError] = useState('');
    const brand = useBrand(doc?.clientId, !!doc);

    useEffect(() => {
        async function load() {
            try {
                const params = new URLSearchParams(window.location.search);
                const templateId = params.get('template');
                const programId = params.get('program');
                const db = supabase();
                const { data: { user } } = await db.auth.getUser();
                if (!user) { setError('Sign in again.'); return; }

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
                        .select('name,client_id,workout_days(id,title,position,workout_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions,superset_group))')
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
                    const { data: ex } = await db.from('exercises').select('id,name').in('id', ids);
                    const map: Record<string, string> = {};
                    for (const e of ex || []) map[e.id] = e.name;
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
        if (doc) document.title = `${doc.name} - HC Performance`;
    }, [doc]);

    if (error) return <main className="p-8">{t(error)}</main>;
    if (!doc) return <main className="p-8">{t('Loading...')}</main>;

    const today = new Date().toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
    const shortDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: 'short' });
    const cols = loads ? 8 : 6;

    return (
        <div className="print-page">
            <div className="no-print print-toolbar">
                <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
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

                {doc.days.map(day => { const labels = supersetLabels(day.rows); return (
                    <section key={day.id} className="print-day">
                        <h2>{day.title}</h2>
                        <table>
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
                                        <td dir="ltr">{r.reps}</td>
                                        <td>{r.rest_seconds ? `${r.rest_seconds}s` : '—'}</td>
                                        {loads && <td dir="ltr">{loads[r.exercise_id] ? <>{loads[r.exercise_id].last}<br /><small>{shortDate(loads[r.exercise_id].date)}</small></> : '—'}</td>}
                                        {loads && <td dir="ltr">{loads[r.exercise_id] ? `${loads[r.exercise_id].best} kg` : '—'}</td>}
                                        <td>{r.instructions || ''}</td>
                                    </tr>
                                ))}
                                {!day.rows.length && <tr><td colSpan={cols}>{t('No exercises added to this day yet.')}</td></tr>}
                            </tbody>
                        </table>
                        {day.rows.some(r => labels[r.id]) && <p className="print-meta">{t('Same letter (A1, A2...) = superset: do one set of each, back to back, and rest after the last one.')}</p>}
                    </section>
                ); })}

                <footer className="print-footer">
                    {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                    HC Performance · {t('Train with good technique and stop if you feel pain.')}
                </footer>
            </article>
        </div>
    );
}
