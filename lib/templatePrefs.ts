'use client';
// Each coach's favourite and hidden workout templates (table coach_template_prefs, migration 039).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type TemplatePref = { favorite: boolean; hidden: boolean };

export function useTemplatePrefs() {
    const [prefs, setPrefs] = useState<Record<string, TemplatePref>>({});
    useEffect(() => {
        void supabase().from('coach_template_prefs').select('template_id,favorite,hidden').then(({ data }) => {
            const map: Record<string, TemplatePref> = {};
            for (const r of (data || []) as { template_id: string; favorite: boolean; hidden: boolean }[]) map[r.template_id] = { favorite: r.favorite, hidden: r.hidden };
            setPrefs(map);
        });
    }, []);

    const toggle = useCallback(async (templateId: string, field: keyof TemplatePref) => {
        const current = prefs[templateId] || { favorite: false, hidden: false };
        const next = { ...current, [field]: !current[field] };
        setPrefs(p => ({ ...p, [templateId]: next }));
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) return;
        const { error } = await db.from('coach_template_prefs').upsert({ trainer_id: user.id, template_id: templateId, ...next });
        if (error) setPrefs(p => ({ ...p, [templateId]: current }));
    }, [prefs]);

    const isFav = (id: string) => !!prefs[id]?.favorite;
    const isHidden = (id: string) => !!prefs[id]?.hidden;
    return { prefs, toggle, isFav, isHidden };
}
