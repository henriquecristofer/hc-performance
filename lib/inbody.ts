// InBody values stored in public.body_assessments.
// min/max mirror the database check constraints (migrations 007 and 008).

export type Better = 'up' | 'down' | null;
export type FieldGroup = 'main' | 'more' | 'segment';

export const INBODY_FIELDS = [
    { key: 'age_years', label: 'Age', unit: 'years', step: '1', better: null, group: 'main', min: 5, max: 110 },
    { key: 'height_cm', label: 'Height', unit: 'cm', step: '0.1', better: null, group: 'main', min: 80, max: 250 },
    { key: 'weight_kg', label: 'Weight', unit: 'kg', step: '0.1', better: null, group: 'main', min: 20, max: 400 },
    { key: 'body_fat_pct', label: 'Body fat', unit: '%', step: '0.1', better: 'down', group: 'main', min: 0, max: 80 },
    { key: 'body_fat_kg', label: 'Body fat mass', unit: 'kg', step: '0.1', better: 'down', group: 'main', min: 0, max: 300 },
    { key: 'skeletal_muscle_kg', label: 'Skeletal muscle mass', unit: 'kg', step: '0.1', better: 'up', group: 'main', min: 0, max: 200 },
    { key: 'fat_free_mass_kg', label: 'Fat-free mass', unit: 'kg', step: '0.1', better: 'up', group: 'main', min: 0, max: 300 },
    { key: 'bmr_kcal', label: 'Basal metabolic rate', unit: 'kcal', step: '1', better: null, group: 'main', min: 300, max: 6000 },
    { key: 'visceral_fat_level', label: 'Visceral fat level', unit: '', step: '1', better: 'down', group: 'main', min: 0, max: 30 },
    { key: 'inbody_score', label: 'InBody score', unit: 'pts', step: '1', better: 'up', group: 'main', min: 0, max: 120 },
    { key: 'bmi', label: 'BMI', unit: '', step: '0.1', better: null, group: 'more', min: 5, max: 100 },
    { key: 'total_body_water_l', label: 'Total body water', unit: 'L', step: '0.1', better: null, group: 'more', min: 0, max: 200 },
    { key: 'protein_kg', label: 'Protein', unit: 'kg', step: '0.1', better: 'up', group: 'more', min: 0, max: 100 },
    { key: 'minerals_kg', label: 'Minerals', unit: 'kg', step: '0.01', better: null, group: 'more', min: 0, max: 50 },
    { key: 'waist_hip_ratio', label: 'Waist-hip ratio', unit: '', step: '0.01', better: 'down', group: 'more', min: 0.3, max: 2 },
    { key: 'lean_right_arm_kg', label: 'Right arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment', min: 0, max: 30 },
    { key: 'lean_left_arm_kg', label: 'Left arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment', min: 0, max: 30 },
    { key: 'lean_trunk_kg', label: 'Trunk', unit: 'kg', step: '0.1', better: 'up', group: 'segment', min: 0, max: 100 },
    { key: 'lean_right_leg_kg', label: 'Right leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment', min: 0, max: 60 },
    { key: 'lean_left_leg_kg', label: 'Left leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment', min: 0, max: 60 }
] as const satisfies readonly {
    key: string; label: string; unit: string; step: string; better: Better; group: FieldGroup; min: number; max: number;
}[];

export type MetricKey = typeof INBODY_FIELDS[number]['key'];
export type InbodyField = {
    key: MetricKey; label: string; unit: string; step: string; better: Better; group: FieldGroup; min: number; max: number;
};
export const FIELD_LIST: readonly InbodyField[] = INBODY_FIELDS;
export const METRIC_KEYS = INBODY_FIELDS.map(f => f.key) as MetricKey[];
export type Sex = 'male' | 'female';

/** Values extracted from a sheet by the AI reader. */
export type InbodyReading = {
    values: Partial<Record<MetricKey, number>>;
    measured_on: string | null;
    sex: Sex | null;
    warnings: string[];
};

/** Coach-only AI analysis (stored in body_assessment_insights.content). */
export type InbodyInsight = {
    summary: string;
    positives: string[];
    concerns: string[];
    training: string[];
    nutrition_habits: string[];
    next_assessment: string;
    refer_to_professional: string | null;
};

/** Skeletal muscle as % of body weight (not printed on every sheet, so it is calculated). */
export function musclePct(muscleKg: number | null | undefined, weightKg: number | null | undefined): number | null {
    if (!muscleKg || !weightKg) return null;
    return Math.round((Number(muscleKg) / Number(weightKg)) * 1000) / 10;
}

/** Keep a value only if it is a finite number inside the field's range. */
export function cleanValue(key: MetricKey, value: unknown): number | null {
    const f = FIELD_LIST.find(x => x.key === key);
    const n = typeof value === 'number' ? value : Number(value);
    if (!f || !Number.isFinite(n) || n < f.min || n > f.max) return null;
    return f.step === '1' && key !== 'visceral_fat_level' ? Math.round(n) : n;
}
