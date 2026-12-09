'use client';
// App translations. The English text is the key: t('Start workout') returns
// the Portuguese/Arabic version when it exists, otherwise the English text.
// To translate a new string, wrap it in t() and add it to lib/i18n/pt.ts and ar.ts.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import pt from './i18n/pt';
import ar from './i18n/ar';

export type Lang = 'en' | 'pt' | 'ar';
export const LANGS: { code: Lang; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'pt', label: 'Português' },
    { code: 'ar', label: 'العربية' }
];
export const LANG_STORAGE_KEY = 'hc-performance-lang';

const DICTS: Record<Lang, Record<string, string>> = { en: {}, pt, ar };
// Arabic text with Western digits: weights and reps stay easy to read.
const LOCALES: Record<Lang, string> = { en: 'en-US', pt: 'pt-BR', ar: 'ar-u-nu-latn' };

export type TFunction = (text: string, vars?: Record<string, string | number>) => string;

function translate(lang: Lang, text: string, vars?: Record<string, string | number>) {
    let out = DICTS[lang][text] ?? text;
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
    return out;
}

export function detectLang(): Lang {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'pt' || saved === 'ar') return saved;
    const nav = (navigator.language || 'en').toLowerCase();
    return nav.startsWith('pt') ? 'pt' : nav.startsWith('ar') ? 'ar' : 'en';
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: TFunction; locale: string; dir: 'ltr' | 'rtl' };
const I18nContext = createContext<Ctx>({
    lang: 'en', setLang: () => {}, t: (s, v) => translate('en', s, v), locale: 'en-US', dir: 'ltr'
});

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>('en');

    useEffect(() => { setLangState(detectLang()); }, []);
    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }, [lang]);

    const setLang = useCallback((l: Lang) => {
        window.localStorage.setItem(LANG_STORAGE_KEY, l);
        setLangState(l);
    }, []);

    const value = useMemo<Ctx>(() => ({
        lang, setLang,
        t: (s, v) => translate(lang, s, v),
        locale: LOCALES[lang],
        dir: lang === 'ar' ? 'rtl' : 'ltr'
    }), [lang, setLang]);

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() { return useContext(I18nContext); }

/** Small language picker used in the menu and on the login page. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
    const { lang, setLang, t } = useT();
    return <label className={`flex items-center gap-2 text-sm text-slate-400 ${className}`}>
        <span aria-hidden="true">🌐</span>
        <span className="sr-only">{t('Language')}</span>
        <select className="!w-auto !py-1.5 text-sm" value={lang} onChange={e => setLang(e.target.value as Lang)} aria-label={t('Language')}>
            {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
    </label>;
}

export const PDF_LANG_STORAGE_KEY = 'hc-performance-pdf-lang';

/**
 * Printable pages (PDFs) have their own language, independent of the app: English by default,
 * the last choice is remembered. A small picker floats at the top (hidden when printing).
 */
export function PdfLanguageProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>('en');
    useEffect(() => {
        // A link can choose the language (?lang=pt), e.g. the one the coach sent on WhatsApp.
        const fromUrl = new URLSearchParams(window.location.search).get('lang');
        const saved = fromUrl || window.localStorage.getItem(PDF_LANG_STORAGE_KEY);
        if (saved === 'en' || saved === 'pt' || saved === 'ar') setLangState(saved);
    }, []);
    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }, [lang]);
    const setLang = useCallback((l: Lang) => {
        window.localStorage.setItem(PDF_LANG_STORAGE_KEY, l);
        setLangState(l);
    }, []);
    const value = useMemo<Ctx>(() => ({
        lang, setLang,
        t: (s, v) => translate(lang, s, v),
        locale: LOCALES[lang],
        dir: lang === 'ar' ? 'rtl' : 'ltr'
    }), [lang, setLang]);
    return <I18nContext.Provider value={value}>
        <div className="no-print fixed end-3 top-3 z-50 flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-sm text-neutral-800 shadow">
            <span aria-hidden="true">🌐</span>
            <label className="sr-only" htmlFor="pdf-lang">PDF language</label>
            <select id="pdf-lang" className="!w-auto !border-0 !bg-white !py-1 !text-neutral-900" value={lang} onChange={e => setLang(e.target.value as Lang)}>
                {LANGS.map(l => <option key={l.code} value={l.code}>PDF: {l.label}</option>)}
            </select>
        </div>
        {children}
    </I18nContext.Provider>;
}
