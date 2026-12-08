'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';

export const THEME_STORAGE_KEY = 'hc-performance-theme';
type Theme = 'dark' | 'light';

/** Dark / light screen. Saved on this device; applied before the page paints (see app/layout.tsx). */
export default function ThemeSwitcher({ className = '' }: { className?: string }) {
    const { t } = useT();
    const [theme, setTheme] = useState<Theme>('dark');

    useEffect(() => {
        setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    }, []);

    function choose(next: Theme) {
        setTheme(next);
        if (next === 'light') document.documentElement.dataset.theme = 'light';
        else delete document.documentElement.dataset.theme;
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#f5f4f1' : '#0a0a0a');
        try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* private mode */ }
    }

    return (
        <div className={`flex items-center gap-2 text-sm text-slate-400 ${className}`}>
            <span aria-hidden="true">{theme === 'light' ? '☀️' : '🌙'}</span>
            <div className="flex rounded-lg bg-slate-800 p-0.5" role="group" aria-label={t('Screen')}>
                {(['dark', 'light'] as const).map(value => (
                    <button key={value} type="button" onClick={() => choose(value)} aria-pressed={theme === value}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${theme === value ? 'bg-teal-400 text-slate-950' : 'text-slate-400'}`}>
                        {value === 'dark' ? t('Dark') : t('Light')}
                    </button>
                ))}
            </div>
        </div>
    );
}
