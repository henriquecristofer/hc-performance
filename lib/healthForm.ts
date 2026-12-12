/** Health questionnaire (anamnesis): questions shared by the public form and the coach view.
 *  Answers are stored by question id and option id, so each reader sees them in their own language. */

export type HealthQuestion = {
    id: string;
    label: string;
    type: 'date' | 'number' | 'single' | 'multi' | 'text' | 'long';
    options?: { id: string; label: string }[];
    unit?: string;
    required?: boolean;
    /** Shown only when another answer has this value (follow-up detail). */
    showIf?: { id: string; value: string };
    /** Option that clears the others in a multi question. */
    none?: string;
};

export type HealthSection = { title: string; note?: string; questions: HealthQuestion[] };

export type HealthAnswers = Record<string, string | string[]>;

const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];

export const HEALTH_FORM: HealthSection[] = [
    {
        title: 'About you',
        questions: [
            { id: 'birth_date', label: 'Birth date', type: 'date', required: true },
            { id: 'weight_kg', label: 'Weight', type: 'number', unit: 'kg', required: true },
            { id: 'height_cm', label: 'Height', type: 'number', unit: 'cm', required: true }
        ]
    },
    {
        title: 'Lifestyle',
        questions: [
            {
                id: 'routine', label: 'How is your daily routine / work?', type: 'single', required: true, options: [
                    { id: 'sitting', label: 'Sitting most of the time' },
                    { id: 'mixed', label: 'Sometimes sitting, sometimes walking' },
                    { id: 'active', label: 'Walking or standing most of the time' }
                ]
            },
            {
                id: 'water', label: 'How much water do you drink per day?', type: 'single', required: true, options: [
                    { id: 'w500', label: 'About 500 ml' },
                    { id: 'w1500', label: 'About 1.5 L' },
                    { id: 'w2000', label: 'About 2 L' },
                    { id: 'w2000plus', label: 'More than 2 L' }
                ]
            },
            {
                id: 'meals', label: 'How many meals do you eat per day?', type: 'single', required: true, options: [
                    { id: 'm2', label: '2 meals' },
                    { id: 'm3', label: '3 meals (breakfast, lunch, dinner)' },
                    { id: 'm4', label: '4 meals (with 1 snack)' },
                    { id: 'm5', label: '5 or more meals (with 2 snacks)' }
                ]
            }
        ]
    },
    {
        title: "Women's health",
        note: 'Skip this part if it does not apply to you.',
        questions: [
            {
                id: 'female_stage', label: 'Which phase of life are you in?', type: 'single', options: [
                    { id: 'regular', label: 'Menstruating, regular cycle' },
                    { id: 'irregular', label: 'Menstruating, irregular cycle' },
                    { id: 'infertility', label: 'Infertility' },
                    { id: 'pregnant', label: 'Pregnant' },
                    { id: 'trying', label: 'Preparing to get pregnant' },
                    { id: 'postpartum', label: 'After childbirth' },
                    { id: 'menopause', label: 'Perimenopause / menopause' }
                ]
            },
            { id: 'children', label: 'Do you have children?', type: 'single', options: yesNo }
        ]
    },
    {
        title: 'Medical history',
        questions: [
            {
                id: 'joints', label: 'Do you have any joint or bone problem?', type: 'multi', required: true, none: 'none', options: [
                    { id: 'arthritis', label: 'Arthritis' },
                    { id: 'osteoarthritis', label: 'Osteoarthritis' },
                    { id: 'osteoporosis', label: 'Osteoporosis' },
                    { id: 'osteopenia', label: 'Osteopenia' },
                    { id: 'none', label: 'None of these' }
                ]
            },
            {
                id: 'conditions', label: 'Do you have any of these health conditions?', type: 'multi', required: true, none: 'none', options: [
                    { id: 'cholesterol', label: 'High cholesterol / triglycerides' },
                    { id: 'diabetes', label: 'Diabetes' },
                    { id: 'hypertension', label: 'High blood pressure' },
                    { id: 'asthma', label: 'Asthma' },
                    { id: 'hypothyroidism', label: 'Hypothyroidism' },
                    { id: 'hyperthyroidism', label: 'Hyperthyroidism' },
                    { id: 'varicose', label: 'Varicose veins' },
                    { id: 'epilepsy', label: 'Epilepsy' },
                    { id: 'heart', label: 'Heart condition / pacemaker' },
                    { id: 'none', label: 'None of these' }
                ]
            },
            { id: 'conditions_other', label: 'Any other health condition?', type: 'text' },
            { id: 'injuries', label: 'Do you have or have you had any injury?', type: 'single', required: true, options: yesNo },
            { id: 'injuries_detail', label: 'Which injury, and when?', type: 'text', showIf: { id: 'injuries', value: 'yes' } },
            {
                id: 'surgery', label: 'Have you had any surgery?', type: 'multi', required: true, none: 'none', options: [
                    { id: 'liposuction', label: 'Liposuction' },
                    { id: 'abdominoplasty', label: 'Abdominoplasty (tummy tuck)' },
                    { id: 'arm_lift', label: 'Arm lift' },
                    { id: 'breast', label: 'Breast implant' },
                    { id: 'orthopedic', label: 'Orthopedic surgery (knee, shoulder, spine...)' },
                    { id: 'other', label: 'Other surgery' },
                    { id: 'none', label: 'None' }
                ]
            },
            { id: 'surgery_detail', label: 'Which surgery, and when?', type: 'text' },
            { id: 'medication', label: 'Do you take any medication?', type: 'single', required: true, options: yesNo },
            { id: 'medication_detail', label: 'Which medication?', type: 'text', showIf: { id: 'medication', value: 'yes' } }
        ]
    },
    {
        title: 'Training',
        questions: [
            { id: 'trains_gym', label: 'Do you already work out at a gym?', type: 'single', required: true, options: yesNo },
            {
                id: 'exercise_goal', label: 'Why do you want to exercise?', type: 'single', required: true, options: [
                    { id: 'health', label: 'Health' },
                    { id: 'aesthetic', label: 'Aesthetics' },
                    { id: 'performance', label: 'Performance' },
                    { id: 'hobby', label: 'Hobby / fun' }
                ]
            },
            {
                id: 'plan_goals', label: 'What are your goals with the training plan?', type: 'multi', required: true, options: [
                    { id: 'lose_fat', label: 'Lose weight (reduce body fat)' },
                    { id: 'muscle', label: 'Gain muscle' },
                    { id: 'definition', label: 'Muscle definition' },
                    { id: 'maintain', label: 'Keep my current physique' }
                ]
            },
            { id: 'pain', label: 'Do you feel pain in any movement?', type: 'single', required: true, options: yesNo },
            { id: 'pain_detail', label: 'Which movement, and where does it hurt?', type: 'text', showIf: { id: 'pain', value: 'yes' } },
            { id: 'expectations', label: 'What do you expect from me as your coach?', type: 'long', required: true },
            { id: 'notes', label: 'Anything else I should know?', type: 'long' }
        ]
    }
];

