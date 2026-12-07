import { createClient } from '@supabase/supabase-js';
import { pushConfigured, pushText, sendPush, PushTarget } from '@/lib/server/push';

// Sends a test notification to the signed-in user's own devices.
export async function POST(request: Request) {
    if (!pushConfigured()) return Response.json({ error: 'Reminders are not configured yet.' }, { status: 500 });
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) return Response.json({ error: 'Sign in again.' }, { status: 401 });

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return Response.json({ error: 'Sign in again.' }, { status: 401 });

    const { data } = await db.from('push_subscriptions').select('endpoint, p256dh, auth, lang').eq('user_id', user.id);
    const subs = (data || []) as PushTarget[];
    if (!subs.length) return Response.json({ error: 'Turn on reminders on this device first.' }, { status: 400 });

    const results = await Promise.all(subs.map(s => sendPush(s, { title: pushText('testTitle', s.lang), body: pushText('testBody', s.lang), url: '/' })));
    for (const [i, r] of results.entries()) if (r === 'gone') await db.rpc('delete_push_subscription', { p_endpoint: subs[i].endpoint });
    return Response.json({ sent: results.filter(r => r === 'ok').length });
}
