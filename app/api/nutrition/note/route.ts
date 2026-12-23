import { createClient } from '@supabase/supabase-js';
import { pushConfigured, sendPush, type PushTarget } from '@/lib/server/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TITLE: Record<string, string> = { en: '💬 Nutrition note from {name}', pt: '💬 Recado de nutrição de {name}', ar: '💬 ملاحظة تغذية من {name}' };

/** Client sent a nutrition note: tell their coach(es) on the phone. The note itself is saved by the app. */
export async function POST(request: Request) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const secret = process.env.CRON_SECRET;
    if (!url || !anon) return Response.json({ error: 'Supabase is not configured on the server.' }, { status: 500 });
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) return Response.json({ error: 'Sign in again.' }, { status: 401 });
    const body = await request.json().catch(() => null) as { day?: unknown } | null;
    const day = String(body?.day || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return Response.json({ error: 'Invalid day.' }, { status: 400 });
    if (!secret || !pushConfigured()) return Response.json({ notified: 0 });

    // Runs as the signed-in client: reads only their own note, profile and coach links.
    const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return Response.json({ error: 'Sign in again.' }, { status: 401 });
    const [note, me, links] = await Promise.all([
        db.from('nutrition_days').select('note').eq('client_id', user.id).eq('day', day).maybeSingle(),
        db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
        db.from('trainer_clients').select('trainer_id').eq('client_id', user.id).eq('status', 'active')
    ]);
    const text = (note.data?.note || '').trim();
    if (!text) return Response.json({ notified: 0 });
    const name = (me.data?.full_name || '').trim().split(/\s+/)[0] || 'Client';
    const preview = text.length > 140 ? `${text.slice(0, 137)}...` : text;

    let notified = 0;
    try {
        const server = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
        for (const { trainer_id } of (links.data || []) as { trainer_id: string }[]) {
            const { data: devices } = await server.rpc('push_targets', { p_secret: secret, p_user: trainer_id });
            const results = await Promise.all(((devices || []) as PushTarget[]).map(d =>
                sendPush(d, { title: (TITLE[d.lang] || TITLE.en).replace('{name}', name), body: preview, url: '/' })));
            notified += results.filter(r => r === 'ok').length;
        }
    } catch (e) {
        console.error('nutrition note push', e);
    }
    return Response.json({ notified });
}
