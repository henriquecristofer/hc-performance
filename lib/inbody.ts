// InBody values stored in public.body_assessments.
// min/max mirror the database check constraints (migrations 007 and 008).

export type Better = 'up' | 'down' | null;
/** main = headline cards; more = other values; segment = segmental lean. */
export type FieldGroup = 'main' | 'more' | 'segment';
/** Where the value is printed on the InBody sheet (the form follows the same order). */
export type SheetSection = 'top' | 'composition' | 'musclefat' | 'obesity' | 'segment' | 'ecw' | 'score' | 'control' | 'research';

export const SHEET_SECTIONS: { id: SheetSection; title: string }[] = [
    { id: 'top', title: 'Height · Age · Gender' },
    { id: 'composition', title: 'Body Composition Analysis' },
    { id: 'musclefat', title: 'Muscle-Fat Analysis' },
    { id: 'obesity', title: 'Obesity Analysis' },
    { id: 'segment', title: 'Segmental Lean Analysis' },
    { id: 'ecw', title: 'ECW Ratio Analysis' },
    { id: 'score', title: 'InBody Score · Visceral Fat' },
    { id: 'control', title: 'Weight Control' },
    { id: 'research', title: 'Research Parameters' },
];

// ex = the value on the example sheet (InBody 970), shown as a placeholder so people know what to copy.
export const INBODY_FIELDS = [
    { key: 'height_cm', label: 'Height', unit: 'cm', step: '0.1', better: null, group: 'main', section: 'top', min: 80, max: 250, ex: '200' },
    { key: 'age_years', label: 'Age', unit: 'years', step: '1', better: null, group: 'main', section: 'top', min: 5, max: 110, ex: '33' },
    { key: 'total_body_water_l', label: 'Total body water', unit: 'L', step: '0.1', better: null, group: 'more', section: 'composition', min: 0, max: 200, ex: '66.7' },
    { key: 'protein_kg', label: 'Protein', unit: 'kg', step: '0.1', better: 'up', group: 'more', section: 'composition', min: 0, max: 100, ex: '18.2' },
    { key: 'minerals_kg', label: 'Minerals', unit: 'kg', step: '0.01', better: null, group: 'more', section: 'composition', min: 0, max: 50, ex: '6.40' },
    { key: 'body_fat_kg', label: 'Body fat mass', unit: 'kg', step: '0.1', better: 'down', group: 'main', section: 'composition', min: 0, max: 300, ex: '8.7' },
    { key: 'soft_lean_mass_kg', label: 'Soft lean mass', unit: 'kg', step: '0.1', better: 'up', group: 'more', section: 'composition', min: 0, max: 300, ex: '86.0' },
    { key: 'fat_free_mass_kg', label: 'Fat-free mass', unit: 'kg', step: '0.1', better: 'up', group: 'main', section: 'composition', min: 0, max: 300, ex: '91.3' },
    { key: 'weight_kg', label: 'Weight', unit: 'kg', step: '0.1', better: null, group: 'main', section: 'composition', min: 20, max: 400, ex: '100.0' },
    { key: 'skeletal_muscle_kg', label: 'Skeletal muscle mass', unit: 'kg', step: '0.1', better: 'up', group: 'main', section: 'musclefat', min: 0, max: 200, ex: '52.9' },
    { key: 'bmi', label: 'BMI', unit: 'kg/m²', step: '0.1', better: null, group: 'more', section: 'obesity', min: 5, max: 100, ex: '25.0' },
    { key: 'body_fat_pct', label: 'Body fat', unit: '%', step: '0.1', better: 'down', group: 'main', section: 'obesity', min: 0, max: 80, ex: '8.7' },
    { key: 'lean_right_arm_kg', label: 'Right arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment', section: 'segment', min: 0, max: 30, ex: '5.80' },
    { key: 'lean_left_arm_kg', label: 'Left arm', unit: 'kg', step: '0.01', better: 'up', group: 'segment', section: 'segment', min: 0, max: 30, ex: '5.70' },
    { key: 'lean_trunk_kg', label: 'Trunk', unit: 'kg', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 100, ex: '40.4' },
    { key: 'lean_right_leg_kg', label: 'Right leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment', section: 'segment', min: 0, max: 60, ex: '14.12' },
    { key: 'lean_left_leg_kg', label: 'Left leg', unit: 'kg', step: '0.01', better: 'up', group: 'segment', section: 'segment', min: 0, max: 60, ex: '14.32' },
    { key: 'lean_right_arm_pct', label: 'Right arm', unit: '%', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 300, ex: '133.6' },
    { key: 'lean_left_arm_pct', label: 'Left arm', unit: '%', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 300, ex: '131.3' },
    { key: 'lean_trunk_pct', label: 'Trunk', unit: '%', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 300, ex: '116.8' },
    { key: 'lean_right_leg_pct', label: 'Right leg', unit: '%', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 300, ex: '117.0' },
    { key: 'lean_left_leg_pct', label: 'Left leg', unit: '%', step: '0.1', better: 'up', group: 'segment', section: 'segment', min: 0, max: 300, ex: '118.6' },
    { key: 'ecw_ratio', label: 'ECW ratio', unit: '', step: '0.001', better: null, group: 'more', section: 'ecw', min: 0.2, max: 0.6, ex: '0.368' },
    { key: 'inbody_score', label: 'InBody score', unit: 'pts', step: '1', better: 'up', group: 'main', section: 'score', min: 0, max: 120, ex: '96' },
    { key: 'visceral_fat_area_cm2', label: 'Visceral fat area', unit: 'cm²', step: '0.1', better: 'down', group: 'more', section: 'score', min: 0, max: 500, ex: '34.4' },
    { key: 'visceral_fat_level', label: 'Visceral fat level', unit: '', step: '1', better: 'down', group: 'more', section: 'score', min: 0, max: 30, ex: '' },
    { key: 'target_weight_kg', label: 'Target weight', unit: 'kg', step: '0.1', better: null, group: 'more', section: 'control', min: 20, max: 400, ex: '100.0' },
    { key: 'weight_control_kg', label: 'Weight control', unit: 'kg', step: '0.1', better: null, group: 'more', section: 'control', min: -150, max: 150, ex: '0.0' },
    { key: 'fat_control_kg', label: 'Fat control', unit: 'kg', step: '0.1', better: null, group: 'more', section: 'control', min: -150, max: 150, ex: '0.0' },
    { key: 'muscle_control_kg', label: 'Muscle control', unit: 'kg', step: '0.1', better: null, group: 'more', section: 'control', min: -50, max: 100, ex: '0.0' },
    { key: 'intracellular_water_l', label: 'Intracellular water', unit: 'L', step: '0.1', better: null, group: 'more', section: 'research', min: 0, max: 150, ex: '42.1' },
    { key: 'extracellular_water_l', label: 'Extracellular water', unit: 'L', step: '0.1', better: null, group: 'more', section: 'research', min: 0, max: 100, ex: '24.6' },
    { key: 'bmr_kcal', label: 'Basal metabolic rate', unit: 'kcal', step: '1', better: null, group: 'main', section: 'research', min: 300, max: 6000, ex: '2342' },
    { key: 'waist_hip_ratio', label: 'Waist-hip ratio', unit: '', step: '0.01', better: 'down', group: 'more', section: 'research', min: 0.3, max: 2, ex: '0.84' },
    { key: 'body_cell_mass_kg', label: 'Body cell mass', unit: 'kg', step: '0.1', better: 'up', group: 'more', section: 'research', min: 0, max: 200, ex: '60.3' },
    { key: 'smi', label: 'SMI (skeletal muscle index)', unit: 'kg/m²', step: '0.1', better: 'up', group: 'more', section: 'research', min: 0, max: 30, ex: '10.0' },
    { key: 'phase_angle', label: 'Phase angle (50 kHz)', unit: '°', step: '0.1', better: 'up', group: 'more', section: 'research', min: 0, max: 20, ex: '7.3' }
] as const satisfies readonly {
    key: string; label: string; unit: string; step: string; better: Better; group: FieldGroup; section: SheetSection; min: number; max: number; ex: string;
}[];

export type MetricKey = typeof INBODY_FIELDS[number]['key'];
export type InbodyField = {
    key: MetricKey; label: string; unit: string; step: string; better: Better; group: FieldGroup; section: SheetSection; min: number; max: number; ex: string;
};
/** Decimal places from the field step ('1' = 0, '0.01' = 2, '0.001' = 3). */
export const decimalsOf = (f: { step: string }) => (f.step.split('.')[1] || '').length;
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
