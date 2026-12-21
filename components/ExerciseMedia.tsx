'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { illustrationFor, useFigure } from '@/lib/exercise3d';

type Media = {
    id: string;
    kind: string;
    storage_path: string | null;
    external_url: string | null;
    url?: string;
};

const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 50 * 1024 * 1024;

function youtubeEmbed(url: string) {
    try {
        const parsed = new URL(url);
        let id = '';
        if (parsed.hostname === 'youtu.be') id = parsed.pathname.split('/')[1];
        else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(parsed.hostname)) {
            id = parsed.searchParams.get('v') || parsed.pathname.split('/')[2] || '';
        }
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    } catch {
        return null;
    }
}

function isDirectVideo(item: Media) {
    return item.kind === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(item.external_url || '');
}

/** A short demo clip that plays on a loop, muted, like a GIF. Tap to pause; ⛶ for full screen. */
function LoopVideo({ src }: { src: string }) {
    const { t } = useT();
    const ref = useRef<HTMLVideoElement>(null);
    const [paused, setPaused] = useState(false);

    function toggle() {
        const v = ref.current;
        if (!v) return;
        if (v.paused) { void v.play(); setPaused(false); } else { v.pause(); setPaused(true); }
    }
    function fullscreen() {
        const v = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
        if (!v) return;
        if (v.requestFullscreen) void v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
        else v.webkitEnterFullscreen?.();
    }

    return <div className="relative overflow-hidden rounded-xl bg-black">
        <video ref={ref} src={src} autoPlay muted loop playsInline preload="metadata"
            onClick={toggle} className="mx-auto max-h-72 w-full cursor-pointer object-contain" aria-label={t('Exercise demonstration')} />
        {paused && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-4xl text-white/80">▶</span>}
        <button type="button" onClick={fullscreen} aria-label={t('Full screen')}
            className="absolute bottom-2 end-2 rounded-lg bg-black/60 px-2 py-1 text-sm text-white">⛶</button>
    </div>;
}

export default function ExerciseMedia({ exerciseId, inline = false, canUpload = false, clientId = null }: {
    exerciseId: string;
    /** Whose workout this is: picks the male or female 3D illustration. */
    clientId?: string | null;
    /** Show the demo directly (workout log). Otherwise a "Watch" button (builder). */
    inline?: boolean;
    /** Coach can add a clip straight from the tablet. */
    canUpload?: boolean;
}) {
    const { t } = useT();
    const box = useRef<HTMLDivElement>(null);
    const [media, setMedia] = useState<Media[]>([]);
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(false);
    const [open, setOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [uploading, setUploading] = useState(false);
    const [reload, setReload] = useState(0);
    const [exerciseName, setExerciseName] = useState('');
    const [figure, chooseFigure] = useFigure(clientId);
    const art = illustrationFor(exerciseName, figure);

    // Load only when the exercise is actually on screen (opened card).
    useEffect(() => {
        const el = box.current;
        if (!el || visible) return;
        const io = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); }
        }, { rootMargin: '200px' });
        io.observe(el);
        return () => io.disconnect();
    }, [visible]);

    useEffect(() => {
        if (!visible || !exerciseId) return;
        let active = true;
        (async () => {
            const db = supabase();
            void db.from('exercises').select('name').eq('id', exerciseId).maybeSingle()
                .then(({ data: ex }) => { if (active) setExerciseName((ex as { name?: string } | null)?.name || ''); });
            const { data, error } = await db.from('exercise_media').select('id,kind,storage_path,external_url')
                .eq('exercise_id', exerciseId).order('sort_order');
            if (!active) return;
            if (error) { setMessage(error.message); return; }
            const list = data ?? [];
            const paths = list.map(m => m.storage_path).filter((p): p is string => !!p);
            const urls: Record<string, string> = {};
            if (paths.length) {
                const { data: signed } = await db.storage.from('exercise-media').createSignedUrls(paths, 3600);
                for (const s of signed || []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
            }
            // Videos first: they are the most useful demo.
            const items = list.map(m => ({ ...m, url: m.storage_path ? urls[m.storage_path] : undefined }))
                .sort((a, b) => Number(isDirectVideo(b)) - Number(isDirectVideo(a)));
            if (active) { setMedia(items); setIndex(0); }
        })();
        return () => { active = false; };
    }, [exerciseId, visible, reload]);

    async function upload(file: File) {
        setMessage('');
        if (![...VIDEO_TYPES, ...IMAGE_TYPES].includes(file.type)) { setMessage(t('Use an MP4/MOV video or a JPG/PNG image.')); return; }
        if (file.size > MAX_BYTES) { setMessage(t('File is larger than 50 MB. Record a shorter clip (5-15 seconds is ideal).')); return; }
        setUploading(true);
        try {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw new Error(t('Sign in again.'));
            const ext = (file.name.split('.').pop() || (file.type.startsWith('video/') ? 'mp4' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '');
            const path = `${user.id}/${exerciseId}/${crypto.randomUUID()}.${ext}`;
            const up = await db.storage.from('exercise-media').upload(path, file, { contentType: file.type, upsert: false });
            if (up.error) throw up.error;
            const { error } = await db.from('exercise_media').insert({
                exercise_id: exerciseId,
                kind: file.type.startsWith('video/') ? 'video' : 'image',
                storage_path: path,
                external_url: null,
                sort_order: 0
            });
            if (error) { await db.storage.from('exercise-media').remove([path]); throw error; }
            setReload(r => r + 1);
            setOpen(true);
        } catch (e) {
            setMessage((e as { message?: string } | null)?.message || t('Upload failed.'));
        } finally {
            setUploading(false);
        }
    }

    // The 3D illustration replaces uploaded photos; demo videos stay available.
    const shown: Media[] = art
        ? [{ id: 'hc-3d', kind: 'image', storage_path: null, external_url: null, url: art }, ...media.filter(m => m.kind !== 'image' || isDirectVideo(m))]
        : media;
    const item = shown[Math.min(index, shown.length - 1)];
    const show = inline || open;

    function render(m: Media) {
        const embed = m.external_url ? youtubeEmbed(m.external_url) : null;
        const src = m.url || (m.external_url && /^https:\/\//i.test(m.external_url) ? m.external_url : '');
        if (embed) return <iframe src={embed} title={t('Exercise demonstration')} className="aspect-video w-full rounded-xl" allowFullScreen loading="lazy" />;
        if (src && isDirectVideo(m)) return <LoopVideo key={src} src={src} />;
        if (m.id === 'hc-3d') return <div className="space-y-1">
            <img src={m.url} alt={t('Exercise illustration')} loading="lazy" className="mx-auto max-h-72 w-full rounded-xl bg-gradient-to-b from-neutral-900 to-black object-contain" />
            <div className="flex justify-center gap-1 text-xs">
                {(['male', 'female'] as const).map(g => <button key={g} type="button" onClick={() => chooseFigure(g)}
                    className={`rounded-lg px-2.5 py-1 ${figure === g ? 'bg-teal-400/20 text-teal-200' : 'bg-slate-800 text-slate-400'}`}>
                    {g === 'male' ? t('Male figure') : t('Female figure')}
                </button>)}
            </div>
        </div>;
        if (src && m.kind === 'image') return <img src={src} alt={t('Exercise demonstration')} className="mx-auto max-h-72 w-full rounded-xl bg-black object-contain" />;
        if (src) return <a href={src} target="_blank" rel="noopener noreferrer" className="text-sm text-teal-400 underline">{t('Open demonstration')}</a>;
        return <p className="text-xs text-slate-400">{t('Media unavailable')}</p>;
    }

    const uploadButton = canUpload && <label className={`inline-flex cursor-pointer items-center gap-1 text-sm text-teal-300 underline ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
        {uploading ? t('Uploading...') : media.length || art ? `+ ${t('Add another clip')}` : `🎥 ${t('Add demo video')}`}
        <input type="file" accept="video/*,image/*" className="sr-only" disabled={uploading}
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} />
    </label>;

    return <div ref={box} className="space-y-2">
        {shown.length > 0 && !inline && <button type="button" className="btn2 text-sm" onClick={() => setOpen(o => !o)}>
            {open ? t('Hide demonstration') : t('Watch demonstration')}
        </button>}
        {show && item && render(item)}
        {show && shown.length > 1 && <div className="flex flex-wrap items-center gap-2">
            {shown.map((m, i) => <button key={m.id} type="button" onClick={() => setIndex(i)}
                className={`rounded-lg px-2.5 py-1 text-xs ${i === index ? 'bg-teal-400/20 text-teal-200' : 'bg-slate-700 text-slate-300'}`}>
                {m.id === 'hc-3d' ? t('3D') : <>{isDirectVideo(m) || youtubeEmbed(m.external_url || '') ? t('Video') : t('Image')} {i + (art ? 0 : 1)}</>}
            </button>)}
        </div>}
        {uploadButton}
        {message && <p className="text-xs text-amber-300">{message}</p>}
    </div>;
}