export function visibleQuestion(q: HealthQuestion, answers: HealthAnswers): boolean {
    return !q.showIf || answers[q.showIf.id] === q.showIf.value;
}

/** Ids of required questions that are still empty. */
export function missingAnswers(answers: HealthAnswers): string[] {
    const out: string[] = [];
    for (const s of HEALTH_FORM) for (const q of s.questions) {
        if (!q.required || !visibleQuestion(q, answers)) continue;
        const a = answers[q.id];
        if (Array.isArray(a) ? a.length === 0 : !String(a ?? '').trim()) out.push(q.id);
    }
    return out;
}

/** Answers that deserve the coach's attention (health risks, injuries, pain, pregnancy...). */
export function healthAlerts(answers: HealthAnswers): string[] {
    const ids: string[] = [];
    const multi = (id: string) => (Array.isArray(answers[id]) ? answers[id] as string[] : []).filter(v => v !== 'none');
    if (multi('joints').length) ids.push('joints');
    if (multi('conditions').length || String(answers.conditions_other || '').trim()) ids.push('conditions');
    if (answers.injuries === 'yes') ids.push('injuries');
    if (multi('surgery').length) ids.push('surgery');
    if (answers.medication === 'yes') ids.push('medication');
    if (answers.pain === 'yes') ids.push('pain');
    if (answers.female_stage === 'pregnant' || answers.female_stage === 'postpartum') ids.push('female_stage');
    return ids;
}

type T = (text: string, vars?: Record<string, string | number>) => string;

/** One answer as readable text in the reader's language ('' when empty). */
export function answerText(q: HealthQuestion, answers: HealthAnswers, t: T, locale: string): string {
    const v = answers[q.id];
    if (v === undefined || (Array.isArray(v) ? !v.length : !String(v).trim())) return '';
    if (q.options) return (Array.isArray(v) ? v : [v]).map(id => t(q.options!.find(o => o.id === id)?.label || id)).join(', ');
    if (q.type === 'date') return new Date(`${v}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    return `${v}${q.unit ? ` ${q.unit}` : ''}`;
}

export const HEALTH_QUESTIONS = HEALTH_FORM.flatMap(s => s.questions);

/** Alert lines for the coach: "Question: answer — detail". */
export function alertLines(answers: HealthAnswers, t: T, locale: string): string[] {
    return healthAlerts(answers).map(id => {
        const q = HEALTH_QUESTIONS.find(x => x.id === id)!;
        const detail = String(answers[`${id}_detail`] || (id === 'conditions' ? answers.conditions_other || '' : '')).trim();
        const value = q.options && q.options.length === 2 ? '' : answerText(q, answers, t, locale);
        return `${t(q.label)}${value ? `: ${value}` : ''}${detail ? ` — ${detail}` : ''}`;
    });
}
