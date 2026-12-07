'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { resizePhoto } from '@/lib/aiFile';
import { dateKey } from './TrainingCalendar';

const BUCKET = 'progress-photos';
const SLOTS = ['photo_front', 'photo_side', 'photo_back'] as const;
type Slot = typeof SLOTS[number];
const SLOT_LABEL: Record<Slot, string> = { photo_front: 'Front', photo_side: 'Side', photo_back: 'Back' };

const RATINGS = [
    { key: 'sleep', label: 'Sleep quality', icon: '😴', hint: '1 = very bad · 5 = great' },
    { key: 'energy', label: 'Energy during the week', icon: '⚡', hint: '1 = very low · 5 = great' },
    { key: 'stress', label: 'Stress', icon: '🧠', hint: '1 = calm · 5 = very stressed' },
    { key: 'nutrition', label: 'Nutrition on plan', icon: '🥗', hint: '1 = off plan · 5 = on plan' }
] as const;
type RatingKey = typeof RATINGS[number]['key'];

export type Checkin = {
    id: string;
    client_id: string;
    week_start: string;
    weight_kg: number | null;
    sleep: number | null;
    energy: number | null;
    stress: number | null;
    nutrition: number | null;
    wins: string | null;
    struggles: string | null;
    questions: string | null;
    photo_front: string | null;
    photo_side: string | null;
    photo_back: string | null;
    created_at: string;
};

/** Monday of this week as YYYY-MM-DD (local time). */
export function weekStartKey(date = new Date()) {
    const d = new Date(date);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return dateKey(d);
}

function fromKey(key: string) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
}

type Form = { weight: string; wins: string; struggles: string; questions: string } & Record<RatingKey, number | null>;
const formFrom = (c?: Checkin | null): Form => ({
    weight: c?.weight_kg != null ? String(c.weight_kg) : '',
    sleep: c?.sleep ?? null, energy: c?.energy ?? null, stress: c?.stress ?? null, nutrition: c?.nutrition ?? null,
    wins: c?.wins || '', struggles: c?.struggles || '', questions: c?.questions || ''
});

