'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { alertLines, type HealthAnswers } from '@/lib/healthForm';

/** Coach, during a session: short reminder of what the client reported in the health questionnaire. */
export default function HealthAlert({ clientId }: { clientId: string }) {
    const { t, locale } = useT();
    const [answers, setAnswers] = useState<HealthAnswers | null>(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!clientId) return;
        let active = true;
        void supabase().from('health_questionnaires').select('answers').eq('client_id', clientId)
            .not('submitted_at', 'is', null).order('submitted_at', { ascending: false }).limit(1)
            .then(({ data }) => { if (active) setAnswers(((data?.[0] as { answers: HealthAnswers | null } | undefined)?.answers) || null); });
        return () => { active = false; };
    }, [clientId]);

    const lines = answers ? alertLines(answers, t, locale) : [];
    if (!lines.length) return null;

    return <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-100">
        <button type="button" className="flex w-full items-center justify-between gap-2 text-start font-semibold text-amber-300" onClick={() => setOpen(o => !o)} aria-expanded={open}>
            <span>⚠️ {t('Health: {count} point(s) to watch', { count: lines.length })}</span>
            <span aria-hidden="true">{open ? '▲' : '▼'}</span>
        </button>
        {open && <div className="mt-2 space-y-1">{lines.map(l => <p key={l}>• {l}</p>)}</div>}
    </div>;
}
