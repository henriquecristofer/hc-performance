'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { GOAL_INFO, SUPPLEMENTS, SUPPLEMENT_TIPS, type Supplement, type SuppGoal } from '@/lib/supplements';
import { DailyRoutine, GoalTags } from './SupplementExtras';
import type { Lang3 } from '@/lib/foods';

type Row = { id: string; trainer_id: string; emoji: string; name: string; what: string | null; dose: string | null; timing: string | null; caution: string | null };

const same = (s: string | null | undefined): Lang3 => ({ en: s || '', pt: s || '', ar: s || '' });
export const CUSTOM_PREFIX = 'c:';

/** Built-in supplements + the coach's own (for a client: their coach's), as one list. */
export function useSupplementLibrary() {
    const [rows, setRows] = useState<Row[]>([]);
    const reload = useCallback(async () => {
        const { data } = await supabase().from('coach_supplements').select('id,trainer_id,emoji,name,what,dose,timing,caution').order('name');
        setRows((data || []) as Row[]);
    }, []);
    useEffect(() => { void reload(); }, [reload]);
    const all = useMemo<Supplement[]>(() => [
        ...rows.map(r => ({
            id: CUSTOM_PREFIX + r.id, emoji: r.emoji || '💊', name: same(r.name), what: same(r.what), dose: same(r.dose), timing: same(r.timing),
            ...(r.caution ? { caution: same(r.caution) } : {})
        })),
        ...SUPPLEMENTS
    ], [rows]);
    return { all, rows, reload };
}

const EMPTY = { emoji: '💊', name: '', what: '', dose: '', timing: '', caution: '' };

