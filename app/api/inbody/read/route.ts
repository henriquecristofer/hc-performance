import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { requireCoachOf, requireAdmin, errorResponse, HttpError } from '@/lib/server/coachAuth';
import { claudeClient, claudeError, CLAUDE_MODEL, FALLBACK_BETA, outputLanguage } from '@/lib/server/claude';
import { INBODY_FIELDS, METRIC_KEYS, cleanValue, type InbodyReading, type MetricKey } from '@/lib/inbody';

export const runtime = 'nodejs';
export const maxDuration = 120;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
const MAX_BASE64 = 4_000_000; // keeps the request under Vercel's 4.5 MB body limit

const ReadingSchema = z.object({
    // A list of the values found (not an object with one nullable field per value): a smaller schema the API accepts easily.
    values: z.array(z.object({ key: z.enum(METRIC_KEYS as [MetricKey, ...MetricKey[]]), value: z.number() }))
        .describe('Only the values printed on the sheet that you can read with confidence'),
    measured_on: z.string().nullable().describe('Test date as YYYY-MM-DD, or null if not printed'),
    sex: z.enum(['male', 'female']).nullable(),
    warnings: z.array(z.string()).describe('Short notes about values that were unclear, converted or missing')
});

const fieldGuide = INBODY_FIELDS.map(f => `- ${f.key}: ${f.label}${f.unit ? ` (${f.unit})` : ''}`).join('\n');

const SYSTEM = `You read body composition result sheets (InBody 120/230/270/370/570/770/970 and similar bioimpedance printouts) and transcribe the numbers exactly.

Rules:
- Copy the measured value printed for this test, not the normal range, not the target and not the history column of previous tests.
- Leave out any value that is not printed or that you cannot read with confidence. Never estimate or calculate a value that is not on the sheet.
- Most values are printed; a sharp phone photo is enough. Do not refuse because the photo is not perfect: return what you can read and add a warning for the rest.
- Use kg, cm and litres. If the sheet uses lb or inches, convert and add a warning saying so.
- "Skeletal Muscle Mass" (SMM) is skeletal_muscle_kg. "Body Fat Mass" is body_fat_kg. "PBF / Percent Body Fat" is body_fat_pct. "FFM / Fat Free Mass" is fat_free_mass_kg. "TBW / Total Body Water" is total_body_water_l.
- "Soft Lean Mass" is soft_lean_mass_kg.
- Segmental lean values come from the "Segmental Lean Analysis" section: the kg line goes to lean_*_kg and the % line to lean_*_pct.
- visceral_fat_level is the "Visceral Fat Level" number; visceral_fat_area_cm2 is the "Visceral Fat Area" (VFA, cm²). Fill only the one printed.
- ecw_ratio is the "ECW Ratio" (e.g. 0.368).
- "Weight Control": target_weight_kg, weight_control_kg, fat_control_kg, muscle_control_kg. Control values may be negative (keep the sign).
- "Research Parameters": intracellular_water_l, extracellular_water_l, bmr_kcal, waist_hip_ratio, body_cell_mass_kg, smi. phase_angle is the whole body phase angle at 50 kHz.
- measured_on is the test date/time printed on the sheet, as YYYY-MM-DD.
- Write warnings in {LANGUAGE}, one short sentence each.

Fields:
${fieldGuide}`;

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null) as { clientId?: unknown; mediaType?: unknown; data?: unknown; lang?: unknown } | null;
        const { db } = await requireCoachOf(request, body?.clientId);
        await requireAdmin(db);

        const mediaType = String(body?.mediaType || '');
        const data = typeof body?.data === 'string' ? body.data : '';
        if (!data || data.length > MAX_BASE64) throw new HttpError(413, 'The file is too large. Use a photo or a PDF under 3 MB.');
        const isPdf = mediaType === 'application/pdf';
        if (!isPdf && !(IMAGE_TYPES as readonly string[]).includes(mediaType)) throw new HttpError(415, 'Use a JPG, PNG or PDF file.');

        const client = claudeClient();
        let response;
        try {
            response = await client.beta.messages.parse({
                model: CLAUDE_MODEL,
                max_tokens: 16000,
                betas: [FALLBACK_BETA],
                fallbacks: 'default',
                output_config: { effort: 'medium', format: betaZodOutputFormat(ReadingSchema) },
                system: SYSTEM.replace('{LANGUAGE}', outputLanguage(body?.lang)),
                messages: [{
                    role: 'user',
                    content: [
                        isPdf
                            ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
                            : { type: 'image', source: { type: 'base64', media_type: mediaType as typeof IMAGE_TYPES[number], data } },
                        { type: 'text', text: 'Transcribe this body composition sheet.' }
                    ]
                }]
            });
        } catch (e) {
            console.error('inbody/read AI error', e);
            claudeError(e);
        }

        if (response.stop_reason === 'refusal') throw new HttpError(422, 'The AI could not read this file.');
        const parsed = response.parsed_output;
        if (!parsed) console.error('inbody/read no parsed output', response.stop_reason);
        if (!parsed) throw new HttpError(422, 'The AI could not read this sheet. Try a clearer, straight photo.');

        const values: InbodyReading['values'] = {};
        const warnings = [...parsed.warnings];
        for (const { key, value: raw } of parsed.values) {
            if (!METRIC_KEYS.includes(key) || values[key] !== undefined) continue;
            const clean = cleanValue(key, raw);
            if (clean === null) warnings.push(`${key}: ${raw} ✗`);
            else values[key] = clean;
        }
        if (!Object.keys(values).length) throw new HttpError(422, 'No InBody values were found. Is this the right sheet?');

        const date = parsed.measured_on && /^\d{4}-\d{2}-\d{2}$/.test(parsed.measured_on) && !Number.isNaN(Date.parse(parsed.measured_on))
            ? parsed.measured_on : null;
        const reading: InbodyReading = { values, measured_on: date, sex: parsed.sex, warnings: warnings.slice(0, 10) };
        return Response.json(reading);
    } catch (e) {
        return errorResponse(e);
    }
}
