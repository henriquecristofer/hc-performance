'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = 'hc-performance-install-dismissed';

export default function InstallPrompt() {
    const { t } = useT();
    const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
    const [isIos, setIsIos] = useState(false);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const standalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone === true;
        let dismissed = false;
        try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* ignore */ }
        if (standalone || dismissed) return;

        // iPhone, and iPad (which reports itself as a Mac with touch).
        const ua = navigator.userAgent;
        const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
        if (ios) { setIsIos(true); setVisible(true); }

        function onPrompt(e: Event) {
            e.preventDefault();
            setInstallEvent(e as InstallEvent);
            setVisible(true);
        }
        function onInstalled() { setVisible(false); }
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);

    function dismiss() {
        try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
        setVisible(false);
    }

    async function install() {
        if (!installEvent) return;
        await installEvent.prompt();
        const choice = await installEvent.userChoice;
        if (choice.outcome === 'accepted') setVisible(false);
        setInstallEvent(null);
    }

    if (!visible) return null;

    return (
        <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 border-teal-500/40">
            <div className="flex items-center gap-3">
                <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-xl" />
                <div>
                    <p className="font-bold">{t('Install HC Performance')}</p>
                    <p className="text-sm muted">
                        {isIos
                            ? <>{t("In Safari, tap the Share button")} <span aria-hidden="true">(□↑)</span>{t(", then \"Add to Home Screen\".")}</>
                            : t('Open it from your home screen, full screen, like a regular app.')}
                    </p>
                </div>
            </div>
            <div className="flex gap-2">
                {installEvent && <button className="btn" onClick={() => void install()}>{t('Install')}</button>}
                <button className="btn2" onClick={dismiss}>{t('Not now')}</button>
            </div>
        </div>
    );
}
