'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import { WelcomeBody } from '@/components/WelcomeGuide';
import type { WelcomeSection } from '@/lib/welcomeTemplate';

const GOLD = '#bf9140';

type Guide = { title: string; subtitle: string | null; sections: WelcomeSection[] };

/** The client's welcome guide, ready to read in the app or print as PDF. */
export default function WelcomePage() {
    const { t } = useT();
    const [guide, setGuide] = useState<Guide | null | undefined>(undefined);
    const [error, setError] = useState('');
    const [clientId, setClientId] = useState('');
    const brand = useBrand(clientId, !!clientId);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) { setError(t('Sign in again.')); return; }
            const id = params.get('client') || user.id;
            setClientId(id);
            const { data, error: e } = await db.from('welcome_guides').select('title,subtitle,sections').eq('client_id', id).maybeSingle();
            if (e) { setError(e.message); return; }
            setGuide((data as Guide | null) || null);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (error) return <main className="p-8">{error}</main>;

    return (
        <div className="print-page">
            <div className="no-print print-toolbar">
                <a className="btn2" href="/">← {t('Back to the app')}</a>
                {guide && <button className="btn" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>}
                {guide && <span>{t('In the print window, choose "Save as PDF" as the destination.')}</span>}
            </div>
            <article className="print-sheet wg-sheet">
                {guide === undefined ? <p>{t('Loading...')}</p> : !guide ? <p className="wg-empty">{t('Your welcome guide is not ready yet.')}</p> : <>
                    <header className="wg-header">
                        <img className="wg-logo" src={brand.logoUrl} alt="HC Performance" />
                        <h1>{guide.title}</h1>
                        {guide.subtitle && <p>{guide.subtitle}</p>}
                    </header>
                    <div className="wg-content">
                        {guide.sections.map((s, i) => <section key={i} className="wg-section">
                            {s.title && <h2>{s.title}</h2>}
                            <WelcomeBody text={s.body} className="wg-body" />
                        </section>)}
                    </div>
                    <footer className="print-footer">
                        {brand.instagram && <p className="print-instagram">Instagram: <strong>@{brand.instagram}</strong></p>}
                        HC Performance · Private personal training · Strength &amp; performance
                    </footer>
                </>}
            </article>
            <style>{`
                .wg-sheet{padding:0!important;overflow:hidden}
                .wg-header{background:#0a0a0a;color:#fff;padding:28px 36px 24px;border-bottom:4px solid ${GOLD};-webkit-print-color-adjust:exact;print-color-adjust:exact}
                .wg-logo{height:40px;width:auto;margin-bottom:14px}
                .wg-header h1{font-size:30px;font-weight:800;line-height:1.15}
                .wg-header p{margin-top:8px;color:#d4d4d4;font-size:14px}
                .wg-content{padding:24px 36px 8px}
                .wg-section{margin-bottom:22px;break-inside:avoid-page}
                .wg-section h2{font-size:19px;font-weight:800;color:#111;border-inline-start:4px solid #111;padding-inline-start:12px;margin-bottom:10px}
                .wg-body{font-size:14px;line-height:1.65;color:#262626}
                .wg-body p{margin-bottom:10px;text-align:justify}
                .wg-body ul{margin:0 0 10px;padding-inline-start:22px;list-style:disc}
                .wg-body li{margin-bottom:6px}
                .wg-body strong{color:#000}
                .wg-sheet .print-footer{margin:0 36px 24px}
                .wg-empty{padding:32px;color:#737373}
                @media (max-width:640px){.wg-header,.wg-content{padding-left:18px;padding-right:18px}.wg-header h1{font-size:24px}}
                @media print{.wg-header{border-radius:0}}
            `}</style>
        </div>
    );
}
