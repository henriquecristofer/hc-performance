/** A workout plan read by the AI, shown to the coach for review before saving. */
export type ImportedExercise = {
    name: string;
    library_id: string | null;
    sets: number;
    reps: string;
    rest_seconds: number;
    notes: string | null;
    muscle_group: string | null;
    equipment: string | null;
    /** Same letter (A-H) = done together as a superset. */
    superset_group?: string | null;
};
export type ImportedDay = { title: string; exercises: ImportedExercise[] };
export type ImportedPlan = { program_name: string; days: ImportedDay[]; warnings: string[]; goal?: string; level?: string };
