'use client';

import { INSTAGRAM_HANDLE } from '@/lib/brand';
import { useBrand } from '@/lib/useBrand';

/**
 * Instagram handle with the Instagram glyph; opens the profile in a new tab.
 * `coach`: show the signed-in coach's (or the client's coach's) Instagram instead of HC Performance's;
 * nothing is shown when that coach has not added one.
 */
export default function InstagramLink({ className = '', coach = false }: { className?: string; coach?: boolean }) {
    const brand = useBrand(null, coach);
    const handle = coach ? brand.instagram : INSTAGRAM_HANDLE;
    if (!handle) return null;
    return (
        <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noopener noreferrer" dir="ltr"
            className={`inline-flex items-center gap-2 text-sm text-teal-300 hover:text-teal-200 ${className}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
            </svg>
            @{handle}
        </a>
    );
}
