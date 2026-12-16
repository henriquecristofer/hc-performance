'use client';
// Each coach's favourite, hidden and men/women workout templates (table coach_template_prefs, migrations 039 and 049).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

/** Who a template is for. 'all' = everyone (unisex). */
export type Audience = 'men' | 'women' | 'all';
export type TemplatePref = { favorite: boolean; hidden: boolean; audience?: Audience | null };

export function useTemplatePrefs() {
    const [prefs, setPrefs] = useState<Record<string, TemplatePref>>({});
    useEffect(() => {
        void supabase().from('coach_template_prefs').select('template_id,favorite,hidden,audience').then(async ({ data, error }) => {
            // Before migration 049 the audience column does not exist yet.
            let rows = data as { template_id: string; favorite: boolean; hidden: boolean; audience?: Audience | null }[] | null;
            if (error) rows = (await supabase().from('coach_template_prefs').select('template_id,favorite,hidden')).data;
            const map: Record<string, TemplatePref> = {};
            for (const r of rows || []) map[r.template_id] = { favorite: r.favorite, hidden: r.hidden, audience: r.audience ?? null };
            setPrefs(map);
        });
    }, []);

    const save = useCallback(async (templateId: string, change: Partial<TemplatePref>) => {
        const current = prefs[templateId] || { favorite: false, hidden: false, audience: null };
        const next = { ...current, ...change };
        setPrefs(p => ({ ...p, [templateId]: next }));
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) return;
        const row: Record<string, unknown> = { trainer_id: user.id, template_id: templateId, favorite: next.favorite, hidden: next.hidden };
        if ('audience' in change) row.audience = next.audience ?? null;
        const { error } = await db.from('coach_template_prefs').upsert(row);
        if (error) setPrefs(p => ({ ...p, [templateId]: current }));
    }, [prefs]);

    const toggle = useCallback((templateId: string, field: 'favorite' | 'hidden') => {
        const current = prefs[templateId] || { favorite: false, hidden: false };
        return save(templateId, { [field]: !current[field] });
    }, [prefs, save]);

    const setAudience = useCallback((templateId: string, audience: Audience | null) => save(templateId, { audience }), [save]);

    const isFav = (id: string) => !!prefs[id]?.favorite;
    const isHidden = (id: string) => !!prefs[id]?.hidden;
    /** The coach's own choice wins; otherwise the template's value; otherwise everyone. */
    const audienceOf = (t: { id: string; audience?: string | null }): Audience =>
        prefs[t.id]?.audience || (t.audience === 'men' || t.audience === 'women' ? t.audience : 'all');
    return { prefs, toggle, isFav, isHidden, setAudience, audienceOf };
}

/** Matches the men/women filter: '' = every template, otherwise only templates marked that way. */
export function matchesAudience(a: Audience, filter: '' | Audience) {
    return !filter || a === filter;
}
