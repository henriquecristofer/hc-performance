'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

/** Client home: the coach sent a health questionnaire that is not answered yet. */
export default function HealthFormPrompt({ clientId }: { clientId: string }) {
    const { t, lang } = useT();
    const [code, setCode] = useState('');

    useEffect(() => {
        let active = true;
        void supabase().from('health_questionnaires').select('code').eq('client_id', clientId)
            .is('submitted_at', null).gt('expires_at', new Date().toISOString())
            .order('created_at', { ascending: false }).limit(1)
            .then(({ data }) => { if (active) setCode((data?.[0] as { code: string } | undefined)?.code || ''); });
        return () => { active = false; };
    }, [clientId]);

    if (!code) return null;
    return <section className="card space-y-3 border-teal-500/50">
        <p className="text-lg font-bold">🩺 {t('Your coach sent you a health questionnaire')}</p>
        <p className="text-sm text-slate-300">{t('It takes about 5 minutes and helps your coach build your plan safely.')}</p>
        <a className="btn inline-block" href={`/health-form?code=${code}&lang=${lang}`}>{t('Answer now')}</a>
    </section>;
}
