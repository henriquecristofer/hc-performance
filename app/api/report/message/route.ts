import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { requireCoachOf, errorResponse, HttpError } from '@/lib/server/coachAuth';
import { claudeClient, claudeError, CLAUDE_MODEL, FALLBACK_BETA, outputLanguage } from '@/lib/server/claude';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MessageSchema = z.object({ message: z.string().describe('The message to the client, 2 to 4 short sentences') });

const SYSTEM = `You are a premium private personal trainer writing a short note to your client at the end of their monthly progress report.

Rules:
- 2 to 4 short sentences, warm, confident and specific. Address the client by first name if given.
- Mention one or two real highlights from the numbers (records, strength gains, attendance, body composition). Never invent numbers or facts that are not in the data.
- If the month was weak (few workouts, losses), be encouraging and give one clear focus for next month, without blame.
- No medical claims, no emojis, no hashtags, no sign-off with a name.
- Write in {LANGUAGE}.`;

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null) as { clientId?: unknown; lang?: unknown; name?: unknown; summary?: unknown } | null;
        await requireCoachOf(request, body?.clientId);
        const summary = JSON.stringify(body?.summary ?? {});
        if (summary.length > 8000) throw new HttpError(413, 'Something went wrong. Try again.');
        const name = typeof body?.name === 'string' ? body.name.slice(0, 40) : '';

        const client = claudeClient();
        let response;
        try {
            response = await client.beta.messages.parse({
                model: CLAUDE_MODEL,
                max_tokens: 2000,
                betas: [FALLBACK_BETA],
                fallbacks: 'default',
                output_config: { effort: 'low', format: betaZodOutputFormat(MessageSchema) },
                system: SYSTEM.replace('{LANGUAGE}', outputLanguage(body?.lang)),
                messages: [{ role: 'user', content: `Client first name: ${name || '(not given)'}\nMonthly data (JSON):\n${summary}` }]
            });
        } catch (e) {
            claudeError(e);
        }
        if (response.stop_reason === 'refusal' || !response.parsed_output?.message) throw new HttpError(422, 'The AI did not answer. Try again.');
        return Response.json({ message: response.parsed_output.message.trim().slice(0, 800) });
    } catch (e) {
        return errorResponse(e);
    }
}
