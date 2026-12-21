'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { illustrationFor, type Figure } from '@/lib/exercise3d';

/** Still picture for each exercise, taken from its demo video (or its image). Cached for the page's lifetime. */
const cache = new Map<string, string | null>();
/** Exercise names, to find the HC 3D illustration (preferred over uploaded media). */
const nameCache = new Map<string, string>();

function frameFrom(url: string): Promise<string | null> {
    return new Promise(resolve => {
        const video = document.createElement('video');
        let done = false;
        const finish = (v: string | null) => { if (done) return; done = true; video.removeAttribute('src'); video.load(); resolve(v); };
        video.crossOrigin = 'anonymous';
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.onloadedmetadata = () => { video.currentTime = Math.min(Math.max(video.duration * 0.4, 0.1), 3); };
        video.onseeked = () => {
            try {
                const w = 360, h = Math.round((video.videoHeight / video.videoWidth) * w) || 270;
                const c = document.createElement('canvas');
                c.width = w; c.height = h;
                c.getContext('2d')!.drawImage(video, 0, 0, w, h);
                finish(c.toDataURL('image/jpeg', 0.8));
            } catch { finish(null); }
        };
        video.onerror = () => finish(null);
        setTimeout(() => finish(null), 15000);
        video.src = url;
    });
}

async function run<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

export function useExerciseThumbs(exerciseIds: string[], enabled = true, figure: Figure = 'male'): { thumbs: Record<string, string>; loading: boolean } {
    const key = Array.from(new Set(exerciseIds)).sort().join(',');
    const [thumbs, setThumbs] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!enabled || !key) return;
        let active = true;
        const allIds = key.split(',');
        setLoading(true);
        void (async () => {
            const db = supabase();
            const missing = allIds.filter(id => !nameCache.has(id));
            if (missing.length) {
                const { data: rows } = await db.from('exercises').select('id,name').in('id', missing);
                for (const r of (rows || []) as { id: string; name: string }[]) nameCache.set(r.id, r.name);
                for (const id of missing) if (!nameCache.has(id)) nameCache.set(id, '');
            }
            if (!active) return;
            const known: Record<string, string> = {};
            const ids: string[] = [];
            for (const id of allIds) {
                const art = illustrationFor(nameCache.get(id), figure);
                if (art) known[id] = art; else ids.push(id);
            }
            for (const id of ids) { const v = cache.get(id); if (v) known[id] = v; }
            setThumbs(known);
            const todo = ids.filter(id => !cache.has(id));
            if (!todo.length) { setLoading(false); return; }
            const { data } = await db.from('exercise_media').select('exercise_id,kind,storage_path,external_url,sort_order')
                .in('exercise_id', todo).order('sort_order');
            const first: Record<string, { kind: string; storage_path: string | null; external_url: string | null }> = {};
            for (const m of (data || []) as { exercise_id: string; kind: string; storage_path: string | null; external_url: string | null }[])
                if (!first[m.exercise_id] && (m.storage_path || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(m.external_url || ''))) first[m.exercise_id] = m;
            const paths = Object.values(first).map(m => m.storage_path).filter((p): p is string => !!p);
            const urls: Record<string, string> = {};
            if (paths.length) {
                const { data: signed } = await db.storage.from('exercise-media').createSignedUrls(paths, 3600);
                for (const s of signed || []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
            }
            for (const id of todo) if (!first[id]) cache.set(id, null);
            await run(Object.entries(first), 4, async ([id, m]) => {
                const url = m.storage_path ? urls[m.storage_path] : m.external_url;
                let pic: string | null = null;
                if (url) pic = m.kind === 'image' || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(m.storage_path || m.external_url || '') ? url : await frameFrom(url);
                cache.set(id, pic);
                if (pic && active) setThumbs(prev => ({ ...prev, [id]: pic! }));
            });
            if (active) setLoading(false);
        })();
        return () => { active = false; };
    }, [key, enabled, figure]);

    return { thumbs, loading };
}
