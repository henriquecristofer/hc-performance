'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { INSTAGRAM_HANDLE } from '@/lib/brand';
import { useT } from '@/lib/i18n';

type Row = { id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null };
type Day = { id: string; title: string; position: number; rows: Row[] };
type Doc = {
    kind: 'Program' | 'Template';
    name: string;
    subtitle: { text: string; vars?: Record<string, number> }[];
    description: string | null;
    clientName: string | null;
    days: Day[];
};

function sortDays(days: Day[]) {
    return days
        .slice()
        .sort((a, b) => a.position - b.position)
        .map(d => ({ ...d, rows: d.rows.slice().sort((a, b) => a.position - b.position) }));
}

export default function PrintPage() {
    const { t, locale } = useT();
    const [doc, setDoc] = useState<Doc | null>(null);
    const [names, setNames] = useState<Record<string, string>>({});
    const [error, setError] = useState('');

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
                        .select('name,goal,level,days_per_week,duration_weeks,description,template_days(id,title,position,template_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions))')
                        .eq('id', templateId).single();
                    if (error) throw error;
                    const t = data as unknown as {
                        name: string; goal: string; level: string; days_per_week: number | null; duration_weeks: number | null; description: string | null;
                        template_days: { id: string; title: string; position: number; template_exercises: Row[] }[];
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
                        clientName: null,
                        days: sortDays((t.template_days || []).map(d => ({ id: d.id, title: d.title, position: d.position, rows: d.template_exercises || [] })))
                    };
                } else if (programId) {
                    const { data, error } = await db.from('programs')
                        .select('name,client_id,workout_days(id,title,position,workout_exercises(id,exercise_id,position,sets,reps,rest_seconds,instructions))')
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

    return (
        <div className="print-page">
            <div className="no-print print-toolbar">
                <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
                <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>
            </div>

            <article className="print-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src="/brand/wordmark.png" alt="HC Performance" />
                        <h1>{doc.name}</h1>
                        <p className="print-meta">{doc.subtitle.map(s => t(s.text, s.vars)).join(' · ')}</p>
                    </div>
                    <div className="print-right">
                        {doc.clientName && <p><strong>{t('Athlete')}:</strong> {doc.clientName}</p>}
                        <p>{today}</p>
                    </div>
                </header>

                {doc.description && <p className="print-description">{doc.description}</p>}

                {doc.days.map(day => (
                    <section key={day.id} className="print-day">
                        <h2>{day.title}</h2>
                        <table>
                            <thead>
                                <tr>
                                    <th style={{ width: '5%' }}>#</th>
                                    <th style={{ width: '35%' }}>{t('Exercise')}</th>
                                    <th style={{ width: '9%' }}>{t('Sets')}</th>
                                    <th style={{ width: '14%' }}>{t('Reps / time')}</th>
                                    <th style={{ width: '10%' }}>{t('Rest')}</th>
                                    <th>{t('Notes')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {day.rows.map((r, i) => (
                                    <tr key={r.id}>
                                        <td>{i + 1}</td>
                                        <td><strong>{names[r.exercise_id] || t('Exercise')}</strong></td>
                                        <td>{r.sets}</td>
                                        <td dir="ltr">{r.reps}</td>
                                        <td>{r.rest_seconds ? `${r.rest_seconds}s` : '—'}</td>
                                        <td>{r.instructions || ''}</td>
                                    </tr>
                                ))}
                                {!day.rows.length && <tr><td colSpan={6}>{t('No exercises added to this day yet.')}</td></tr>}
                            </tbody>
                        </table>
                    </section>
                ))}

                <footer className="print-footer">
                    <p className="print-instagram">Instagram: <strong>@{INSTAGRAM_HANDLE}</strong></p>
                    HC Performance · {t('Train with good technique and stop if you feel pain.')}
                </footer>
            </article>
        </div>
    );
}
