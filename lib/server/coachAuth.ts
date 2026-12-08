import 'server-only';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export class HttpError extends Error {
    constructor(public status: number, message: string) { super(message); }
}

/**
 * Verifies that the request comes from a signed-in coach who is actively linked
 * to `clientId`. Returns a Supabase client acting as that coach, so every
 * query still goes through row level security.
 */
export async function requireCoachOf(request: Request, clientId: unknown): Promise<{ db: SupabaseClient; userId: string; clientId: string }> {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) throw new HttpError(500, 'Supabase is not configured on the server.');

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) throw new HttpError(401, 'Sign in again.');
    if (typeof clientId !== 'string' || !/^[0-9a-f-]{36}$/i.test(clientId)) throw new HttpError(400, 'Invalid client.');

    const db = createClient(url, anon, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error || !user) throw new HttpError(401, 'Sign in again.');

    const [{ data: profile }, { data: link }] = await Promise.all([
        db.from('profiles').select('role').eq('id', user.id).single(),
        db.from('trainer_clients').select('client_id').eq('trainer_id', user.id).eq('client_id', clientId).eq('status', 'active').maybeSingle()
    ]);
    if (profile?.role !== 'trainer' || !link) throw new HttpError(403, 'Only this client\'s coach can use this.');

    return { db, userId: user.id, clientId };
}

/** AI InBody features are for the administrator (HC Performance) only. */
export async function requireAdmin(db: SupabaseClient) {
    const { data, error } = await db.rpc('is_admin');
    if (error || data !== true) throw new HttpError(403, 'This AI feature is only available for HC Performance.');
}

export function errorResponse(e: unknown) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
}
