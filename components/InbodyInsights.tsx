'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { authHeaders } from '@/lib/apiAuth';
import type { InbodyInsight } from '@/lib/inbody';
import { useT } from '@/lib/i18n';

type Saved = { id: string; created_at: string; assessment_id: string | null; content: InbodyInsight };

const SECTIONS: { key: keyof Pick<InbodyInsight, 'positives' | 'concerns' | 'training' | 'nutrition_habits'>; title: string; tone: string }[] = [
    { key: 'positives', title: 'What is going well', tone: 'text-emerald-300' },
    { key: 'concerns', title: 'Points of attention', tone: 'text-amber-300' },
    { key: 'training', title: 'Training plan', tone: 'text-teal-300' },
    { key: 'nutrition_habits', title: 'Nutrition & habits', tone: 'text-sky-300' }
];

/** Coach-only AI reading of the client's InBody history. Never shown to the client. */
export default function InbodyInsights({ clientId, latestAssessmentId }: { clientId: string; latestAssessmentId: string }) {
    const { t, lang, locale } = useT();
    const [insight, setInsight] = useState<Saved | null>(null);
    const [loading, setLoading] = useState(true);
    const [running, setRunning] = useState(false);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(true);

    useEffect(() => {
        let active = true;
        (async () => {
            const { data } = await supabase().from('body_assessment_insights')
                .select('id,created_at,assessment_id,content').eq('client_id', clientId)
                .order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (active) { setInsight(data as Saved | null); setLoading(false); }
        })();
        return () => { active = false; };
    }, [clientId]);

    async function generate() {
        setRunning(true); setError('');
        try {
            const res = await fetch('/api/inbody/analyze', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ clientId, lang }) });
            const result = await res.json().catch(() => ({ error: t('The AI did not answer. Try again.') })) as Saved & { error?: string };
            if (!res.ok || result.error) throw new Error(result.error ? t(result.error) : t('Unable to generate the analysis.'));
            setInsight(result); setOpen(true);
        } catch (e) {
            setError((e as { message?: string } | null)?.message || t('Unable to generate the analysis.'));
        } finally {
            setRunning(false);
        }
    }

    const outdated = insight && insight.assessment_id !== latestAssessmentId;
    const c = insight?.content;

    return <section className="card space-y-4 border-violet-400/30">
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
                <p className="text-xs font-semibold tracking-widest text-violet-300">{t('AI COACH ANALYSIS · ONLY YOU SEE THIS')}</p>
                <p className="mt-1 text-sm text-slate-400">
                    {loading ? t('Loading...')
                        : insight ? <>{t('Generated')} {new Date(insight.created_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}{outdated && <span className="text-amber-300"> · {t('there is a newer test')}</span>}</>
                            : t('Reads the InBody history, recent training and your notes, and suggests what to do with this client.')}
                </p>
            </div>
            <div className="flex gap-2">
                {insight && <button className="btn2 text-sm" onClick={() => setOpen(o => !o)}>{open ? t('Hide') : t('Show')}</button>}
                <button className="btn text-sm" onClick={generate} disabled={running || loading}>
                    {running ? t('Analysing... (up to 1 min)') : insight ? t('New analysis') : `✨ ${t('Analyse with AI')}`}
                </button>
            </div>
        </div>

        {error && <p role="alert" className="text-sm text-amber-200">{error}</p>}

        {c && open && <div className="space-y-4">
            <p className="whitespace-pre-wrap leading-relaxed text-slate-100">{c.summary}</p>
            <div className="grid gap-4 md:grid-cols-2">
                {SECTIONS.filter(s => c[s.key]?.length).map(s => <div key={s.key} className="rounded-xl bg-slate-800/60 p-4">
                    <h3 className={`text-sm font-bold ${s.tone}`}>{t(s.title)}</h3>
                    <ul className="mt-2 list-disc space-y-1.5 ps-5 text-sm text-slate-200">{c[s.key].map((item, i) => <li key={i}>{item}</li>)}</ul>
                </div>)}
            </div>
            {c.refer_to_professional && <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm">
                <p className="font-bold text-amber-200">⚠ {t('Refer to a professional')}</p>
                <p className="mt-1 text-amber-100">{c.refer_to_professional}</p>
            </div>}
            {c.next_assessment && <p className="text-sm text-slate-300"><span className="font-semibold text-slate-100">{t('Next assessment')}: </span>{c.next_assessment}</p>}
            <p className="text-xs text-slate-500">{t('AI-generated support for your decisions. It is not a medical diagnosis; check it against what you know about the client.')}</p>
        </div>}
    </section>;
}
