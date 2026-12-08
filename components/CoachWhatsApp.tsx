'use client';

import { useT } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';

/** Client: "Message my coach" on WhatsApp, using the number the coach saved in My brand. Hidden when there is none. */
export default function CoachWhatsApp({ variant = 'card', className = '' }: { variant?: 'card' | 'link'; className?: string }) {
    const { t } = useT();
    const brand = useBrand(null, true);
    if (!brand.whatsapp) return null;
    const first = (brand.coachName || '').trim().split(/\s+/)[0] || '';
    const href = `https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(first ? `Hi ${first}! ` : 'Hi coach! ')}`;
    const icon = (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3Z" />
        </svg>
    );
    if (variant === 'link') {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 text-sm text-teal-300 hover:text-teal-200 ${className}`}>
                {icon}{t('Message my coach')}
            </a>
        );
    }
    return (
        <a href={href} target="_blank" rel="noopener noreferrer"
            className={`card flex items-center gap-3 border border-teal-500/30 hover:border-teal-400 transition-colors ${className}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-400/15 text-teal-300">{icon}</span>
            <span className="min-w-0">
                <span className="block font-semibold">{t('Message my coach on WhatsApp')}</span>
                <span className="block text-sm text-slate-400">{t('Questions about your training? Send a message.')}</span>
            </span>
        </a>
    );
}