/** Coach page: every supplement with what it is for; add, edit or remove your own. */
export default function SupplementLibrary() {
    const { t, lang } = useT();
    const L = (x: Lang3) => x[lang as keyof Lang3] || x.en;
    const { all, rows, reload } = useSupplementLibrary();
    const [q, setQ] = useState('');
    const [open, setOpen] = useState('');
    const [form, setForm] = useState<typeof EMPTY | null>(null);
    const [editing, setEditing] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [goal, setGoal] = useState<SuppGoal | ''>('');
    const [showRoutine, setShowRoutine] = useState(false);

    const needle = q.trim().toLowerCase();
    const list = all.filter(s => (!goal || s.goals?.includes(goal)) && (!needle || [s.name.en, s.name.pt, s.name.ar, s.what.en, s.what.pt].some(x => x.toLowerCase().includes(needle))));

    async function save() {
        if (!form || !form.name.trim()) return;
        setBusy(true); setMessage('');
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        const payload = {
            emoji: form.emoji.trim() || '💊', name: form.name.trim(), what: form.what.trim() || null, dose: form.dose.trim() || null,
            timing: form.timing.trim() || null, caution: form.caution.trim() || null
        };
        const { error } = editing
            ? await db.from('coach_supplements').update(payload).eq('id', editing)
            : await db.from('coach_supplements').insert({ ...payload, trainer_id: user?.id });
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setForm(null); setEditing('');
        setMessage(t('Supplement saved.'));
        await reload();
    }

    async function remove(id: string, name: string) {
        if (!window.confirm(t('Delete "{name}" from your library?', { name }))) return;
        const { error } = await supabase().from('coach_supplements').delete().eq('id', id);
        if (error) { setMessage(error.message); return; }
        await reload();
    }

    return <section className="space-y-4">
        <div className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="text-xl font-bold">💊 {t('Supplement library')}</h2>
                    <p className="muted text-sm">{t('What each supplement is for, usual dose and when to take it. Choose them for a client in Nutrition → Supplements.')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <a className="btn2" href="/supplement-guide" target="_blank" rel="noopener">📄 {t('Guide for clients (PDF)')}</a>
                    <button className="btn" onClick={() => { setForm({ ...EMPTY }); setEditing(''); setMessage(''); }}>+ {t('New supplement')}</button>
                </div>
            </div>

            {form && <div className="space-y-2 rounded-xl border border-teal-400/50 p-3">
                <div className="grid grid-cols-[4rem_1fr] gap-2">
                    <input value={form.emoji} maxLength={4} aria-label={t('Icon')} onChange={e => setForm({ ...form, emoji: e.target.value })} className="text-center text-xl" />
                    <input value={form.name} maxLength={80} placeholder={t('Name, e.g. "ZMA"')} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
                <textarea rows={3} maxLength={600} value={form.what} placeholder={t('What it is for (the client reads this)')} onChange={e => setForm({ ...form, what: e.target.value })} />
                <div className="grid gap-2 md:grid-cols-2">
                    <input value={form.dose} maxLength={120} placeholder={t('Usual dose')} onChange={e => setForm({ ...form, dose: e.target.value })} />
                    <input value={form.timing} maxLength={120} placeholder={t('When to take it')} onChange={e => setForm({ ...form, timing: e.target.value })} />
                </div>
                <input value={form.caution} maxLength={300} placeholder={t('Caution (optional)')} onChange={e => setForm({ ...form, caution: e.target.value })} />
                <div className="flex gap-2">
                    <button className="btn" disabled={busy || !form.name.trim()} onClick={() => void save()}>{t('Save')}</button>
                    <button className="btn2" onClick={() => { setForm(null); setEditing(''); }}>{t('Cancel')}</button>
                </div>
            </div>}
            {message && <p role="status" className="text-sm text-teal-300">{message}</p>}

            <input placeholder={t('Search supplement...')} value={q} onChange={e => setQ(e.target.value)} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('Goal')}>
                <button className={`rounded-full border px-3 py-1 text-sm ${!goal ? 'border-teal-400 bg-teal-400/20 font-semibold text-teal-200' : 'border-slate-700 text-slate-300'}`} aria-pressed={!goal} onClick={() => setGoal('')}>{t('All')}</button>
                {(Object.keys(GOAL_INFO) as SuppGoal[]).map(g => <button key={g} aria-pressed={goal === g} onClick={() => setGoal(goal === g ? '' : g)}
                    className={`rounded-full border px-3 py-1 text-sm ${goal === g ? 'border-teal-400 bg-teal-400/20 font-semibold text-teal-200' : 'border-slate-700 text-slate-300'}`}>{GOAL_INFO[g].icon} {L(GOAL_INFO[g].label)}</button>)}
            </div>
        </div>

        <div className="card space-y-3">
            <button type="button" className="flex w-full items-center justify-between text-start" onClick={() => setShowRoutine(v => !v)} aria-expanded={showRoutine}>
                <span className="font-semibold">🗓️ {t('Daily routine and tips')}</span><span className="text-slate-400">{showRoutine ? '▲' : '▼'}</span>
            </button>
            {showRoutine && <>
                <DailyRoutine list={SUPPLEMENTS} title={t('Best time for each supplement')} />
                <ul className="list-disc space-y-1 ps-5 text-sm text-slate-300">{SUPPLEMENT_TIPS.map((tip, i) => <li key={i}>{L(tip)}</li>)}</ul>
            </>}
        </div>

        <div className="space-y-2">
            {list.map(s => {
                const custom = s.id.startsWith(CUSTOM_PREFIX);
                const row = custom ? rows.find(r => CUSTOM_PREFIX + r.id === s.id) : null;
                const isOpen = open === s.id;
                return <div key={s.id} className="card !p-4 space-y-2">
                    <button type="button" className="flex w-full items-center gap-3 text-start" onClick={() => setOpen(isOpen ? '' : s.id)}>
                        <span className="text-3xl" aria-hidden="true">{s.emoji}</span>
                        <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{L(s.name)} {custom && <span className="ms-1 rounded bg-teal-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200">{t('Mine')}</span>}</span>
                            <span className={`block text-sm text-slate-400 ${isOpen ? '' : 'truncate'}`}>{L(s.what)}</span>
                            <span className="mt-1 block"><GoalTags goals={s.goals} /></span>
                        </span>
                        <span className="text-slate-400">{isOpen ? '▲' : '▼'}</span>
                    </button>
                    {isOpen && <div className="space-y-1 border-t border-slate-700 pt-2 text-sm">
                        {L(s.dose) && <p><span className="text-slate-400">{t('Dose')}:</span> {L(s.dose)}</p>}
                        {L(s.timing) && <p><span className="text-slate-400">{t('When')}:</span> {L(s.timing)}</p>}
                        {s.caution && L(s.caution) && <p className="text-amber-300">⚠️ {L(s.caution)}</p>}
                        {row && <div className="flex gap-3 pt-1">
                            <button className="text-sm text-teal-400 underline" onClick={() => { setEditing(row.id); setForm({ emoji: row.emoji, name: row.name, what: row.what || '', dose: row.dose || '', timing: row.timing || '', caution: row.caution || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{t('Edit')}</button>
                            <button className="text-sm text-red-400 underline" onClick={() => void remove(row.id, row.name)}>{t('Delete')}</button>
                        </div>}
                    </div>}
                </div>;
            })}
        </div>
    </section>;
}
