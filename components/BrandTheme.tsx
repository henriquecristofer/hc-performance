'use client';

import { useEffect } from 'react';
import { useBrand } from '@/lib/useBrand';
import { applyBrandColor } from '@/lib/brandColor';

/** Applies the coach's brand colour (the coach's own, or the client's coach's). Renders nothing. */
export default function BrandTheme() {
    const brand = useBrand(null, true);
    useEffect(() => {
        applyBrandColor(brand.brandColor || null);
    }, [brand.brandColor]);
    return null;
}
