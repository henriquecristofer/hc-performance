'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { fetchAllExercises } from '@/lib/exercises';

type Entry = { file: string; name: string; name_pt?: string; muscle_group?: string; equipment?: string };
type Result = { added: number; created: number; skipped: number; failed: string[] };

const CONCURRENCY = 4;

/**
 * Coach: send many demo videos at once. Choose the folder prepared on the computer
 * (videos + manifest.json). Each video goes to the exercise with the same name; missing exercises are created.
 * Exercises that already have a video are skipped, so it can be run again safely.
 */
export default function BulkVideoImport({ onDone }: { onDone: () => void }) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState({ done: 0, total: 0 });
    const [result, setResult] = useState<Result | null>(null);
    const [error, setError] = useState('');

    async function run(files: FileList | null) {
        if (!files?.length) return;
        setError(''); setResult(null);
        const list = Array.from(files);
        const manifestFile = list.find(f => f.name === 'manifest.json');
        if (!manifestFile) { setError(t('manifest.json not found. Choose the folder prepared for the import.')); return; }
        let entries: Entry[];
        try { entries = JSON.parse(await manifestFile.text()) as Entry[]; } catch { setError(t('manifest.json could not be read.')); return; }
        const byFile = new Map(list.map(f => [f.name, f]));

        setBusy(true);
        const db = supabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) { setBusy(false); setError(t('Sign in again.')); return; }

        // Exercises the coach can see, and which already have media.
        const exercises = await fetchAllExercises<{ id: string; name: string; trainer_id: string | null; name_pt: string | null }>('id,name,trainer_id,name_pt');
        const byName = new Map<string, { id: string; trainer_id: string | null; name_pt: string | null }>();
        for (const e of exercises) {
            const key = e.name.trim().toLowerCase();
            const prev = byName.get(key);
            // Prefer the coach's own exercise, then the built-in one.
            if (!prev || e.trainer_id === user.id) byName.set(key, e);
        }
        const withMedia = new Set<string>();
        for (let from = 0; ; from += 1000) {
            const { data } = await db.from('exercise_media').select('exercise_id').range(from, from + 999);
            (data || []).forEach(r => withMedia.add(r.exercise_id as string));
            if (!data || data.length < 1000) break;
        }

        const res: Result = { added: 0, created: 0, skipped: 0, failed: [] };
        setProgress({ done: 0, total: entries.length });
        let next = 0, done = 0;

        async function one(entry: Entry) {
            const file = byFile.get(entry.file);
            if (!file) { res.failed.push(`${entry.name}: ${t('file missing')}`); return; }
            let ex = byName.get(entry.name.trim().toLowerCase());
            if (ex && withMedia.has(ex.id)) { res.skipped++; return; }
            if (!ex) {
                const { data, error: e } = await db.from('exercises').insert({
                    trainer_id: user!.id, name: entry.name.trim(), name_pt: entry.name_pt || null,
                    muscle_group: entry.muscle_group || null, equipment: entry.equipment || null
                }).select('id,trainer_id,name_pt').single();
                if (e || !data) { res.failed.push(`${entry.name}: ${e?.message || 'insert'}`); return; }
                ex = data as { id: string; trainer_id: string | null; name_pt: string | null };
                byName.set(entry.name.trim().toLowerCase(), ex);
                res.created++;
            } else if (!ex.name_pt && entry.name_pt && ex.trainer_id === user!.id) {
                await db.from('exercises').update({ name_pt: entry.name_pt }).eq('id', ex.id);
            }
            const isVideo = /\.mp4$/i.test(entry.file);
            const path = `${user!.id}/${ex.id}/${entry.file}`;
            const up = await db.storage.from('exercise-media').upload(path, file, { contentType: isVideo ? 'video/mp4' : file.type || 'image/png', upsert: false });
            // Already uploaded in an earlier run that stopped: reuse the file.
            if (up.error && !/exists|duplicate/i.test(up.error.message)) { res.failed.push(`${entry.name}: ${up.error.message}`); return; }
            const { error: me } = await db.from('exercise_media').insert({ exercise_id: ex.id, kind: isVideo ? 'video' : 'image', storage_path: path, external_url: null, sort_order: 0 });
            if (me) { res.failed.push(`${entry.name}: ${me.message}`); return; }
            withMedia.add(ex.id);
            res.added++;
        }

        async function worker() {
            while (next < entries.length) {
                const entry = entries[next++];
                try { await one(entry); } catch (e) { res.failed.push(`${entry.name}: ${(e as Error).message}`); }
                done++;
                setProgress({ done, total: entries.length });
            }
        }
        await Promise.all(Array.from({ length: CONCURRENCY }, worker));
        setBusy(false);
        setResult(res);
        onDone();
    }

    if (!open) return <button className="btn2" onClick={() => setOpen(true)}>🎞️ {t('Send many videos')}</button>;

    return <div className="space-y-3 rounded-xl border border-teal-500/40 bg-teal-500/5 p-3">
        <p className="font-semibold">🎞️ {t('Send many videos')}</p>
        <p className="text-sm text-slate-300">{t('Choose the folder with the videos and the manifest.json file. Each video goes to the exercise with the same name; exercises that do not exist yet are created. Exercises that already have a video are skipped, so you can run it again if it stops.')}</p>
        <label className={`btn inline-flex cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            📁 {t('Choose folder')}
            <input type="file" multiple className="sr-only" disabled={busy}
                ref={el => { if (el) { el.setAttribute('webkitdirectory', ''); el.setAttribute('directory', ''); } }}
                onChange={e => void run(e.target.files)} />
        </label>
        {busy && <div className="space-y-1">
            <div className="h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full bg-teal-400" style={{ width: `${progress.total ? progress.done / progress.total * 100 : 0}%` }} /></div>
            <p className="text-sm text-slate-300">{t('Sending {done} of {total}... keep this page open.', { done: progress.done, total: progress.total })}</p>
        </div>}
        {result && <div className="space-y-1 text-sm">
            <p className="text-green-300">✓ {t('{count} videos added', { count: result.added })} · {t('{count} new exercises', { count: result.created })} · {t('{count} already had a video', { count: result.skipped })}</p>
            {result.failed.length > 0 && <details><summary className="cursor-pointer text-amber-300">{t('{count} failed (run again to retry)', { count: result.failed.length })}</summary>
                <ul className="mt-1 list-disc ps-5 text-xs text-slate-400">{result.failed.slice(0, 50).map((f, i) => <li key={i}>{f}</li>)}</ul></details>}
        </div>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
        {!busy && <button className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>}
    </div>;
}
