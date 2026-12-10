'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, useT, type Lang } from '@/lib/i18n';
import { waNumber } from './WhatsAppReminders';
import { HEALTH_FORM, healthAlerts, type HealthAnswers, type HealthQuestion } from '@/lib/healthForm';

const MESSAGES: Record<Lang, string> = {
    en: 'Hi {name}! 💪 Before we start, please fill in this short health questionnaire (about 5 minutes). Your answers help me build your plan safely:\n{link}',
    pt: 'Oi {name}! 💪 Antes de começarmos, preencha este questionário de saúde rapidinho (uns 5 minutos). Suas respostas me ajudam a montar seu plano com segurança:\n{link}',
    ar: 'مرحبًا {name}! 💪 قبل أن نبدأ، يرجى تعبئة استبيان الصحة القصير هذا (حوالي 5 دقائق). إجاباتك تساعدني على إعداد خطتك بأمان:\n{link}'
};

const QUESTIONS = HEALTH_FORM.flatMap(s => s.questions);

type Row = { id: string; code: string; answers: HealthAnswers | null; created_at: string; submitted_at: string | null; expires_at: string };

/** Coach: send the health questionnaire to a client and read the answers. */
export default function HealthQuestionnaire({ clientId, clientName, phone }: { clientId: string; clientName: string; phone: string }) {
    const { t, locale } = useT();
    const [rows, setRows] = useState<Row[] | null>(null);
    const [lang, setLang] = useState<Lang>('en');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [open, setOpen] = useState(false);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        void supabase().from('health_questionnaires').select('id,code,answers,created_at,submitted_at,expires_at')
            .eq('client_id', clientId).order('created_at', { ascending: false }).limit(10)
            .then(({ data, error: e }) => {
                if (!active) return;
                if (e) { setRows([]); if (!/health_questionnaires/.test(e.message)) setError(e.message); return; }
                setRows((data || []) as Row[]);
            });
        return () => { active = false; };
    }, [clientId, reload]);

    async function create() {
        setBusy(true); setError(''); setCopied(false);
        const { error: e } = await supabase().rpc('create_health_questionnaire', { p_client: clientId });
        setBusy(false);
        if (e) { setError(e.message.includes('create_health_questionnaire') ? `${t('This feature is not set up yet.')} (${e.message})` : t(e.message)); return; }
        setReload(r => r + 1);
    }

    if (rows === null) return null;

    const answered = rows.find(r => r.submitted_at && r.answers);
    const pending = rows.find(r => !r.submitted_at && new Date(r.expires_at) > new Date());
    const first = clientName.trim().split(/\s+/)[0] || '';
    const link = pending ? `${window.location.origin}/health-form?code=${pending.code}&lang=${lang}` : '';
    const text = MESSAGES[lang].replace('{name}', first).replace('{link}', link);
    const number = waNumber(phone);

    function show(q: HealthQuestion, a: HealthAnswers) {
        const v = a[q.id];
        if (v === undefined || (Array.isArray(v) ? !v.length : !String(v).trim())) return null;
        let out: string;
        if (q.options) out = (Array.isArray(v) ? v : [v]).map(id => t(q.options!.find(o => o.id === id)?.label || id)).join(', ');
        else if (q.type === 'date') out = new Date(`${v}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
        else out = `${v}${q.unit ? ` ${q.unit}` : ''}`;
        return out;
    }

    const alerts = answered?.answers ? healthAlerts(answered.answers) : [];

    return <div className="space-y-3 rounded-xl border border-slate-700 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">🩺 {t('Health questionnaire')}</p>
            {answered && <span className="text-xs text-teal-300">✓ {t('Answered on {date}', { date: new Date(answered.submitted_at!).toLocaleDateString(locale) })}</span>}
        </div>

        {answered?.answers && <>
            {alerts.length > 0 && <div className="space-y-1 rounded-lg border border-amber-500/50 bg-amber-500/10 p-2 text-sm text-amber-100">
                <p className="font-semibold text-amber-300">⚠️ {t('Pay attention')}</p>
                {alerts.map(id => {
                    const q = QUESTIONS.find(x => x.id === id)!;
                    const detail = answered.answers![`${id}_detail`] || (id === 'conditions' ? answered.answers!.conditions_other : '');
                    const value = q.options && q.options.length === 2 ? '' : show(q, answered.answers!);
                    return <p key={id}>• {t(q.label)}{value ? `: ${value}` : ''}{detail ? ` — ${detail}` : ''}</p>;
                })}
            </div>}
            <button type="button" className="btn2 text-sm" onClick={() => setOpen(o => !o)}>{open ? t('Hide answers') : t('See answers')}</button>
            {open && <div className="space-y-4">
                {HEALTH_FORM.map(s => {
                    const items = s.questions.map(q => ({ q, v: show(q, answered.answers!) })).filter(x => x.v);
                    if (!items.length) return null;
                    return <div key={s.title} className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t(s.title)}</p>
                        {items.map(({ q, v }) => <div key={q.id} className="text-sm">
                            <span className="text-slate-400">{t(q.label)}</span>
                            <p className="whitespace-pre-wrap">{v}</p>
                        </div>)}
                    </div>;
                })}
            </div>}
        </>}

        {!answered && !pending && <p className="text-sm text-slate-400">{t('Send a short questionnaire about health, lifestyle and goals. The client answers on the phone, without logging in, and the answers appear here.')}</p>}

        {pending
            ? <div className="space-y-2">
                <p className="text-sm text-slate-400">{t('Waiting for the answers. Link valid until {date}.', { date: new Date(pending.expires_at).toLocaleDateString(locale) })}</p>
                <input readOnly value={link} onFocus={e => e.target.select()} className="text-sm" aria-label={t('Questionnaire link')} />
                <div className="flex flex-wrap items-center gap-2">
                    <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => setLang(e.target.value as Lang)}>
                        {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                    </select>
                    <a className="btn text-sm" href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">💬 {number ? t('Send on WhatsApp') : t('Choose contact on WhatsApp')}</a>
                    <button className="btn2 text-sm" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? `✓ ${t('Copied')}` : t('Copy message')}</button>
                    <a className="btn2 text-sm" href={link} target="_blank" rel="noopener noreferrer">{t('Fill in with the client')}</a>
                </div>
            </div>
            : <button className="btn text-sm" disabled={busy} onClick={() => void create()}>{busy ? t('Creating...') : answered ? `🔁 ${t('Send again (update)')}` : `🩺 ${t('Send health questionnaire')}`}</button>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
    </div>;
}
