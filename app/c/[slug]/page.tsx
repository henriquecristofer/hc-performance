'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useT, LanguageSwitcher } from '@/lib/i18n';
import { logoUrl } from '@/lib/useBrand';

type Page = {
    coach_id: string; name: string; instagram: string | null; logo_path: string | null;
    headline: string | null; bio: string | null; services: string | null; whatsapp: string | null;
};

/** Public coach page for the Instagram bio: who they are, what they offer, and a sign-up button. */
export default function CoachPublicPage() {
    const { t } = useT();
    const params = useParams<{ slug: string }>();
    const [page, setPage] = useState<Page | null | undefined>(undefined);

    useEffect(() => {
        const slug = String(params?.slug || '');
        if (!/^[a-z0-9-]{3,40}$/.test(slug)) { setPage(null); return; }
        void supabase().rpc('public_coach_page', { p_slug: slug }).then(({ data }) => setPage((data as Page | null) || null));
    }, [params]);

    useEffect(() => {
        if (page) document.title = `${page.name} - HC Performance`;
    }, [page]);

    if (page === undefined) return <main className="min-h-screen grid place-items-center p-8 muted">{t('Loading...')}</main>;
    if (page === null) return <main className="min-h-screen grid place-items-center p-8 text-center">
        <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark.png" alt="HC Performance" className="mx-auto h-auto w-44" />
            <p className="muted">{t('This page is not available.')}</p>
        </div>
    </main>;

    const services = (page.services || '').split('\n').map(s => s.trim()).filter(Boolean);
    const signup = `/login?coach=${page.coach_id}`;
    const whatsapp = page.whatsapp ? `https://wa.me/${page.whatsapp}?text=${encodeURIComponent(t('Hi! I would like to know more about training with you.'))}` : '';

    return <main className="min-h-screen px-5 py-10">
        <div className="mx-auto max-w-lg space-y-8">
            <div className="flex justify-end"><LanguageSwitcher /></div>
            <header className="space-y-4 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoUrl(page.logo_path)} alt={page.name} className="mx-auto h-auto max-h-28 w-auto max-w-[16rem] object-contain" />
                <h1 className="text-3xl font-extrabold">{page.name}</h1>
                {page.headline && <p className="text-lg text-teal-300">{page.headline}</p>}
            </header>

            <div className="space-y-3">
                <a href={signup} className="btn block w-full py-4 text-center text-lg font-bold">{t('I want to train with you')}</a>
                {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn2 block w-full py-3 text-center">{t('Talk on WhatsApp')}</a>}
            </div>

            {page.bio && <section className="card space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t('About')}</h2>
                <p className="whitespace-pre-wrap leading-relaxed">{page.bio}</p>
            </section>}

            {services.length > 0 && <section className="card space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-400">{t('What I offer')}</h2>
                <ul className="space-y-2">
                    {services.map(s => <li key={s} className="flex gap-2"><span className="text-teal-300">✓</span><span>{s}</span></li>)}
                </ul>
            </section>}

            <footer className="space-y-3 text-center text-sm">
                {page.instagram && <a href={`https://www.instagram.com/${page.instagram}/`} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-teal-300">@{page.instagram}</a>}
                <p className="text-slate-500">{t('Already training?')} <a href="/login" className="underline">{t('Sign in')}</a></p>
            </footer>
        </div>
    </main>;
}
