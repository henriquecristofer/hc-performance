'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT, LanguageSwitcher, type Lang } from '@/lib/i18n';
import { logoUrl } from '@/lib/useBrand';
import { HEALTH_FORM, missingAnswers, visibleQuestion, type HealthAnswers, type HealthQuestion } from '@/lib/healthForm';

type Info = { client_name: string; coach_name: string; logo_path: string | null; submitted: boolean; expired: boolean };

/** Public health questionnaire: the client opens the coach's link and answers (no login needed). */
export default function HealthFormPage() {
    const { t, lang, setLang } = useT();
    const [code, setCode] = useState('');
    const [info, setInfo] = useState<Info | null | undefined>(undefined);
    const [answers, setAnswers] = useState<HealthAnswers>({});
    const [missing, setMissing] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const l = params.get('lang');
        if (l === 'en' || l === 'pt' || l === 'ar') setLang(l as Lang);
        const c = (params.get('code') || '').trim().toLowerCase();
        setCode(c);
        if (!/^[a-z0-9]{8,32}$/.test(c)) { setInfo(null); return; }
        void supabase().rpc('get_health_questionnaire', { p_code: c }).then(({ data }) => setInfo((data as Info | null) || null));
    }, [setLang]);

    function set(id: string, value: string | string[]) {
        setAnswers(a => ({ ...a, [id]: value }));
        setMissing(m => m.filter(x => x !== id));
    }

    function toggle(q: HealthQuestion, option: string) {
        const current = Array.isArray(answers[q.id]) ? answers[q.id] as string[] : [];
        let next = current.includes(option) ? current.filter(v => v !== option) : [...current, option];
        if (q.none && option === q.none && next.includes(q.none)) next = [q.none];
        else if (q.none) next = next.filter(v => v !== q.none || option === q.none);
        set(q.id, next);
    }

    async function submit() {
        const miss = missingAnswers(answers);
        setMissing(miss);
        if (miss.length) {
            setError(t('Please answer the questions marked in red.'));
            document.getElementById(`q-${miss[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        // Keep only visible answers.
        const clean: HealthAnswers = {};
        for (const s of HEALTH_FORM) for (const q of s.questions) {
            const a = answers[q.id];
            if (!visibleQuestion(q, answers) || a === undefined) continue;
            if (Array.isArray(a) ? a.length : String(a).trim()) clean[q.id] = Array.isArray(a) ? a : String(a).trim().slice(0, 2000);
        }
        setBusy(true); setError('');
        const { error: e } = await supabase().rpc('submit_health_questionnaire', { p_code: code, p_answers: clean, p_lang: lang });
        setBusy(false);
        if (e) { setError(t(e.message)); return; }
        setSent(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const header = info && <header className="space-y-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl(info.logo_path)} alt={info.coach_name} className="mx-auto h-auto max-h-24 w-auto max-w-[14rem] object-contain" />
        <h1 className="text-2xl font-extrabold">{t('Health questionnaire')}</h1>
        <p className="text-sm text-slate-400">{info.coach_name}</p>
    </header>;

    if (info === undefined) return <main className="grid min-h-screen place-items-center p-8 muted">{t('Loading...')}</main>;
    if (info === null || info.expired) return <main className="grid min-h-screen place-items-center p-8 text-center">
        <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark.png" alt="HC Performance" className="mx-auto h-auto w-44" />
            <p className="muted">{t('This link is not valid anymore. Ask your coach for a new one.')}</p>
        </div>
    </main>;

    if (sent || info.submitted) return <main className="min-h-screen px-5 py-10">
        <div className="mx-auto max-w-lg space-y-6 text-center">
            {header}
            <div className="card space-y-2">
                <p className="text-4xl">✅</p>
                <p className="text-lg font-bold">{sent ? t('Thank you! Your answers were sent.') : t('This questionnaire was already answered.')}</p>
                <p className="text-sm text-slate-400">{t('Your coach will use them to build your plan safely.')}</p>
            </div>
        </div>
    </main>;

    function field(q: HealthQuestion) {
        const bad = missing.includes(q.id);
        const value = answers[q.id];
        let input;
        if (q.type === 'single' || q.type === 'multi') {
            const list = q.type === 'multi' ? (Array.isArray(value) ? value : []) : [];
            input = <div className="grid gap-2">
                {q.options!.map(o => {
                    const on = q.type === 'multi' ? list.includes(o.id) : value === o.id;
                    return <button key={o.id} type="button" aria-pressed={on}
                        onClick={() => q.type === 'multi' ? toggle(q, o.id) : set(q.id, value === o.id && !q.required ? '' : o.id)}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start ${on ? 'border-teal-400 bg-teal-400/15 text-teal-100' : 'border-slate-700 bg-slate-900/40'}`}>
                        <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center border text-xs ${q.type === 'multi' ? 'rounded' : 'rounded-full'} ${on ? 'border-teal-300 bg-teal-400 text-black' : 'border-slate-500'}`}>{on ? '✓' : ''}</span>
                        <span>{t(o.label)}</span>
                    </button>;
                })}
            </div>;
        } else if (q.type === 'long') {
            input = <textarea rows={4} maxLength={2000} value={String(value || '')} onChange={e => set(q.id, e.target.value)} />;
        } else if (q.type === 'date') {
            input = <input type="date" value={String(value || '')} max={new Date().toISOString().slice(0, 10)} onChange={e => set(q.id, e.target.value)} />;
        } else if (q.type === 'number') {
            input = <div className="flex items-center gap-2">
                <input type="number" inputMode="decimal" min={0} max={q.unit === 'cm' ? 250 : 400} step="0.1" className="!w-40" value={String(value || '')} onChange={e => set(q.id, e.target.value)} />
                <span className="text-slate-400">{q.unit}</span>
            </div>;
        } else {
            input = <input type="text" maxLength={500} value={String(value || '')} onChange={e => set(q.id, e.target.value)} />;
        }
        return <div key={q.id} id={`q-${q.id}`} className={`space-y-2 rounded-xl p-1 ${bad ? 'ring-2 ring-red-500/70' : ''}`}>
            <p className="font-semibold">{t(q.label)}{q.required && <span className="text-red-400"> *</span>}</p>
            {q.type === 'multi' && <p className="-mt-1 text-xs text-slate-400">{t('You can choose more than one.')}</p>}
            {input}
        </div>;
    }

    return <main className="min-h-screen px-5 py-8">
        <div className="mx-auto max-w-lg space-y-6">
            <div className="flex justify-end"><LanguageSwitcher /></div>
            {header}
            <div className="card space-y-2">
                <p className="text-lg font-bold">{t('Hi {name}!', { name: info.client_name || '' })}</p>
                <p className="text-sm leading-relaxed text-slate-300">{t('These questions help me get to know you. Your answers will shape your training plan so you reach your goals safely. It takes about 5 minutes. Only your coach sees the answers.')}</p>
            </div>
            {HEALTH_FORM.map(s => <section key={s.title} className="card space-y-5">
                <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t(s.title)}</h2>
                    {s.note && <p className="mt-1 text-xs text-slate-400">{t(s.note)}</p>}
                </div>
                {s.questions.filter(q => visibleQuestion(q, answers)).map(field)}
            </section>)}
            {error && <p className="text-sm text-amber-300" role="alert">{error}</p>}
            <button className="btn w-full py-4 text-lg font-bold" disabled={busy} onClick={() => void submit()}>{busy ? t('Sending...') : t('Send answers')}</button>
            <p className="text-center text-xs text-slate-500">* {t('Required')}</p>
        </div>
    </main>;
}
