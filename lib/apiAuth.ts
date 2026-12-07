import { supabase } from './supabase';

/** Headers for calls to our own /api routes, carrying the signed-in session. */
export async function authHeaders() {
    const { data } = await supabase().auth.getSession();
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` };
}
