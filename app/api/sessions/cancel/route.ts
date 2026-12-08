import { createClient } from '@supabase/supabase-js';
import { pushConfigured, sendPush, type PushTarget } from '@/lib/server/push';
import { clientCancelMessage, clientPushTitle, coachCancelMessage, type CancelResult } from '@/lib/cancelMessage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cancel a session (coach or client), then notify the other person on their phone. */
export async function POST(request: Request) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) return Response.json({ error: 'Supabase is not configured on the server.' }, { status: 500 });

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) return Response.json({ error: 'Sign in again.' }, { status: 401 });

    const body = await request.json().catch(() => null) as { clientId?: unknown; date?: unknown; time?: unknown; note?: unknown } | null;
    const clientId = String(body?.clientId || '');
    const date = String(body?.date || '');
    const time = typeof body?.time === 'string' && /^\d{2}:\d{2}$/.test(body.time) ? body.time : null;
    const note = typeof body?.note === 'string' ? body.note.slice(0, 3000) : '';
    if (!UUID.test(clientId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: 'Invalid session.' }, { status: 400 });

    // Runs as the signed-in user: the database checks who may cancel.
    const db = createClient(url, anon, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await db.rpc('cancel_session', { p_client: clientId, p_date: date, p_time: time, p_note: note });
    if (error) return Response.json({ error: error.message }, { status: 400 });
    const result = data as CancelResult;

    // Notify the other person (best effort).
    let notified = 0;
    const secret = process.env.CRON_SECRET;
    if (secret && pushConfigured()) {
        try {
            const target = result.by_client ? result.coach_id : result.client_id;
            const server = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
            const { data: devices } = await server.rpc('push_targets', { p_secret: secret, p_user: target });
            const list = (devices || []) as PushTarget[];
            const results = await Promise.all(list.map(d => {
                const message = result.by_client
                    ? { ...coachCancelMessage(result, d.lang), url: '/' }
                    : { title: clientPushTitle(d.lang), body: clientCancelMessage(result, d.lang, false), url: '/' };
                return sendPush(d, message);
            }));
            notified = results.filter(r => r === 'ok').length;
        } catch (e) {
            console.error('cancel push', e);
        }
    }
    return Response.json({ result, notified });
}
