import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { requireCoach, requireCoachOf, errorResponse, HttpError } from '@/lib/server/coachAuth';
import { claudeClient, claudeError, CLAUDE_MODEL, FALLBACK_BETA, outputLanguage } from '@/lib/server/claude';
import type { BetaContentBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { ImportedPlan } from '@/lib/planImport';

export const runtime = 'nodejs';
export const maxDuration = 120;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
const MAX_BASE64 = 4_000_000;
const MAX_TEXT = 20_000;

const GOALS = ['Hypertrophy', 'Strength', 'Fat Loss', 'HIIT', 'HYROX', 'Running', 'Endurance', 'Mobility', 'General Fitness', 'Travel'] as const;
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

const PlanSchema = z.object({
    program_name: z.string().describe('Program name from the plan, or a short descriptive name'),
    goal: z.enum(GOALS).describe('Main goal of the plan'),
    level: z.enum(LEVELS).describe('Training level the plan suits'),
    days: z.array(z.object({
        title: z.string().describe('e.g. "Day 1 – Push"'),
        exercises: z.array(z.object({
            name: z.string().describe('Exercise name in English, title case'),
            library_id: z.string().nullable().describe('id of the matching exercise from the library list, or null if none matches'),
            sets: z.number().int(),
            reps: z.string().describe('e.g. "8-12", "10 each leg", "30 s"'),
            rest_seconds: z.number().int(),
            notes: z.string().nullable().describe('Short coaching note or alternative; null if none'),
            superset_group: z.string().nullable().describe('Superset letter A-H shared by the exercises done together; null if not in a superset'),
            muscle_group: z.string().nullable(),
            equipment: z.string().nullable()
        }))
    })),
    warnings: z.array(z.string()).describe('Short notes about anything unclear, assumed or changed')
});

const SYSTEM = `You turn a personal trainer's workout plan (typed text, a photo or a PDF) into a structured training program.

Rules:
- Keep the coach's days and exercise order exactly. Do not add, remove or replace exercises.
- Copy sets and reps as written. Reps stay as text ("6-12", "10 each leg", "30 s"). If sets are missing, use 3 and add a warning.
- Rest: use the rest written in the plan. If none is written, use: 150 s for heavy squats/deadlifts, 120 s for other compound lifts (presses, rows, pulldowns, Romanian deadlift), 90 s for machine and single-leg work, 60 s for isolation exercises (raises, curls, triceps, calves, adductors). Add one warning saying rest was set by default.
- Supersets / bi-sets / tri-sets (e.g. A1/A2, "superset with"): list the exercises one after the other and give them the same superset_group letter (A for the first superset of the day, then B, C...). Give the last exercise of the group the normal rest and the others 0 s rest. No superset notes are needed. Exercises not in a superset get superset_group null.
- "A or B" alternatives: use A and put "Option: B" in notes.
- "each leg/arm/side" goes in reps or notes.
- Exercise names: English, title case, clear and standard (e.g. "Single cable row" -> "Single-Arm Cable Row").
- Library matching: you get the coach's exercise library as "id | name". When an exercise is the same movement as a library entry (same exercise and equipment, wording may differ), set library_id to that id and keep the library name. Otherwise library_id is null. Never invent ids.
- Write warnings and notes in {LANGUAGE}. Keep exercise names in English.`;

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null) as { clientId?: unknown; mediaType?: unknown; data?: unknown; text?: unknown; lang?: unknown } | null;
        // With a client: a program for that client. Without: a template for the coach's library.
        const { db, userId } = body?.clientId ? await requireCoachOf(request, body.clientId) : await requireCoach(request);

        const text = typeof body?.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : '';
        const data = typeof body?.data === 'string' ? body.data : '';
        const mediaType = String(body?.mediaType || '');
        if (!text && !data) throw new HttpError(400, 'Paste the plan or attach a photo/PDF.');
        if (data.length > MAX_BASE64) throw new HttpError(413, 'The file is too large. Use a photo or a PDF under 3 MB.');
        const isPdf = mediaType === 'application/pdf';
        if (data && !isPdf && !(IMAGE_TYPES as readonly string[]).includes(mediaType)) throw new HttpError(415, 'Use a JPG, PNG or PDF file.');

        const { data: library, error } = await db.from('exercises').select('id,name')
            .or(`trainer_id.is.null,trainer_id.eq.${userId}`).order('name').limit(1500);
        if (error) throw new HttpError(500, error.message);
        const libraryIds = new Map((library || []).map(e => [e.id as string, e.name as string]));
        const libraryText = (library || []).map(e => `${e.id} | ${e.name}`).join('\n') || '(empty)';

        const content: BetaContentBlockParam[] = [];
        if (data) {
            content.push(isPdf
                ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
                : { type: 'image', source: { type: 'base64', media_type: mediaType as typeof IMAGE_TYPES[number], data } });
        }
        content.push({ type: 'text', text: `Exercise library:\n${libraryText}\n\n${text ? `Workout plan:\n${text}` : 'The workout plan is in the attached file.'}` });

        const client = claudeClient();
        let response;
        try {
            response = await client.beta.messages.parse({
                model: CLAUDE_MODEL,
                max_tokens: 16000,
                betas: [FALLBACK_BETA],
                fallbacks: 'default',
                output_config: { effort: 'medium', format: betaZodOutputFormat(PlanSchema) },
                system: SYSTEM.replace('{LANGUAGE}', outputLanguage(body?.lang)),
                messages: [{ role: 'user', content }]
            });
        } catch (e) {
            claudeError(e);
        }

        if (response.stop_reason === 'refusal') throw new HttpError(422, 'The AI could not read this plan.');
        const parsed = response.parsed_output;
        if (!parsed || !parsed.days.length) throw new HttpError(422, 'No workout days were found. Check the text or try a clearer photo.');

        const plan: ImportedPlan = {
            program_name: parsed.program_name.trim().slice(0, 120) || 'Training program',
            goal: parsed.goal,
            level: parsed.level,
            warnings: parsed.warnings.slice(0, 10),
            days: parsed.days.slice(0, 14).map(d => ({
                title: d.title.trim().slice(0, 120) || 'Workout',
                exercises: d.exercises.slice(0, 30).map(x => {
                    const id = x.library_id && libraryIds.has(x.library_id) ? x.library_id : null;
                    return {
                        name: id ? libraryIds.get(id)! : x.name.trim().slice(0, 120),
                        library_id: id,
                        sets: Math.min(20, Math.max(1, Math.round(x.sets) || 3)),
                        reps: x.reps.trim().slice(0, 40) || '8-12',
                        rest_seconds: Math.min(600, Math.max(0, Math.round(x.rest_seconds) || 0)),
                        notes: x.notes?.trim().slice(0, 300) || null,
                        muscle_group: x.muscle_group?.trim().slice(0, 60) || null,
                        equipment: x.equipment?.trim().slice(0, 60) || null,
                        superset_group: x.superset_group && /^[A-H]$/i.test(x.superset_group.trim()) ? x.superset_group.trim().toUpperCase() : null
                    };
                }).filter(x => x.name)
            })).filter(d => d.exercises.length)
        };
        return Response.json(plan);
    } catch (e) {
        return errorResponse(e);
    }
}
