'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { INSTAGRAM_HANDLE } from '@/lib/brand';

type Row = { id: string; exercise_id: string; position: number; sets: number; reps: string; rest_seconds: number | null; instructions: string | null };
type Day = { id: string; title: string; position: number; rows: Row[] };
type Doc = {
    kind: 'Program' | 'Template';
    name: string;
    subtitle: string[];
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
                if (!user) { setError('Please sign in to export this workout.'); return; }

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
                        subtitle: [t.goal, t.level, t.days_per_week ? `${t.days_per_week} days/week` : '', t.duration_weeks ? `${t.duration_weeks} weeks` : ''].filter(Boolean),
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
                        subtitle: [`${days.length} training day${days.length === 1 ? '' : 's'}`],
                        description: null,
                        clientName: person?.full_name || null,
                        days
                    };
                } else {
                    setError('Nothing to export.');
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
                setError((e as { message?: string } | null)?.message || 'Unable to load this workout.');
            }
        }
        void load();
    }, []);

    useEffect(() => {
        if (doc) document.title = `${doc.name} - HC Performance`;
    }, [doc]);

    if (error) return <main className="p-8">{error}</main>;
    if (!doc) return <main className="p-8">Preparing document...</main>;

    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    return (
        <div className="print-page">
            <div className="no-print print-toolbar">
                <button className="btn" onClick={() => window.print()}>Print / Save as PDF</button>
                <span>In the print window, choose &quot;Save as PDF&quot; as the destination.</span>
            </div>

            <article className="print-sheet">
                <header className="print-header">
                    <div>
                        <img className="print-logo" src="/brand/wordmark.png" alt="HC Performance" />
                        <h1>{doc.name}</h1>
                        <p className="print-meta">{doc.subtitle.join(' · ')}</p>
                    </div>
                    <div className="print-right">
                        {doc.clientName && <p><strong>Athlete:</strong> {doc.clientName}</p>}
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
                                    <th style={{ width: '35%' }}>Exercise</th>
                                    <th style={{ width: '9%' }}>Sets</th>
                                    <th style={{ width: '14%' }}>Reps / time</th>
                                    <th style={{ width: '10%' }}>Rest</th>
                                    <th>Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {day.rows.map((r, i) => (
                                    <tr key={r.id}>
                                        <td>{i + 1}</td>
                                        <td><strong>{names[r.exercise_id] || 'Exercise'}</strong></td>
                                        <td>{r.sets}</td>
                                        <td>{r.reps}</td>
                                        <td>{r.rest_seconds ? `${r.rest_seconds}s` : '—'}</td>
                                        <td>{r.instructions || ''}</td>
                                    </tr>
                                ))}
                                {!day.rows.length && <tr><td colSpan={6}>No exercises.</td></tr>}
                            </tbody>
                        </table>
                    </section>
                ))}

                <footer className="print-footer">
                    <p className="print-instagram">Instagram: <strong>@{INSTAGRAM_HANDLE}</strong></p>
                    HC Performance · Personal &amp; online coaching · Train with good technique and stop if you feel pain.
                </footer>
            </article>
        </div>
    );
}
