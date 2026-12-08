// Body assessment by skinfolds: Jackson & Pollock 7 sites + Siri, BMI, Mifflin-St Jeor BMR.

export type Sex = 'male' | 'female';

export const SKINFOLDS = [
    { key: 'sf_subscapular', label: 'Subscapular', example: 13.5 },
    { key: 'sf_triceps', label: 'Triceps', example: 13 },
    { key: 'sf_biceps', label: 'Biceps', example: 16 },
    { key: 'sf_midaxillary', label: 'Mid-axillary', example: 7 },
    { key: 'sf_chest', label: 'Chest', example: 10 },
    { key: 'sf_abdomen', label: 'Abdomen', example: 18 },
    { key: 'sf_suprailiac', label: 'Suprailiac', example: 11 },
    { key: 'sf_thigh', label: 'Thigh', example: 23 }
] as const;

export const CIRCUMFERENCES = [
    { key: 'c_shoulder', label: 'Shoulder', example: 102 },
    { key: 'c_chest', label: 'Chest', example: 94 },
    { key: 'c_arm', label: 'Arm', example: 23.5 },
    { key: 'c_waist', label: 'Waist', example: 66 },
    { key: 'c_abdomen', label: 'Abdomen', example: 78 },
    { key: 'c_hip', label: 'Hip', example: 93 },
    { key: 'c_thigh', label: 'Thigh', example: 48.5 },
    { key: 'c_calf', label: 'Calf', example: 30 }
] as const;

export type SkinfoldKey = typeof SKINFOLDS[number]['key'];
export type CircKey = typeof CIRCUMFERENCES[number]['key'];

export type SkinfoldAssessment = {
    id: string;
    measured_on: string;
    sex: Sex;
    age_years: number | null;
    weight_kg: number | null;
    height_cm: number | null;
    notes: string | null;
} & Record<SkinfoldKey | CircKey, number | null>;

export const SKINFOLD_COLUMNS = ['id', 'measured_on', 'sex', 'age_years', 'weight_kg', 'height_cm', 'notes',
    ...SKINFOLDS.map(f => f.key), ...CIRCUMFERENCES.map(f => f.key)].join(',');

/** The 7 Jackson & Pollock sites (biceps is measured but not part of the formula). */
const POLLOCK7: SkinfoldKey[] = ['sf_chest', 'sf_midaxillary', 'sf_triceps', 'sf_subscapular', 'sf_abdomen', 'sf_suprailiac', 'sf_thigh'];

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const r = (n: number, d = 2) => Number(n.toFixed(d));

export type SkinfoldResults = {
    bmi: number | null;
    sum7: number | null;
    sumAll: number | null;
    density: number | null;
    bodyFatPct: number | null;
    fatMassKg: number | null;
    leanMassKg: number | null;
    bmrKcal: number | null;
    waistHip: number | null;
};

export function computeSkinfolds(a: Partial<SkinfoldAssessment> & { sex: Sex }): SkinfoldResults {
    const weight = num(a.weight_kg), height = num(a.height_cm), age = num(a.age_years);
    const seven = POLLOCK7.map(k => num(a[k]));
    const sum7 = seven.every(v => v !== null) ? (seven as number[]).reduce((s, v) => s + v, 0) : null;
    const all = SKINFOLDS.map(f => num(a[f.key])).filter((v): v is number => v !== null);
    const sumAll = all.length ? all.reduce((s, v) => s + v, 0) : null;

    let density: number | null = null;
    if (sum7 !== null && age !== null) {
        density = a.sex === 'female'
            ? 1.097 - 0.00046971 * sum7 + 0.00000056 * sum7 ** 2 - 0.00012828 * age
            : 1.112 - 0.00043499 * sum7 + 0.00000055 * sum7 ** 2 - 0.00028826 * age;
    }
    const bodyFatPct = density ? 495 / density - 450 : null; // Siri
    const fatMassKg = bodyFatPct !== null && weight !== null ? weight * bodyFatPct / 100 : null;
    const leanMassKg = fatMassKg !== null && weight !== null ? weight - fatMassKg : null;
    const bmi = weight !== null && height ? weight / (height / 100) ** 2 : null;
    const bmrKcal = weight !== null && height !== null && age !== null
        ? 10 * weight + 6.25 * height - 5 * age + (a.sex === 'female' ? -161 : 5) // Mifflin-St Jeor
        : null;
    const waist = num(a.c_waist), hip = num(a.c_hip);
    return {
        bmi: bmi !== null ? r(bmi) : null,
        sum7: sum7 !== null ? r(sum7, 1) : null,
        sumAll: sumAll !== null ? r(sumAll, 1) : null,
        density: density !== null ? r(density, 5) : null,
        bodyFatPct: bodyFatPct !== null ? r(bodyFatPct) : null,
        fatMassKg: fatMassKg !== null ? r(fatMassKg) : null,
        leanMassKg: leanMassKg !== null ? r(leanMassKg) : null,
        bmrKcal: bmrKcal !== null ? Math.round(bmrKcal) : null,
        waistHip: waist && hip ? r(waist / hip) : null
    };
}

/** The example from the HC model sheet (woman, 29 years, 62 kg, 160 cm). */
export const EXAMPLE = { sex: 'female' as Sex, age_years: 29, weight_kg: 62, height_cm: 160 };
