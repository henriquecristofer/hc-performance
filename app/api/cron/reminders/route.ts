import { createClient } from '@supabase/supabase-js';
import { pushConfigured, pushText, sendPush, PushTarget, PushMessage } from '@/lib/server/push';

export const dynamic = 'force-dynamic';

type Row = PushTarget & { kind: 'workout' | 'checkin' | 'coach'; data: Record<string, unknown> };

function messageFor(row: Row): PushMessage {
    if (row.kind === 'workout') {
        return { title: pushText('workoutTitle', row.lang), body: row.data.time
            ? pushText('workoutBodyTime', row.lang, { day: String(row.data.day || ''), time: String(row.data.time) })
            : pushText('workoutBody', row.lang, { day: String(row.data.day || '') }), url: '/' };
    }
    if (row.kind === 'checkin') {
        return { title: pushText('checkinTitle', row.lang), body: pushText('checkinBody', row.lang), url: '/' };
    }
    const parts: string[] = [];
    const sessions = Number(row.data.sessions || 0), packages = Number(row.data.packages || 0);
    if (sessions) parts.push(pushText('coachSessions', row.lang, { count: sessions }));
    if (packages) parts.push(pushText('coachPackages', row.lang, { count: packages }));
    const pending = Number(row.data.pending || 0);
    if (pending) parts.push(pushText('coachPending', row.lang, { count: pending }));
    if (row.data.birthdays) parts.push(pushText('coachBirthdays', row.lang, { names: String(row.data.birthdays) }));
    return { title: pushText('coachTitle', row.lang), body: parts.join(' · '), url: '/' };
}

// Runs once a day at 17:00 UTC = 20:00 Qatar (vercel.json): reminders for tomorrow. Vercel sends "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
        return Response.json({ error: 'Not allowed' }, { status: 401 });
    }
    if (!pushConfigured()) return Response.json({ error: 'VAPID_PRIVATE_KEY is missing' }, { status: 500 });

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await db.rpc('push_reminders_due', { p_secret: secret });
    if (error) {
        console.error('push_reminders_due', error.message);
        return Response.json({ error: 'Could not load reminders' }, { status: 500 });
    }

    const rows = (data || []) as Row[];
    const results = await Promise.all(rows.map(r => sendPush(r, messageFor(r))));
    const gone = rows.filter((_, i) => results[i] === 'gone').map(r => r.endpoint);
    if (gone.length) await db.rpc('push_remove_endpoints', { p_secret: secret, p_endpoints: gone });

    return Response.json({
        sent: results.filter(r => r === 'ok').length,
        removed: gone.length,
        failed: results.filter(r => r === 'error').length
    });
}
