// Which muscles an exercise works, worked out from its (English) name and muscle group.
// Used by MuscleMap to highlight the main (primary) and helper (secondary) muscles.

export type Muscle =
    | 'traps' | 'delts' | 'reardelts' | 'chest' | 'biceps' | 'triceps' | 'forearms'
    | 'abs' | 'obliques' | 'lats' | 'lowerback' | 'glutes' | 'quads' | 'adductors'
    | 'hamstrings' | 'calves' | 'shins';

export type MuscleWork = { primary: Muscle[]; secondary: Muscle[] };

export const MUSCLE_LABELS: Record<Muscle, string> = {
    traps: 'Traps', delts: 'Front shoulders', reardelts: 'Rear shoulders', chest: 'Chest', biceps: 'Biceps',
    triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', lats: 'Lats',
    lowerback: 'Lower back', glutes: 'Glutes', quads: 'Quads', adductors: 'Adductors',
    hamstrings: 'Hamstrings', calves: 'Calves', shins: 'Shins'
};

// First matching rule wins, so the more specific names come first.
const RULES: [RegExp, Muscle[], Muscle[]][] = [
    [/treadmill|incline walk|jog|\brun\b|bike|elliptical|stair/, ['quads', 'glutes', 'calves'], ['hamstrings']],
    [/copenhagen/, ['adductors'], ['obliques']],
    [/tricep|skull|pushdown|push-down|close-grip bench|diamond push/, ['triceps'], ['chest', 'delts']],
    [/twist|woodchop|side plank|oblique|bicycle|windshield|pallof/, ['obliques'], ['abs']],
    [/crunch|sit-?up|plank|leg raise|knee raise|dead bug|hollow|ab wheel|rollout|dragon flag|v-up|toes to bar|mountain climber/, ['abs'], ['obliques']],
    [/leg curl|hamstring curl|nordic/, ['hamstrings'], ['calves']],
    [/leg extension/, ['quads'], []],
    [/calf|calves/, ['calves'], []],
    [/adduct/, ['adductors'], []],
    [/abduct|clamshell|lateral band walk|monster walk/, ['glutes'], []],
    [/hip thrust|glute bridge|bridge|kickback|glute|hip extension|frog pump/, ['glutes'], ['hamstrings']],
    [/romanian|stiff|rdl|good morning|single-leg deadlift/, ['hamstrings', 'glutes'], ['lowerback', 'forearms']],
    [/deadlift|rack pull/, ['glutes', 'hamstrings', 'lowerback'], ['traps', 'lats', 'quads', 'forearms']],
    [/back extension|hyperextension|superman/, ['lowerback'], ['glutes', 'hamstrings']],
    [/sumo squat|plié/, ['quads', 'glutes', 'adductors'], ['hamstrings']],
    [/squat|leg press|hack|lunge|split squat|step-up|step up|wall sit|pistol|thruster|wall ball/, ['quads', 'glutes'], ['adductors', 'hamstrings']],
    [/pull-?up|chin-?up|pulldown|pull-down|pullover|straight-arm/, ['lats'], ['biceps', 'reardelts']],
    [/upright row/, ['delts', 'traps'], ['biceps']],
    [/\brows?\b/, ['lats', 'traps'], ['reardelts', 'biceps', 'forearms']],
    [/face pull|rear delt|reverse pec|reverse fly/, ['reardelts'], ['traps']],
    [/shrug/, ['traps'], ['forearms']],
    [/lateral raise|side raise/, ['delts'], ['traps']],
    [/front raise/, ['delts'], ['chest']],
    [/shoulder press|overhead press|military|arnold|push press|landmine press|pike push/, ['delts'], ['triceps', 'traps']],
    [/hammer curl|reverse curl|reverse ez-bar curl|wrist/, ['forearms', 'biceps'], []],
    [/curl/, ['biceps'], ['forearms']],
    [/\bdips?\b/, ['triceps', 'chest'], ['delts']],
    [/bench press|chest press|incline|decline|dumbbell press|floor press|push-?up|press-up|fly|flye|crossover|pec deck|chest/, ['chest'], ['delts', 'triceps']],
    [/farmer|carry/, ['forearms', 'traps'], ['abs', 'glutes']],
    [/kettlebell swing|swing|clean|snatch/, ['glutes', 'hamstrings'], ['lowerback', 'delts', 'traps']],
    [/burpee|jumping jack|jump|skater|high knees|sprint|run|bike|row(ing)? machine|rower|ski|rope|sled/, ['quads', 'glutes', 'calves'], ['delts', 'abs']]
];

const BY_GROUP: Record<string, MuscleWork> = {
    chest: { primary: ['chest'], secondary: ['delts', 'triceps'] },
    back: { primary: ['lats', 'traps'], secondary: ['biceps', 'reardelts'] },
    shoulders: { primary: ['delts'], secondary: ['triceps'] },
    traps: { primary: ['traps'], secondary: [] },
    biceps: { primary: ['biceps'], secondary: ['forearms'] },
    triceps: { primary: ['triceps'], secondary: [] },
    legs: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'adductors'] },
    hamstrings: { primary: ['hamstrings'], secondary: ['glutes'] },
    glutes: { primary: ['glutes'], secondary: ['hamstrings'] },
    calves: { primary: ['calves'], secondary: [] },
    core: { primary: ['abs'], secondary: ['obliques'] },
    'full body': { primary: ['quads', 'glutes', 'lats'], secondary: ['delts', 'abs'] },
    conditioning: { primary: ['quads', 'glutes', 'calves'], secondary: ['delts', 'abs'] }
};

/** Main and helper muscles for an exercise; null when nothing matches. */
export function musclesFor(name: string, group?: string | null): MuscleWork | null {
    const n = name.toLowerCase();
    // Stretches, mobility and balance drills have no drawing.
    if (/^(mobility|balance)$/i.test(group || '') || /stretch|mobility/.test(n)) return null;
    // "Rowing machine" is cardio, not a back row.
    if (/rowing machine|rower|erg/.test(n)) return { primary: ['quads', 'lats'], secondary: ['glutes', 'biceps', 'abs'] };
    for (const [re, primary, secondary] of RULES) if (re.test(n)) return { primary, secondary };
    return BY_GROUP[(group || '').toLowerCase()] || null;
}