/** Weekly check-in: the client fills it in (or the coach, in person); both see the history and photo comparison. */
export default function WeeklyCheckin({ clientId, isCoach }: { clientId: string; isCoach: boolean }) {
    const { t, locale } = useT();
    const [list, setList] = useState<Checkin[] | null>(null);
    const [urls, setUrls] = useState<Record<string, string>>({});
    const [form, setForm] = useState<Form | null>(null);
    const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [compareA, setCompareA] = useState('');
    const [compareB, setCompareB] = useState('');
    const thisWeek = weekStartKey();

    useEffect(() => {
        let active = true;
        async function load() {
            const db = supabase();
            const { data, error } = await db.from('weekly_checkins').select('*').eq('client_id', clientId).order('week_start', { ascending: false }).limit(52);
            if (!active) return;
            if (error) { setMessage(error.message); setList([]); return; }
            const rows = (data || []) as Checkin[];
            setList(rows);
            const paths = rows.flatMap(r => SLOTS.map(s => r[s]).filter((p): p is string => !!p));
            if (paths.length) {
                const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(paths, 3600);
                if (!active) return;
                setUrls(Object.fromEntries((signed || []).filter(s => s.signedUrl && s.path).map(s => [s.path as string, s.signedUrl as string])));
            }
            const withPhotos = rows.filter(r => SLOTS.some(s => r[s]));
            if (withPhotos.length >= 2) { setCompareA(withPhotos[withPhotos.length - 1].id); setCompareB(withPhotos[0].id); }
            if (!isCoach && !rows.some(r => r.week_start === thisWeek)) setForm(formFrom(null));
        }
        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId, refresh]);

    const current = list?.find(r => r.week_start === thisWeek) || null;
    const weekLabel = (key: string) => t('Week of {date}', { date: fromKey(key).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) });

    async function save() {
        if (!form) return;
        const weight = form.weight.trim() ? Number(form.weight.replace(',', '.')) : null;
        if (weight !== null && !(weight >= 20 && weight <= 400)) { setMessage(t('Check the weight.')); return; }
        setBusy(true); setMessage('');
        try {
            const db = supabase();
            const photos: Partial<Record<Slot, string>> = {};
            for (const slot of SLOTS) {
                const file = files[slot];
                if (!file) continue;
                const blob = await resizePhoto(file);
                const path = `${clientId}/${thisWeek}-${slot.replace('photo_', '')}-${crypto.randomUUID()}.jpg`;
                const { error } = await db.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
                if (error) throw error;
                photos[slot] = path;
            }
            const { error } = await db.from('weekly_checkins').upsert({
                client_id: clientId,
                week_start: thisWeek,
                weight_kg: weight,
                sleep: form.sleep, energy: form.energy, stress: form.stress, nutrition: form.nutrition,
                wins: form.wins.trim() || null, struggles: form.struggles.trim() || null, questions: form.questions.trim() || null,
                ...photos,
                updated_at: new Date().toISOString()
            }, { onConflict: 'client_id,week_start' });
            if (error) throw error;
            // Replaced photos: remove the old files
            const old = current ? SLOTS.filter(s => photos[s] && current[s]).map(s => current[s] as string) : [];
            if (old.length) await db.storage.from(BUCKET).remove(old);
            setForm(null); setFiles({});
            setMessage(t('Check-in saved. Thank you!'));
            setRefresh(r => r + 1);
        } catch (e) {
            setMessage((e as { message?: string } | null)?.message || t('Unable to save the check-in.'));
        } finally {
            setBusy(false);
        }
    }

    const byId = useMemo(() => new Map((list || []).map(r => [r.id, r])), [list]);
    const withPhotos = (list || []).filter(r => SLOTS.some(s => r[s]));
    const a = byId.get(compareA);
    const b = byId.get(compareB);

    const photo = (path: string | null, label: string) => path && urls[path]
        ? <a href={urls[path]} target="_blank" rel="noreferrer" className="block"><img src={urls[path]} alt={label} className="aspect-[3/4] w-full rounded-lg object-cover bg-slate-800" /></a>
        : <div className="grid aspect-[3/4] w-full place-items-center rounded-lg bg-slate-800 text-xs text-slate-500">—</div>;

    return (
        <section className="space-y-4">
            {/* This week */}
            <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-xl font-bold">📸 {t('Weekly check-in')}</h2>
                        <p className="text-sm text-slate-400">{weekLabel(thisWeek)}</p>
                    </div>
                    {!form && (current
                        ? <div className="flex items-center gap-3"><span className="text-sm font-semibold text-green-300">✓ {t('Done this week')}</span><button className="btn2 text-sm" onClick={() => setForm(formFrom(current))}>{t('Edit')}</button></div>
                        : <button className="btn" onClick={() => setForm(formFrom(null))}>{isCoach ? t('Fill in now (in person)') : t('Start check-in')}</button>)}
                </div>

                {form && (
                    <div className="space-y-4">
                        <div className="max-w-[200px]">
                            <label className="label">{t('Body weight (kg)')}</label>
                            <input inputMode="decimal" dir="ltr" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} placeholder="kg" />
                        </div>
                        {RATINGS.map(r => (
                            <div key={r.key}>
                                <p className="label">{r.icon} {t(r.label)} <span className="text-slate-500">· {t(r.hint)}</span></p>
                                <div className="flex gap-2" dir="ltr">
                                    {[1, 2, 3, 4, 5].map(n => (
                                        <button key={n} type="button" onClick={() => setForm({ ...form, [r.key]: form[r.key] === n ? null : n })}
                                            className={`h-11 flex-1 rounded-lg border text-lg font-bold ${form[r.key] === n ? 'border-teal-400 bg-teal-400 text-slate-950' : 'border-slate-600 bg-slate-800 text-slate-300'}`}>
                                            {n}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                        <div className="grid gap-3 md:grid-cols-3">
                            <div><label className="label">{t('Wins this week')}</label><textarea rows={3} value={form.wins} onChange={e => setForm({ ...form, wins: e.target.value })} /></div>
                            <div><label className="label">{t('What was hard')}</label><textarea rows={3} value={form.struggles} onChange={e => setForm({ ...form, struggles: e.target.value })} /></div>
                            <div><label className="label">{t('Questions for your coach')}</label><textarea rows={3} value={form.questions} onChange={e => setForm({ ...form, questions: e.target.value })} /></div>
                        </div>
                        <div>
                            <p className="label">{t('Progress photos (optional): same place, same light, same time of day')}</p>
                            <div className="grid grid-cols-3 gap-2">
                                {SLOTS.map(slot => {
                                    const picked = files[slot];
                                    const existing = current?.[slot];
                                    return (
                                        <label key={slot} className="cursor-pointer space-y-1">
                                            {picked
                                                ? <img src={URL.createObjectURL(picked)} alt="" className="aspect-[3/4] w-full rounded-lg object-cover" />
                                                : existing && urls[existing]
                                                    ? <img src={urls[existing]} alt="" className="aspect-[3/4] w-full rounded-lg object-cover opacity-70" />
                                                    : <div className="grid aspect-[3/4] w-full place-items-center rounded-lg border border-dashed border-slate-600 text-3xl text-slate-500">+</div>}
                                            <span className="block text-center text-xs text-slate-300">{t(SLOT_LABEL[slot])}</span>
                                            <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) setFiles(old => ({ ...old, [slot]: f })); }} />
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button className="btn" disabled={busy} onClick={save}>{busy ? t('Saving...') : t('Send check-in')}</button>
                            <button className="btn2" disabled={busy} onClick={() => { setForm(null); setFiles({}); }}>{t('Cancel')}</button>
                        </div>
                    </div>
                )}
                {message && <p className="text-sm text-teal-200">{message}</p>}
            </div>

            {/* Photo comparison */}
            {withPhotos.length >= 2 && a && b && (
                <div className="card space-y-3">
                    <h3 className="text-lg font-bold">{t('Compare photos')}</h3>
                    <div className="grid grid-cols-2 gap-2">
                        <select value={compareA} onChange={e => setCompareA(e.target.value)}>{withPhotos.map(r => <option key={r.id} value={r.id}>{weekLabel(r.week_start)}</option>)}</select>
                        <select value={compareB} onChange={e => setCompareB(e.target.value)}>{withPhotos.map(r => <option key={r.id} value={r.id}>{weekLabel(r.week_start)}</option>)}</select>
                    </div>
                    {SLOTS.map(slot => (a[slot] || b[slot]) && (
                        <div key={slot}>
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{t(SLOT_LABEL[slot])}</p>
                            <div className="grid grid-cols-2 gap-2">{photo(a[slot], t(SLOT_LABEL[slot]))}{photo(b[slot], t(SLOT_LABEL[slot]))}</div>
                        </div>
                    ))}
                    {a.weight_kg != null && b.weight_kg != null && (
                        <p className="text-sm text-slate-300" dir="ltr">{a.weight_kg} kg → {b.weight_kg} kg ({b.weight_kg - a.weight_kg > 0 ? '+' : ''}{Number((b.weight_kg - a.weight_kg).toFixed(1))} kg)</p>
                    )}
                </div>
            )}

            {/* History */}
            {list && list.length > 0 && (
                <div className="card space-y-3">
                    <h3 className="text-lg font-bold">{t('History')}</h3>
                    {list.map((r, i) => {
                        const prev = list[i + 1];
                        const delta = r.weight_kg != null && prev?.weight_kg != null ? r.weight_kg - prev.weight_kg : null;
                        return (
                            <details key={r.id} className="rounded-xl bg-slate-800 p-3" open={i === 0}>
                                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold">{weekLabel(r.week_start)}</span>
                                    <span className="flex flex-wrap gap-3 text-sm text-slate-300" dir="ltr">
                                        {r.weight_kg != null && <span>{r.weight_kg} kg{delta !== null && delta !== 0 && <span className={delta < 0 ? 'text-teal-300' : 'text-amber-300'}> ({delta > 0 ? '+' : ''}{Number(delta.toFixed(1))})</span>}</span>}
                                        {RATINGS.map(x => r[x.key] != null && <span key={x.key} title={t(x.label)}>{x.icon} {r[x.key]}</span>)}
                                    </span>
                                </summary>
                                <div className="mt-3 space-y-2 text-sm">
                                    {r.wins && <p><span className="text-slate-400">{t('Wins this week')}:</span> {r.wins}</p>}
                                    {r.struggles && <p><span className="text-slate-400">{t('What was hard')}:</span> {r.struggles}</p>}
                                    {r.questions && <p className="rounded-lg border border-teal-500/40 bg-teal-500/10 p-2"><span className="text-teal-300">{t('Questions for your coach')}:</span> {r.questions}</p>}
                                    {SLOTS.some(s => r[s]) && <div className="grid grid-cols-3 gap-2">{SLOTS.map(s => <div key={s}>{photo(r[s], t(SLOT_LABEL[s]))}</div>)}</div>}
                                </div>
                            </details>
                        );
                    })}
                </div>
            )}
            {list?.length === 0 && !form && <p className="muted">{isCoach ? t('No check-ins yet. Your client can send one from the app, or you can fill it in during a session.') : t('No check-ins yet.')}</p>}
        </section>
    );
}

/** Student home: small reminder when this week's check-in is still missing. */
export function CheckinPrompt({ clientId, onOpen }: { clientId: string; onOpen: () => void }) {
    const { t } = useT();
    const [missing, setMissing] = useState(false);
    useEffect(() => {
        let active = true;
        supabase().from('weekly_checkins').select('id', { count: 'exact', head: true }).eq('client_id', clientId).eq('week_start', weekStartKey())
            .then(({ count, error }) => { if (active && !error) setMissing((count ?? 0) === 0); });
        return () => { active = false; };
    }, [clientId]);
    if (!missing) return null;
    return (
        <button type="button" onClick={onOpen} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-teal-500/40 bg-slate-900 p-4 text-start hover:border-teal-400">
            <span>
                <span className="block font-semibold">📸 {t('Weekly check-in')}</span>
                <span className="block text-sm text-slate-400">{t('2 minutes: weight, sleep, energy and photos for your coach.')}</span>
            </span>
            <span className="inline-block text-teal-300 rtl:rotate-180">›</span>
        </button>
    );
}
