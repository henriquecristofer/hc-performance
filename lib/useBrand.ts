'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export const DEFAULT_LOGO = '/brand/wordmark.png';

export type Brand = { logoUrl: string; instagram: string | null; coachId: string | null; whatsapp?: string | null; coachName?: string | null; brandColor?: string | null };

/** Public URL of a logo stored in the "brand-logos" bucket. */
export function logoUrl(path: string | null | undefined): string {
    if (!path) return DEFAULT_LOGO;
    return supabase().storage.from('brand-logos').getPublicUrl(path).data.publicUrl;
}

/**
 * The brand to show: the coach's own (coach), the coach's (client), or the coach of `clientId`
 * when a coach prints for a client. Falls back to the HC Performance logo with no Instagram.
 */
export function useBrand(clientId?: string | null, enabled = true): Brand {
    const [brand, setBrand] = useState<Brand>({ logoUrl: DEFAULT_LOGO, instagram: null, coachId: null });
    useEffect(() => {
        if (!enabled) return;
        let active = true;
        void supabase().rpc('brand_for', { p_client: clientId || null }).then(({ data }) => {
            if (!active || !data) return;
            const b = data as { coach_id: string | null; instagram: string | null; logo_path: string | null; whatsapp?: string | null; coach_name?: string | null; brand_color?: string | null };
            setBrand({ logoUrl: logoUrl(b.logo_path), instagram: b.instagram || null, coachId: b.coach_id, whatsapp: b.whatsapp || null, coachName: b.coach_name || null, brandColor: b.brand_color || null });
        });
        return () => { active = false; };
    }, [clientId, enabled]);
    return brand;
}
