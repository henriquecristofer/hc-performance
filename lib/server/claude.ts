import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { HttpError } from './coachAuth';

export const CLAUDE_MODEL = 'claude-opus-5-5';
// On a safety decline the API retries on a fallback model chosen by category.
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export function claudeClient() {
    if (!process.env.ANTHROPIC_API_KEY) {
        throw new HttpError(503, 'AI is not configured yet: add ANTHROPIC_API_KEY in Vercel.');
    }
    return new Anthropic();
}

/** Turns SDK errors into short messages for the coach. */
export function claudeError(e: unknown): never {
    if (e instanceof HttpError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(503, 'The AI key is invalid. Check ANTHROPIC_API_KEY in Vercel.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new HttpError(503, 'The AI account has no access. Check billing in the Anthropic Console.');
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Too many AI requests right now. Try again in a minute.');
    if (e instanceof Anthropic.BadRequestError) {
        const msg = e.message.toLowerCase();
        if (msg.includes('credit') || msg.includes('billing')) throw new HttpError(402, 'AI credits ran out. Add credits in the Anthropic Console.');
        throw new HttpError(400, 'The AI could not process this file. Try a clearer photo.');
    }
    if (e instanceof Anthropic.APIError) throw new HttpError(502, 'The AI service is unavailable. Try again shortly.');
    throw e;
}

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', pt: 'Brazilian Portuguese', ar: 'Modern Standard Arabic' };
/** Language the AI writes in, from the app language the coach chose (default English). */
export function outputLanguage(lang: unknown) {
    return LANGUAGE_NAMES[typeof lang === 'string' ? lang : ''] || 'English';
}
