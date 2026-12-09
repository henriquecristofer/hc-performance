import { supabase } from './supabase';

/** All exercises the user can see. The API returns at most 1000 rows per request, so read in pages. */
export async function fetchAllExercises<T = { id: string; name: string }>(columns = 'id,name'): Promise<T[]> {
    const db = supabase();
    const all: T[] = [];
    for (let from = 0; from < 20000; from += 1000) {
        const { data, error } = await db.from('exercises').select(columns).order('name').range(from, from + 999);
        if (error) throw error;
        all.push(...((data || []) as unknown as T[]));
        if (!data || data.length < 1000) break;
    }
    return all;
}
