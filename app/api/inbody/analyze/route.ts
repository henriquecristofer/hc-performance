import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { requireCoachOf, requireAdmin, errorResponse, HttpError } from '@/lib/server/coachAuth';
import { claudeClient, claudeError, CLAUDE_MODEL, FALLBACK_BETA, outputLanguage } from '@/lib/server/claude';
import { INBODY_FIELDS, METRIC_KEYS, type InbodyInsight } from '@/lib/inbody';

export const runtime = 'nodejs';
export const maxDuration = 180;

const DAILY_LIMIT = 40; // analyses per coach per day, to keep AI costs predictable

const InsightSchema = z.object({
    summary: z.string().describe('3-5 sentences: where the client is now and the main trend'),
    positives: z.array(z.string()).describe('What improved or is in a good range'),
    concerns: z.array(z.string()).describe('What needs attention, with the numbers'),
    training: z.array(z.string()).describe('Concrete training actions for the coach'),
    nutrition_habits: z.array(z.string()).describe('General nutrition, hydration, sleep and habit guidance'),
    next_assessment: z.string().describe('When to retest and what to compare'),
    refer_to_professional: z.string().nullable().describe('If a value suggests seeing a doctor or dietitian, say which and why; otherwise null')
});

const SYSTEM = `You are an assistant for a personal trainer. You analyse a client's InBody (bioimpedance) results together with their recent training, and give the coach a practical summary of what to do with this client.

Write everything in {LANGUAGE}, addressed to the coach (not to the client). Be direct and specific: cite the numbers and the changes between tests. Each list item is one short, actionable sentence; 2-5 items per list.

Guidelines:
- Base every statement on the data provided. If something important is missing (sex, age, height, only one test), say how that limits the reading.
- Bioimpedance varies with hydration, meals, time of day and recent exercise: treat changes under about 1 kg of muscle or 1% of fat between tests as possible noise, and suggest standardising the test conditions.
- Training advice should fit what the client is already doing (frequency, program) and the data: e.g. muscle imbalance between sides, low lean mass in legs, fat loss pace, recovery (energy/fatigue).
- Nutrition and habits: general guidance only (protein distribution, hydration, sleep, consistency). Do not prescribe diets or calorie numbers; suggest a dietitian when needed.
- You are not a doctor. Do not diagnose. Use refer_to_professional when, for example, visceral fat level is 10 or higher, BMI is very high or very low, there is fast unexplained weight change, or the coach notes mention pain or health issues.`;

function n(v: unknown) { return v === null || v === undefined ? null : Number(v); }

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null) as { clientId?: unknown; lang?: unknown } | null;
        const { db, userId, clientId } = await requireCoachOf(request, body?.clientId);
        await requireAdmin(db);

        const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
        const { count } = await db.from('body_assessment_insights').select('id', { count: 'exact', head: true })
            .eq('created_by', userId).gte('created_at', dayStart.toISOString());
        if ((count ?? 0) >= DAILY_LIMIT) throw new HttpError(429, `Daily limit of ${DAILY_LIMIT} AI analyses reached. Try again tomorrow.`);

        const since = new Date(Date.now() - 56 * 86400000).toISOString();
        const columns = ['id', 'measured_on', 'sex', 'notes', ...METRIC_KEYS].join(',');
        const [profile, tests, sessions, programs, notes] = await Promise.all([
            db.from('profiles').select('full_name').eq('id', clientId).single(),
            db.from('body_assessments').select(columns).eq('client_id', clientId).order('measured_on', { ascending: false }).limit(8),
            db.from('workout_sessions').select('completed_at,energy_before,fatigue_after')
                .eq('client_id', clientId).not('completed_at', 'is', null).gte('completed_at', since),
            db.from('programs').select('name,workout_days(title)').eq('client_id', clientId).order('created_at', { ascending: false }).limit(3),
            db.from('coaching_notes').select('content,created_at').eq('client_id', clientId).order('created_at', { ascending: false }).limit(5)
        ]);
        if (tests.error) throw new HttpError(500, tests.error.message);
        const rows = (tests.data || []) as unknown as Record<string, unknown>[];
        if (!rows.length) throw new HttpError(400, 'Add an InBody assessment first.');

        const latestId = String(rows[0].id);
        const testsText = [...rows].reverse().map(r => {
            const vals = INBODY_FIELDS
                .filter(f => r[f.key] !== null && r[f.key] !== undefined)
                .map(f => `${f.label}: ${n(r[f.key])}${f.unit ? ' ' + f.unit : ''}`)
                .join('; ');
            return `- ${r.measured_on}${r.sex ? ` (sex: ${r.sex})` : ''}: ${vals}${r.notes ? `\n  Coach note: ${String(r.notes).slice(0, 500)}` : ''}`;
        }).join('\n');

        const s = sessions.data || [];
        const avg = (key: 'energy_before' | 'fatigue_after') => {
            const xs = s.map(x => n(x[key])).filter((x): x is number => x !== null && Number.isFinite(x));
            return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : 'not recorded';
        };
        const programText = (programs.data || []).map(p => {
            const days = (p.workout_days as { title: string }[] | null || []).map(d => d.title).join(', ');
            return `- ${p.name}${days ? ` (days: ${days})` : ''}`;
        }).join('\n') || '- none assigned';
        const notesText = (notes.data || []).map(x => `- ${String(x.created_at).slice(0, 10)}: ${String(x.content).slice(0, 400)}`).join('\n') || '- none';

        const userText = `Client: ${profile.data?.full_name || 'client'}

InBody tests (oldest to newest):
${testsText}

Training in the last 8 weeks: ${s.length} completed sessions (about ${(s.length / 8).toFixed(1)} per week). Average energy before training (1-5): ${avg('energy_before')}. Average fatigue after (1-5): ${avg('fatigue_after')}.

Current programs:
${programText}

Recent coach notes:
${notesText}`;

        const client = claudeClient();
        let response;
        try {
            response = await client.beta.messages.parse({
                model: CLAUDE_MODEL,
                max_tokens: 16000,
                betas: [FALLBACK_BETA],
                fallbacks: 'default',
                output_config: { effort: 'high', format: betaZodOutputFormat(InsightSchema) },
                system: SYSTEM.replace('{LANGUAGE}', outputLanguage(body?.lang)),
                messages: [{ role: 'user', content: userText }]
            });
        } catch (e) {
            claudeError(e);
        }
        if (response.stop_reason === 'refusal') throw new HttpError(422, 'The AI could not analyse this client.');
        const content = response.parsed_output as InbodyInsight | null;
        if (!content) throw new HttpError(502, 'The AI returned an incomplete analysis. Try again.');

        const { data: saved, error } = await db.from('body_assessment_insights')
            .insert({ client_id: clientId, assessment_id: latestId, created_by: userId, content, model: response.model })
            .select('id,created_at,assessment_id,content').single();
        if (error) throw new HttpError(500, error.message);
        return Response.json(saved);
    } catch (e) {
        return errorResponse(e);
    }
}
