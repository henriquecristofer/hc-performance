'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchAllExercises } from '@/lib/exercises';
import HealthAlert from './HealthAlert';
import ExerciseMedia from './ExerciseMedia';
import LoadPercent, { PrescribedLoad } from './LoadPercent';
import InstagramLink from './InstagramLink';
import { useT } from '@/lib/i18n';
import { SUPERSET_LETTERS, supersetLabels, supersetMembers } from '@/lib/superset';
import { suggestNextLoad } from '@/lib/progression';

type SetRow = {
    weight: string;
    reps: string;
    completed: boolean;
};
type WorkoutDraft = {
    version: number;
    clientId: string;
    programId: string;
    dayId: string;
    startedAt: string;
    setsByExercise: Record<string, SetRow[]>;
    restEndAt: number | null;
    restTotal: number;
    restExercise: string;
    restNextSet: string;
    energyBefore?: number | null;
fatigueAfter?: number | null;
    swaps?: Record<string, string>;
    savedAt: string;
};
type HistoryRow = {
  session_id: string;
  exercise_id: string;
  weight_kg: number;
  reps: number;
  set_number: number | null;
  logged_at: string;
  workout_day_id?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  energy_before?: number | null;
  fatigue_after?: number | null;
};

type WorkoutExercise = {
    id: string;
    exercise_id: string;
    sets: number;
    reps: number | string;
    rest_seconds: number;
    instructions: string | null;
    superset_group?: string | null;
    load_pct?: number | null;
};

/** Number field with big − / + buttons (fast logging with sweaty hands). */
function Stepper({ label, value, step, integer = false, onChange }: {
    label: string;
    value: string;
    step: number;
    integer?: boolean;
    onChange: (value: string) => void;
}) {
    const bump = (dir: 1 | -1) => {
        const n = Number(value.replace(',', '.'));
        const base = value.trim() !== '' && Number.isFinite(n) ? n : 0;
        let next = Math.max(integer ? 1 : 0, base + dir * step);
        if (integer) next = Math.round(next);
        onChange(String(Number(next.toFixed(2))));
    };
    return (
        <div className="min-w-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
            <div dir="ltr" className="flex items-stretch overflow-hidden rounded-lg border border-slate-600 bg-slate-800">
                <button type="button" className="w-10 shrink-0 text-xl text-slate-200 active:bg-slate-700" aria-label={`${label} −`} onClick={() => bump(-1)}>−</button>
                <input className="min-w-0 flex-1 !rounded-none !border-0 !bg-transparent !px-1 !py-2.5 text-center text-lg font-semibold"
                    inputMode={integer ? 'numeric' : 'decimal'} value={value} aria-label={label}
                    onChange={e => onChange(e.target.value.replace(',', '.'))} />
                <button type="button" className="w-10 shrink-0 text-xl text-slate-200 active:bg-slate-700" aria-label={`${label} +`} onClick={() => bump(1)}>+</button>
            </div>
        </div>
    );
}

const FOCUS_KEY = 'hc-focus-mode';

export default function SmartWorkoutLog({
    clientId,
    programs,
    coachMode = false,
    clientName = '',
    initialProgramId = '',
    initialDayId = ''
}: {
    clientId: string;
    programs: {
        id: string;
        name: string;
    }[];
    // Coach mode: the coach runs and logs the session for clientId from the coach account.
    coachMode?: boolean;
    clientName?: string;
    // Pre-select a workout (e.g. "Start workout" from the calendar).
    // A workout already in progress on this device still takes priority.
    initialProgramId?: string;
    initialDayId?: string;
}) {
    const { t, locale, lang } = useT();
    const [programId, setProgramId] = useState(
        programs.some(p => p.id === initialProgramId)
            ? initialProgramId
            : programs[0]?.id || ''
    );

    const [days, setDays] = useState<
        { id: string; title: string }[]
    >([]);

    const [dayId, setDayId] = useState('');

    const [baseExercises, setWorkoutExercises] =
        useState<WorkoutExercise[]>([]);

    // Exercises swapped for today only (program exercise row id -> exercise id).
    const [swaps, setSwaps] = useState<Record<string, string>>({});
    const [swapOpen, setSwapOpen] = useState('');
    const [swapSearch, setSwapSearch] = useState('');
    const [exerciseGroups, setExerciseGroups] = useState<Record<string, string>>({});
    const [variations, setVariations] = useState<Record<string, string[]>>({});
    const workoutExercises = useMemo(
        () => baseExercises.map(x => swaps[x.id] ? { ...x, exercise_id: swaps[x.id] } : x),
        [baseExercises, swaps]
    );
    const ssLabels = useMemo(() => supersetLabels(workoutExercises), [workoutExercises]);
    const originalExercise = (itemId: string) => baseExercises.find(x => x.id === itemId)?.exercise_id || '';

    const [exerciseNames, setExerciseNames] =
        useState<Record<string, string>>({});

    const [setsByExercise, setSetsByExercise] =
        useState<Record<string, SetRow[]>>({});

    const [history, setHistory] =
        useState<HistoryRow[]>([]);

    const [historyLoading, setHistoryLoading] =
        useState(true);

    const [historyError, setHistoryError] =
        useState('');

    const [historyRefresh, setHistoryRefresh] =
        useState(0);

    const [workoutStarted, setWorkoutStarted] =
        useState(false);

    const [workoutFinished, setWorkoutFinished] =
        useState(false);

    const [elapsedSeconds, setElapsedSeconds] =
        useState(0);

    const [startedAt, setStartedAt] =
        useState<string | null>(null);

    const [savingWorkout, setSavingWorkout] =
        useState(false);

    const [saveError, setSaveError] =
        useState('');

    const [loadingExercises, setLoadingExercises] =
        useState(true);

    const [loadError, setLoadError] =
        useState('');

    const savingRef = useRef(false);
    const [energyBefore, setEnergyBefore] =
    useState<number | null>(null);

const [fatigueAfter, setFatigueAfter] =
    useState<number | null>(null);

const [showFatigueCheck, setShowFatigueCheck] =
    useState(false);
const draftKey = `hc-performance-workout-v4:${clientId}`;

const [draftReady, setDraftReady] = useState(false);
const [draftRestored, setDraftRestored] = useState(false);
const [draftStatus, setDraftStatus] = useState('');
const pendingDraftRef = useRef<WorkoutDraft | null>(null);
    const [restEndAt, setRestEndAt] =
        useState<number | null>(null);

    const [restSeconds, setRestSeconds] =
        useState(0);

    const [restTotal, setRestTotal] =
        useState(0);

    const [restExercise, setRestExercise] =
        useState('');

    const [restNextSet, setRestNextSet] =
        useState('');

    const [restFinished, setRestFinished] =
        useState(false);

    useEffect(() => {
        if (restEndAt === null) return;

        function tick() {
            const remaining = Math.max(
                0,
                Math.ceil(
                    ((restEndAt ?? 0) - Date.now()) / 1000
                )
            );

            setRestSeconds(remaining);

            if (remaining === 0) {
                setRestEndAt(null);
                setRestFinished(true);
            }
        }

        tick();

        const timer = setInterval(tick, 250);

        return () => clearInterval(timer);
    }, [restEndAt]);

    function startRest(
        seconds: number,
        exercise: string,
        nextSet: string
    ) {
        if (
            !workoutStarted ||
            workoutFinished ||
            savingRef.current
        ) return;

        const duration = Math.max(
            0,
            Math.floor(Number(seconds) || 0)
        );

        if (duration === 0) {
            stopRest();
            return;
        }

        setRestTotal(duration);
        setRestSeconds(duration);
        setRestExercise(exercise);
        setRestNextSet(nextSet);
        setRestFinished(false);
        setRestEndAt(Date.now() + duration * 1000);
    }

    function stopRest() {
        setRestEndAt(null);
        setRestSeconds(0);
        setRestFinished(false);
    }

    function adjustRest(amount: number) {
        if (restEndAt === null) return;

        const remaining = Math.max(
            0,
            Math.ceil(
                (restEndAt - Date.now()) / 1000
            ) + amount
        );

        setRestSeconds(remaining);

        setRestTotal(previous =>
            Math.max(previous, remaining)
        );

        if (remaining === 0) {
            setRestEndAt(null);
            setRestFinished(true);
            return;
        }

        setRestEndAt(
            Date.now() + remaining * 1000
        );
    }

    const restTime =
        `${Math.floor(restSeconds / 60)
            .toString().padStart(2, '0')}:` +
        `${(restSeconds % 60)
            .toString().padStart(2, '0')}`;

    const restProgress = restTotal > 0
        ? Math.min(100, restSeconds / restTotal * 100)
        : 0;

    const locked = savingWorkout || workoutFinished;

    // One exercise at a time (remembered on this device) and record celebration
    const [focusMode, setFocusMode] = useState(() => typeof window === 'undefined' || localStorage.getItem(FOCUS_KEY) !== '0');
    const [focusIndex, setFocusIndex] = useState(0);
    const focusTop = useRef<HTMLDivElement>(null);
    const [prToast, setPrToast] = useState<{ name: string; weight: number; previous: number } | null>(null);
    useEffect(() => { setFocusIndex(0); setSwaps({}); setSwapOpen(''); }, [dayId]);
    useEffect(() => {
        if (!prToast) return;
        const id = setTimeout(() => setPrToast(null), 4500);
        return () => clearTimeout(id);
    }, [prToast]);
    function exerciseDone(id: string) {
        const rows = setsByExercise[id] || [];
        return rows.length > 0 && rows.every(r => r.completed && validSet(r));
    }

    function toggleFocus() {
        setFocusMode(on => { try { localStorage.setItem(FOCUS_KEY, on ? '0' : '1'); } catch { /* private mode */ } return !on; });
    }
    function goToExercise(i: number) {
        setFocusIndex(i);
        requestAnimationFrame(() => focusTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
    useEffect(() => {
    if (!clientId) return;

    pendingDraftRef.current = null;
    setDraftReady(false);
    setDraftRestored(false);
    setDraftStatus('');

    try {
        const raw = localStorage.getItem(draftKey);

        if (raw) {
            const draft = JSON.parse(raw) as WorkoutDraft;

            if (
                draft.version === 4 &&
                draft.clientId === clientId &&
                draft.programId &&
                draft.dayId &&
                Number.isFinite(Date.parse(draft.startedAt)) &&
                draft.setsByExercise &&
                typeof draft.setsByExercise === 'object'
            ) {
                pendingDraftRef.current = draft;
                setDraftStatus(t('Saved workout found'));
            }
        }
    } catch {
        setDraftStatus(t('Unable to read saved workout'));
    } finally {
        setDraftReady(true);
    }
}, [clientId, draftKey]);

   useEffect(() => {
    if (!draftReady) return;

    const draft = pendingDraftRef.current;

    if (
        draft &&
        programs.some(p => p.id === draft.programId)
    ) {
        if (programId !== draft.programId) {
            setProgramId(draft.programId);
        }
        return;
    }

    if (!programs.some(p => p.id === programId)) {
        setProgramId(programs[0]?.id || '');
    }
}, [programs, programId, draftReady]);

    useEffect(() => {
        let active = true;

        setDays([]);
        setDayId('');
        setWorkoutExercises([]);
        setLoadError('');

        async function loadDays() {
            if (!programId) return;

            const { data, error } = await supabase()
                .from('workout_days')
                .select('id, title')
                .eq('program_id', programId)
                .order('position');

            if (!active) return;

            if (error) {
                setLoadError(error.message);
                return;
            }

           setDays(data || []);

const draft = pendingDraftRef.current;

if (
    draft &&
    draft.programId === programId &&
    data?.some(d => d.id === draft.dayId)
) {
    setDayId(draft.dayId);
} else if (
    !draft &&
    programId === initialProgramId &&
    data?.some(d => d.id === initialDayId)
) {
    setDayId(initialDayId);
} else {
    setDayId(data?.[0]?.id || '');
}
        }

        void loadDays();

        return () => {
            active = false;
        };
    }, [programId]);

    useEffect(() => {
        let active = true;

        setWorkoutExercises([]);
        setLoadingExercises(true);
        setLoadError('');

        async function loadExercises() {
            if (!dayId) {
                setLoadingExercises(false);
                return;
            }

            const { data, error } = await supabase()
                .from('workout_exercises')
                .select(
                    'id, exercise_id, sets, reps, rest_seconds, instructions, superset_group, load_pct'
                )
                .eq('workout_day_id', dayId)
                .order('position');

            if (!active) return;

            if (error) {
                setLoadError(error.message);
                setLoadingExercises(false);
                return;
            }

            setWorkoutExercises(data || []);
            setLoadingExercises(false);
        }

        void loadExercises();

        return () => {
            active = false;
        };
    }, [dayId]);

    // Coach mode: edit the program during the session.
    const [editingItem, setEditingItem] = useState('');
    const [editForm, setEditForm] = useState({ exercise_id: '', sets: 3, reps: '', rest_seconds: 90, instructions: '', superset_group: '', load_pct: '' });
    const [addingExercise, setAddingExercise] = useState(false);
    const [programMessage, setProgramMessage] = useState('');

    async function reloadExercises() {
        const { data, error } = await supabase()
            .from('workout_exercises')
            .select('id, exercise_id, sets, reps, rest_seconds, instructions, superset_group, load_pct')
            .eq('workout_day_id', dayId)
            .order('position');
        if (error) throw error;
        setWorkoutExercises(data || []);
    }

    function openEditor(item: WorkoutExercise | null) {
        setProgramMessage('');
        if (item) {
            setAddingExercise(false);
            setEditingItem(item.id);
            setEditForm({
                exercise_id: item.exercise_id,
                sets: Number(item.sets) || 3,
                reps: String(item.reps),
                rest_seconds: Number(item.rest_seconds) || 0,
                instructions: item.instructions || '',
                superset_group: item.superset_group || '',
                load_pct: item.load_pct ? String(item.load_pct) : ''
            });
        } else {
            setEditingItem('');
            setAddingExercise(true);
            setEditForm({ exercise_id: '', sets: 3, reps: '10', rest_seconds: 90, instructions: '', superset_group: '', load_pct: '' });
        }
    }

    async function saveProgramChange() {
        if (!editForm.exercise_id || !editForm.reps.trim()) return;
        const values = {
            exercise_id: editForm.exercise_id,
            sets: Math.min(20, Math.max(1, Math.floor(editForm.sets) || 1)),
            reps: editForm.reps.trim(),
            rest_seconds: Math.max(0, Math.floor(editForm.rest_seconds) || 0),
            instructions: editForm.instructions.trim() || null,
            superset_group: editForm.superset_group || null,
            load_pct: Number(editForm.load_pct) >= 20 && Number(editForm.load_pct) <= 120 ? Math.round(Number(editForm.load_pct) * 10) / 10 : null
        };
        try {
            const db = supabase();
            const { error } = editingItem
                ? await db.from('workout_exercises').update(values).eq('id', editingItem)
                : await db.from('workout_exercises').insert({ ...values, workout_day_id: dayId, position: workoutExercises.length + 1 });
            if (error) throw error;
            await reloadExercises();
            setEditingItem('');
            setAddingExercise(false);
            setProgramMessage(t('Program updated.'));
        } catch (error) {
            setProgramMessage((error as { message?: string } | null)?.message || t('Unable to update the program.'));
        }
    }

    async function removeFromProgram() {
        if (!editingItem) return;
        if (!window.confirm(t("Remove this exercise from the client's program? Sets already logged are kept in the history."))) return;
        try {
            const { error } = await supabase().from('workout_exercises').delete().eq('id', editingItem);
            if (error) throw error;
            await reloadExercises();
            setEditingItem('');
            setProgramMessage(t('Exercise removed from the program.'));
        } catch (error) {
            setProgramMessage((error as { message?: string } | null)?.message || t('Unable to update the program.'));
        }
    }

    const exerciseOptions = Object.entries(exerciseNames).sort((a, b) => a[1].localeCompare(b[1]));

    const programEditor = (
        <div className="rounded-xl border border-amber-500/40 bg-slate-900 p-3 space-y-3">
            <p className="text-xs text-amber-300">{t("Changes are saved to the client's program for future sessions.")}</p>
            <div>
                <label className="label">{t('Exercise')}</label>
                <select value={editForm.exercise_id} onChange={e => setEditForm({ ...editForm, exercise_id: e.target.value })}>
                    <option value="">{t('Choose exercise')}</option>
                    {exerciseOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
                <div><label className="label">{t('Sets')}</label><input type="number" min="1" max="20" value={editForm.sets} onChange={e => setEditForm({ ...editForm, sets: Number(e.target.value) })} /></div>
                <div><label className="label">{t('Reps / time')}</label><input value={editForm.reps} onChange={e => setEditForm({ ...editForm, reps: e.target.value })} /></div>
                <div><label className="label">{t('Rest (s)')}</label><input type="number" min="0" value={editForm.rest_seconds} onChange={e => setEditForm({ ...editForm, rest_seconds: Number(e.target.value) })} /></div>
            </div>
            <div><label className="label">{t('Load: % of max (optional)')}</label><input type="number" min="20" max="120" step="0.5" placeholder={t('e.g. 75')} value={editForm.load_pct} onChange={e => setEditForm({ ...editForm, load_pct: e.target.value })} /><p className="mt-1 text-xs text-slate-400">{t("Percentage of the client's estimated max for this exercise. The app shows the weight in kg.")}</p></div>
            <div><label className="label">{t('Superset (optional)')}</label><select value={editForm.superset_group} onChange={e => setEditForm({ ...editForm, superset_group: e.target.value })}><option value="">{t('Single exercise')}</option>{SUPERSET_LETTERS.map(l => <option key={l} value={l}>{t('Superset {letter}', { letter: l })}</option>)}</select></div>
            <div><label className="label">{t('Coaching cues')}</label><textarea value={editForm.instructions} onChange={e => setEditForm({ ...editForm, instructions: e.target.value })} /></div>
            <div className="flex gap-2">
                <button type="button" className="btn" disabled={!editForm.exercise_id || !editForm.reps.trim()} onClick={() => void saveProgramChange()}>{t('Save change')}</button>
                <button type="button" className="btn2" onClick={() => { setEditingItem(''); setAddingExercise(false); }}>{t('Cancel')}</button>
            </div>
            {editingItem && (
                <button type="button" className="w-full rounded-lg border border-red-500/50 px-3 py-2 text-sm text-red-300 hover:bg-red-500/10" onClick={() => void removeFromProgram()}>
                    🗑 {t('Remove from workout')}
                </button>
            )}
        </div>
    );

    /** Best weight per past session for one exercise (oldest first, last 8 sessions). */
    function loadTrend(exerciseId: string) {
        const bySession = new Map<string, { date: string; best: number }>();
        for (const row of history) {
            if (row.exercise_id !== exerciseId) continue;
            const current = bySession.get(row.session_id);
            const date = row.completed_at || row.logged_at;
            if (!current || row.weight_kg > current.best) bySession.set(row.session_id, { date, best: Math.max(current?.best ?? 0, row.weight_kg) });
        }
        return Array.from(bySession.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
    }

    useEffect(() => {
        let active = true;

        async function loadNames() {
            const [data, vars] = await Promise.all([
                fetchAllExercises<{ id: string; name: string; name_pt?: string | null; muscle_group: string | null }>('id,name,name_pt,muscle_group')
                    .catch(() => fetchAllExercises<{ id: string; name: string; name_pt?: string | null; muscle_group: string | null }>('id,name,muscle_group')).catch(() => null),
                supabase().from('exercise_variations').select('from_exercise, to_exercise')
            ]);

            if (!active || !data) return;

            const names: Record<string, string> = {};
            const groups: Record<string, string> = {};

            for (const exercise of data || []) {
                names[exercise.id] = (lang === 'pt' && exercise.name_pt) || exercise.name;
                groups[exercise.id] = exercise.muscle_group || '';
            }

            const links: Record<string, string[]> = {};
            for (const v of (vars.data || []) as { from_exercise: string; to_exercise: string }[]) {
                (links[v.from_exercise] ||= []).push(v.to_exercise);
                (links[v.to_exercise] ||= []).push(v.from_exercise);
            }

            setExerciseNames(names);
            setExerciseGroups(groups);
            setVariations(links);
        }

        void loadNames();

        return () => {
            active = false;
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lang]);

    useEffect(() => {
        let active = true;

        setHistory([]);
        setHistoryLoading(true);
        setHistoryError('');

        async function loadHistory() {
            if (!clientId) {
                setHistoryLoading(false);
                return;
            }

            const rows: HistoryRow[] = [];
            const pageSize = 500;

            for (let offset = 0; ; offset += pageSize) {
                const { data, error } = await supabase()
                    .from('set_logs')
                    .select(`
            session_id,
            exercise_id,
            weight_kg,
            reps,
            set_number,
            logged_at,
          workout_sessions!inner (
  client_id,
  workout_day_id,
  started_at,
  completed_at,
  energy_before,
  fatigue_after
)
          `)
                    .eq('workout_sessions.client_id', clientId)
                    .not(
                        'workout_sessions.completed_at',
                        'is',
                        null
                    )
                    .order('logged_at', { ascending: false })
                    .order('id', { ascending: false })
                    .range(offset, offset + pageSize - 1);

                if (!active) return;

                if (error) {
                    setHistoryError(error.message);
                    setHistoryLoading(false);
                    return;
                }

                const page = data || [];

               rows.push(
  ...page.map(row => {
    const session = Array.isArray(row.workout_sessions)
      ? row.workout_sessions[0]
      : row.workout_sessions;

    return {
      session_id: row.session_id,
      exercise_id: row.exercise_id,
      weight_kg: Number(row.weight_kg),
      reps: Number(row.reps),
      set_number: row.set_number,
      logged_at: row.logged_at,
      workout_day_id: session?.workout_day_id ?? null,
      started_at: session?.started_at ?? null,
      completed_at: session?.completed_at ?? null,
      energy_before: session?.energy_before ?? null,
      fatigue_after: session?.fatigue_after ?? null
    };
  })
);

                if (page.length < pageSize) break;
            }

            if (!active) return;

            setHistory(rows);
            setHistoryLoading(false);
        }

        void loadHistory();

        return () => {
            active = false;
        };
    }, [clientId, historyRefresh]);

    function createInitialSets() {
        const initial: Record<string, SetRow[]> = {};

        workoutExercises.forEach(item => {
            const count = Math.min(
                100,
                Math.max(1, Math.floor(Number(item.sets) || 3))
            );

            const prescribed = String(item.reps).match(/^\d+/);

            // Timed or distance work (e.g. "30 s", "25-30 min", "1 km", "25 m")
            // has no load: start the weight at 0 so the athlete only logs the number.
            const timedOrDistance = /\d\s*(s|sec|min|m|km)\b/i.test(String(item.reps));

            initial[item.id] = Array.from(
                { length: count },
                () => ({
                    weight: timedOrDistance ? '0' : '',
                    reps: prescribed?.[0] || '',
                    completed: false
                })
            );
        });

        return initial;
    }

 useEffect(() => {
    if (!draftReady || loadingExercises) return;

    const draft = pendingDraftRef.current;

    if (
        draft &&
        draft.programId === programId &&
        draft.dayId === dayId &&
        workoutExercises.length > 0
    ) {
        const initial = createInitialSets();

        for (const item of workoutExercises) {
            const saved = draft.setsByExercise[item.id];

            if (Array.isArray(saved) && saved.length > 0) {
                initial[item.id] = saved;
            }
        }

        setSetsByExercise(initial);
        setSwaps(draft.swaps || {});
        setStartedAt(draft.startedAt);
        setEnergyBefore(draft.energyBefore ?? null);
setFatigueAfter(draft.fatigueAfter ?? null);
        setWorkoutStarted(true);
        setWorkoutFinished(false);

        setElapsedSeconds(
            Math.max(
                0,
                Math.floor(
                    (Date.now() - Date.parse(draft.startedAt)) / 1000
                )
            )
        );

        setRestTotal(draft.restTotal || 0);
        setRestExercise(draft.restExercise || '');
        setRestNextSet(draft.restNextSet || '');

        if (draft.restEndAt && draft.restEndAt > Date.now()) {
            setRestEndAt(draft.restEndAt);
            setRestSeconds(
                Math.ceil(
                    (draft.restEndAt - Date.now()) / 1000
                )
            );
            setRestFinished(false);
        } else {
            setRestEndAt(null);
            setRestSeconds(0);
            setRestFinished(Boolean(draft.restEndAt));
        }

        pendingDraftRef.current = null;
        setDraftRestored(true);
        setDraftStatus(t('Workout restored'));

        return;
    }

    // Keep sets already entered for exercises that are still in the list
    // (e.g. the coach edited or added an exercise during the session).
    setSetsByExercise(previous => {
        const initial = createInitialSets();
        for (const id of Object.keys(initial)) {
            if (previous[id]?.length) initial[id] = previous[id];
        }
        return initial;
    });

}, [workoutExercises, draftReady, loadingExercises, programId, dayId]);

    useEffect(() => {
        if (
            !workoutStarted ||
            workoutFinished ||
            !startedAt
        ) return;

        const start = new Date(startedAt).getTime();

        const timer = setInterval(() => {
            setElapsedSeconds(
                Math.max(
                    0,
                    Math.floor((Date.now() - start) / 1000)
                )
            );
        }, 1000);

        return () => clearInterval(timer);
    }, [workoutStarted, workoutFinished, startedAt]);
useEffect(() => {
    if (
        !draftReady ||
        !clientId ||
        !workoutStarted ||
        workoutFinished ||
        !startedAt ||
        !programId ||
        !dayId ||
        loadingExercises ||
        pendingDraftRef.current ||
        savingWorkout
    ) return;

    const draft: WorkoutDraft = {
        version: 4,
        clientId,
        programId,
        dayId,
        startedAt,
        setsByExercise,
        restEndAt,
        restTotal,
        restExercise,
        restNextSet,
        energyBefore,
fatigueAfter,
        swaps,
        savedAt: new Date().toISOString()
    };

    try {
        localStorage.setItem(
            draftKey,
            JSON.stringify(draft)
        );

        setDraftStatus(t('Progress saved automatically'));
    } catch {
        setDraftStatus(t('Unable to save progress'));
    }
}, [
    draftReady,
    energyBefore,
fatigueAfter,
    draftKey,
    clientId,
    workoutStarted,
    workoutFinished,
    startedAt,
    programId,
    dayId,
    setsByExercise,
    restEndAt,
    restTotal,
    restExercise,
    restNextSet,
    loadingExercises,
    savingWorkout,
    swaps
]);
    function getPreviousSets(exerciseId: string) {
        const rows = history.filter(
            row => row.exercise_id === exerciseId
        );

        if (!rows.length) return [];

        return rows
            .filter(row => row.session_id === rows[0].session_id)
            .sort((a, b) =>
                (a.set_number ?? Infinity) -
                (b.set_number ?? Infinity) ||
                a.logged_at.localeCompare(b.logged_at)
            );
    }

    function getPersonalRecord(exerciseId: string) {
        const rows = history.filter(
            row => row.exercise_id === exerciseId
        );

        return rows.length
            ? Math.max(...rows.map(row => row.weight_kg))
            : null;
    }

    function validSet(set: SetRow) {
        const weight = Number(set.weight);
        const reps = Number(set.reps);

        return (
            set.weight.trim() !== '' &&
            set.reps.trim() !== '' &&
            Number.isFinite(weight) &&
            weight >= 0 &&
            weight <= 99999.99 &&
            Number.isInteger(reps) &&
            reps >= 1 &&
            reps <= 1000
        );
    }

    function updateSet(
        exerciseId: string,
        index: number,
        changes: Partial<SetRow>
    ) {
        if (locked || savingRef.current) return;

        setSetsByExercise(previous => ({
            ...previous,
            [exerciseId]: (previous[exerciseId] || []).map(
                (set, i) => i === index
                    ? { ...set, ...changes }
                    : set
            )
        }));
    }

    function addSet(exerciseId: string) {
        if (locked || savingRef.current) return;

        setSetsByExercise(previous => ({
            ...previous,
            [exerciseId]: [
                ...(previous[exerciseId] || []),
                {
                    weight: '',
                    reps:
                        (previous[exerciseId] || []).at(-1)?.reps || '',
                    completed: false
                }
            ]
        }));
    }

    function removeSet(exerciseId: string) {
        if (locked || savingRef.current) return;

        setSetsByExercise(previous => {
            const rows = previous[exerciseId] || [];

            if (rows.length <= 1) return previous;

            if (rows[rows.length - 1].completed) {
                return previous;
            }

            return {
                ...previous,
                [exerciseId]: rows.slice(0, -1)
            };
        });
    }

    const sets = Object.values(setsByExercise).flat();

    const completedSets = sets.filter(
        set => set.completed && validSet(set)
    );

    const completed = completedSets.length;
const pendingExercises = workoutExercises.filter(item => {
    const exerciseSets = setsByExercise[item.id] || [];

    return exerciseSets.some(
        set => !set.completed || !validSet(set)
    );
});

const currentExercise = pendingExercises[0] ?? null;

// eslint-disable-next-line react-hooks/rules-of-hooks
useEffect(() => {
    if (!workoutStarted || !currentExercise) return;
    setFocusIndex(Math.max(0, workoutExercises.findIndex(x => x.id === currentExercise.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
}, [workoutStarted, dayId]);

const nextExercise = pendingExercises[1] ?? null;

const currentExerciseSets = currentExercise
    ? setsByExercise[currentExercise.id] || []
    : [];

const currentExerciseCompleted = currentExerciseSets.filter(
    set => set.completed && validSet(set)
).length;

const currentExerciseTotal = currentExerciseSets.length;

const currentExerciseProgress = currentExerciseTotal
    ? Math.round(
        currentExerciseCompleted / currentExerciseTotal * 100
    )
    : 0;
    const progress = sets.length
        ? Math.round(completed / sets.length * 100)
        : 0;

    const liveVolume = completedSets.reduce(
        (total, set) =>
            total + Number(set.weight) * Number(set.reps),
        0
    );

    const liveReps = completedSets.reduce(
        (total, set) => total + Number(set.reps),
        0
    );
    const newPersonalRecords = workoutExercises
  .filter((item, index, items) =>
    items.findIndex(
      exercise => exercise.exercise_id === item.exercise_id
    ) === index
  )
  .flatMap(item => {
    if (historyLoading || historyError || !startedAt) {
      return [];
    }

    const previousRows = history.filter(
      row =>
        row.exercise_id === item.exercise_id &&
        row.completed_at &&
        Date.parse(row.completed_at) < Date.parse(startedAt)
    );

    const currentSets = workoutExercises
      .filter(exercise => exercise.exercise_id === item.exercise_id)
      .flatMap(exercise => setsByExercise[exercise.id] || [])
      .filter(set => set.completed && validSet(set));

    if (!previousRows.length || !currentSets.length) {
      return [];
    }

    const previousBest = Math.max(
      ...previousRows.map(row => row.weight_kg)
    );

    const currentBest = Math.max(
      ...currentSets.map(set => Number(set.weight))
    );

    if (currentBest <= previousBest) {
      return [];
    }

    return [{
      exerciseId: item.exercise_id,
      name: exerciseNames[item.exercise_id] || t('Exercise'),
      previousBest,
      currentBest,
      improvement: currentBest - previousBest,
      percentage: previousBest > 0
        ? ((currentBest - previousBest) / previousBest) * 100
        : null
    }];
  });
const previousSession = history
    .filter(row =>
        row.workout_day_id === dayId &&
        row.completed_at &&
        startedAt &&
        Date.parse(row.completed_at) <= Date.parse(startedAt)
    )
    .sort((a, b) =>
        Date.parse(b.completed_at || '') -
        Date.parse(a.completed_at || '')
    )[0];

const previousSessionSets = previousSession
    ? history.filter(row =>
        row.session_id === previousSession.session_id
    )
    : [];

const previousVolume = previousSessionSets.reduce(
    (total, row) =>
        total + row.weight_kg * row.reps,
    0
);

const previousReps = previousSessionSets.reduce(
    (total, row) => total + row.reps,
    0
);

const previousSetCount = previousSessionSets.length;

const volumeChange = previousVolume > 0
    ? ((liveVolume - previousVolume) / previousVolume) * 100
    : null;

const repsChange = previousReps > 0
    ? ((liveReps - previousReps) / previousReps) * 100
    : null;

// Percent changes are only meaningful when both sessions trained the same
// exercises with the same number of sets.
const currentExerciseKey = Array.from(new Set(
    workoutExercises
        .filter(item => (setsByExercise[item.id] || []).some(set => set.completed && validSet(set)))
        .map(item => item.exercise_id)
)).sort().join(',');

const previousExerciseKey = Array.from(new Set(
    previousSessionSets.map(row => row.exercise_id)
)).sort().join(',');

const comparisonEquivalent =
    previousSetCount === completed &&
    currentExerciseKey === previousExerciseKey;
    const workoutTime =
        `${Math.floor(elapsedSeconds / 60)
            .toString().padStart(2, '0')}:` +
        `${(elapsedSeconds % 60)
            .toString().padStart(2, '0')}`;

    function resetWorkout() {
        if (savingRef.current) return;
  stopRest();
        setWorkoutStarted(false);
        setWorkoutFinished(false);
        setStartedAt(null);
        setElapsedSeconds(0);
        setSaveError('');
        setEnergyBefore(null);
setFatigueAfter(null);
setShowFatigueCheck(false);
        setSetsByExercise(createInitialSets());
        setHistoryRefresh(value => value + 1);
    }
function cancelWorkout() {
  if (
    savingRef.current ||
    !workoutStarted ||
    workoutFinished
  ) return;

  const confirmed = window.confirm(
    t('Are you sure you want to cancel this workout? All unsaved progress will be lost.')
  );

  if (!confirmed) return;

  try {
    localStorage.removeItem(draftKey);
  } catch {
    setSaveError(t('Unable to remove saved workout draft.'));
    return;
  }

  pendingDraftRef.current = null;
  setDraftRestored(false);

  resetWorkout();
}
    async function saveWorkout() {
        if (savingRef.current || workoutFinished) return;

        if (!startedAt || !dayId) {
            alert(t('Please start your workout first.'));
            return;
        }
if (
    energyBefore === null ||
    !Number.isInteger(energyBefore) ||
    energyBefore < 1 ||
    energyBefore > 5
) {
    alert(t('Please select a valid energy level.'));
    return;
}

if (
    fatigueAfter === null ||
    !Number.isInteger(fatigueAfter) ||
    fatigueAfter < 1 ||
    fatigueAfter > 5
) {
    alert(t('Please select a valid fatigue level.'));
    return;
}
        if (sets.some(set => set.completed && !validSet(set))) {
            alert(t('Please enter valid weights and reps.'));
            return;
        }

        const payload = workoutExercises.flatMap(item =>
            (setsByExercise[item.id] || [])
                .map((set, index) => ({
                    set,
                    set_number: index + 1
                }))
                .filter(row => row.set.completed)
                .map(row => ({
                    exercise_id: item.exercise_id,
                    weight_kg: Number(row.set.weight),
                    reps: Number(row.set.reps),
                    set_number: row.set_number
                }))
        );

        if (!payload.length) {
            alert(t('Please complete at least one set.'));
            return;
        }

        if (
            progress < 100 &&
            !window.confirm(
                t('You still have incomplete sets. Finish workout anyway?')
            )
        ) return;

        savingRef.current = true;
        setSavingWorkout(true);
        setSaveError('');

        try {
            const { data, error } = coachMode
                ? await supabase().rpc('save_coached_workout', {
                    p_client: clientId,
                    p_day_id: dayId,
                    p_started_at: startedAt,
                    p_sets: payload,
                    p_energy_before: energyBefore,
                    p_fatigue_after: fatigueAfter
                })
                : await supabase().rpc('save_completed_workout', {
                    p_day_id: dayId,
                    p_started_at: startedAt,
                    p_sets: payload,
                    p_energy_before: energyBefore,
                    p_fatigue_after: fatigueAfter
                });

            if (error) throw new Error(error.message);

            if (!data) {
                throw new Error(t('Workout was not saved.'));
            }

            setElapsedSeconds(
                Math.max(
                    0,
                    Math.floor(
                        (Date.now() - new Date(startedAt).getTime()) / 1000
                    )
                )
            );

            setWorkoutFinished(true);
stopRest();

pendingDraftRef.current = null;
setDraftRestored(false);

try {
    localStorage.removeItem(draftKey);
    setDraftStatus(t('Workout saved successfully'));
} catch {
    setDraftStatus(t('Unable to clear local draft'));
}
        } catch (error) {
            setSaveError(
                error instanceof Error
                    ? error.message
                    : t('Unable to save workout.')
            );
        } finally {
            savingRef.current = false;
            setSavingWorkout(false);
        }
    }

    return (
        <section className="card space-y-5">
            {prToast && (
                <div role="status" onClick={() => setPrToast(null)}
                    className="fixed inset-x-4 top-20 z-50 mx-auto max-w-sm rounded-2xl border border-teal-400 bg-gradient-to-br from-teal-500/40 via-ink to-ink p-6 text-center shadow-2xl">
                    <div className="text-6xl animate-bounce">🏆</div>
                    <p className="mt-2 text-2xl font-extrabold text-teal-200">{t('New Personal Record!')}</p>
                    <p className="mt-1 text-lg font-semibold">{prToast.name}: <span dir="ltr">{prToast.weight} kg</span></p>
                    <p className="text-sm text-slate-300">{t('Previous record: {kg} kg', { kg: prToast.previous })}</p>
                </div>
            )}

            <div>
                <p className="text-xs font-bold text-teal-400">
                    HC PERFORMANCE
                </p>

                <h2 className="text-xl font-bold">
                    {t("Workout Intelligence")}
                </h2>

                <p className="text-sm text-slate-400">
                    {t("Train smarter. Track every set.")}
                </p>
                {coachMode && (
                    <p className="mt-2 inline-block rounded-full border border-amber-500/50 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                        {t('Coach-led session')}{clientName ? ` · ${clientName}` : ''}
                    </p>
                )}
                {coachMode && <div className="mt-2"><HealthAlert clientId={clientId} /></div>}
                {draftStatus && (
    <div className="mt-2 text-xs text-slate-400">
        {draftStatus}
    </div>
)}

{draftRestored && (
    <div className="mt-2 rounded-xl border border-teal-500 bg-teal-500/10 p-3">
        <p className="text-sm font-bold text-teal-400">
            {t("Workout recovered")}
        </p>
        <p className="text-xs text-slate-300">
            {t("Continue where you left off.")}
        </p>
    </div>
)}
            </div>
{(!workoutStarted || (!workoutFinished && energyBefore === null)) && dayId && (    <div className="mb-4 rounded-xl border border-slate-700 bg-slate-900 p-4">

        <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            {t("Pre-Workout Check-in")}
        </p>

        <h3 className="mt-2 text-lg font-semibold text-slate-50">
            {t("How is your energy today?")}
        </h3>

        <p className="mt-1 text-xs text-slate-400">
            {t("Select your energy level before starting.")}
        </p>

        <div className="mt-4 grid grid-cols-5 gap-2">
            {[
                t('Very low'),
                t('Low'),
                t('Normal'),
                t('Good'),
                t('Excellent')
            ].map((label, index) => {
                const level = index + 1;

                return (
                    <button
                        key={level}
                        type="button"
                        aria-pressed={energyBefore === level}
                        onClick={() => setEnergyBefore(level)}
                        className={`rounded-xl border px-1 py-3 text-center transition-all ${
                            energyBefore === level
                                ? 'border-teal-400 bg-teal-500/20 text-teal-300'
                                : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-teal-500'
                        }`}
                    >
                        <span className="block text-xl font-bold">
                            {level}
                        </span>

                        <span className="mt-1 block text-[10px]">
                            {label}
                        </span>
                    </button>
                );
            })}
        </div>

    </div>
)}
            <div className="flex items-center justify-between gap-3">

                <div className="text-3xl font-bold text-amber-400">
                    {workoutTime}
                </div>

                {!workoutStarted ? (
                    <button
                        type="button"
                        className="btn"
                        disabled={
                            !clientId ||
                            !dayId ||
                            loadingExercises ||
                            !workoutExercises.length ||
energyBefore === null
                        }
                        onClick={() => {
                        setFatigueAfter(null);
setShowFatigueCheck(false);
                            setStartedAt(new Date().toISOString());
                            setElapsedSeconds(0);
                            setWorkoutStarted(true);
                        }}
                    >
                        {t("Start Workout")}
                    </button>
                ) : !workoutFinished ? (
                    <div className="flex flex-wrap items-center gap-2">
    <button
        type="button"
        disabled={savingWorkout}
        onClick={cancelWorkout}
        className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
    >
        {t("Cancel Workout")}
    </button>

    <button
        type="button"
        className="btn"
        disabled={savingWorkout}
        onClick={() => setShowFatigueCheck(true)}
    >
        {savingWorkout
            ? t('Saving...')
            : t('Finish Workout')}
    </button>
</div>
                ) : (
                    <span className="text-green-400 font-bold">
                        ✓ {t('Workout Completed')}
                    </span>
                )}
            </div>
{workoutStarted && !workoutFinished && showFatigueCheck && (
    <div className="my-4 rounded-xl border border-slate-700 bg-slate-900 p-4">

        <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            {t("Post-Workout Check-in")}
        </p>

        <h3 className="mt-2 text-lg font-semibold text-slate-50">
            {t("How fatigued do you feel?")}
        </h3>

        <p className="mt-1 text-xs text-slate-400">
            {t("Rate your fatigue after this session.")}
        </p>

        <div className="mt-4 grid grid-cols-5 gap-2">
            {[
                t('Very low'),
                t('Low'),
                t('Moderate'),
                t('High'),
                t('Extreme')
            ].map((label, index) => {
                const level = index + 1;

                return (
                    <button
                        key={level}
                        type="button"
                        disabled={savingWorkout}
                        aria-pressed={fatigueAfter === level}
                        onClick={() => setFatigueAfter(level)}
                        className={`rounded-xl border px-1 py-3 text-center transition-all ${
                            fatigueAfter === level
                                ? 'border-teal-400 bg-teal-500/20 text-teal-300'
                                : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-teal-500'
                        }`}
                    >
                        <span className="block text-xl font-bold">
                            {level}
                        </span>

                        <span className="mt-1 block text-[10px]">
                            {label}
                        </span>
                    </button>
                );
            })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
            <button
                type="button"
                disabled={savingWorkout}
                onClick={() => setShowFatigueCheck(false)}
                className="rounded-lg border border-slate-700 px-4 py-3 text-sm text-slate-300"
            >
                {t("Back to Workout")}
            </button>

            <button
                type="button"
               disabled={
    savingWorkout ||
    energyBefore === null ||
    fatigueAfter === null
}
onClick={() => void saveWorkout()}
                className="btn flex-1"
            >
                {t("Save & Complete Workout")}
            </button>
        </div>

    </div>
)}
            <div className="grid grid-cols-3 gap-2">

                {[
                    [t('Volume'), `${liveVolume.toLocaleString(locale)} kg`],
                    [t('Total Reps'), String(liveReps)],
                    [t('Sets Done'), `${completed}/${sets.length}`]
                ].map(([label, value]) => (
                    <div
                        key={label}
                        className="bg-slate-800 rounded-xl p-3"
                    >
                        <p className="text-xs text-slate-400">
                            {label}
                        </p>

                        <p className="text-lg font-bold text-teal-400">
                            {value}
                        </p>
                    </div>
                ))}

            </div>

            <p className="text-sm text-slate-400">
                Workout progress: {progress}%
            </p>

            <div className="h-2 bg-slate-700 rounded-full">
                <div
                    className="h-2 bg-teal-400 rounded-full"
                    style={{ width: `${progress}%` }}
                />
            </div>
          {workoutStarted &&
    !workoutFinished &&
    !(focusMode && workoutExercises.length > 1) &&
    workoutExercises.length > 0 &&
    sets.length > 0 && (
    <div className="my-4 space-y-3">

        <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            {t("Smart Workout Navigation")}
        </p>

        {currentExercise ? (
            <>
                <div className="rounded-xl border border-teal-500/50 bg-slate-900 p-4">

                    <p className="text-xs font-semibold uppercase text-teal-400">
                        {t("Current Exercise")}
                    </p>

                    <h3 className="mt-2 text-xl font-bold text-slate-50">
                        {exerciseNames[currentExercise.exercise_id] || t('Exercise')}
                    </h3>

                    <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm text-slate-400">
                            {t('{done} of {total} sets completed', { done: currentExerciseCompleted, total: currentExerciseTotal })}
                        </span>

                        <span className="font-bold text-teal-400">
                            {currentExerciseProgress}%
                        </span>
                    </div>

                    <div className="mt-2 h-2 rounded-full bg-slate-700">
                        <div
                            className="h-2 rounded-full bg-teal-400 transition-all duration-300"
                            style={{
                                width: `${currentExerciseProgress}%`
                            }}
                        />
                    </div>

                </div>

                {nextExercise && (
                    <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">

                        <p className="text-xs font-semibold uppercase text-slate-400">
                            {t("Up Next")}
                        </p>

                        <div className="mt-2 flex items-center justify-between">

                            <div>
                                <h3 className="font-semibold text-slate-50">
                                    {exerciseNames[nextExercise.exercise_id] || t('Exercise')}
                                </h3>

                                <p className="mt-1 text-xs text-slate-400">
                                    {(setsByExercise[nextExercise.id] || []).filter(
                                        set => !set.completed || !validSet(set)
                                    ).length} {t('sets remaining')}
                                </p>
                            </div>

                            <span className="text-2xl text-teal-400">
                                →
                            </span>

                        </div>

                    </div>
                )}
            </>
        ) : (
            <div className="rounded-xl border border-teal-500/50 bg-teal-500/10 p-4">

                <h3 className="font-bold text-teal-400">
                    {t("All Exercises Completed")}
                </h3>

                <p className="mt-1 text-sm text-slate-300">
                    {t("You're ready to finish your workout.")}
                </p>

            </div>
        )}

    </div>
)}
            {(restEndAt !== null || restFinished) &&
                workoutStarted &&
                !workoutFinished && (
                    <div className="sticky top-2 z-40 bg-slate-900 border border-teal-500 rounded-2xl p-4 space-y-4 shadow-xl">

                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-teal-400">
                                    HC PERFORMANCE
                                </p>

                                <h3 className="font-bold text-lg">
                                    {t("Rest Timer")}
                                </h3>
                            </div>

                            <button
                                type="button"
                                className="btn2"
                                onClick={stopRest}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="text-center space-y-2">

                            <p className="text-xs text-slate-400">
                                {restFinished
                                    ? 'REST COMPLETE'
                                    : 'REST REMAINING'}
                            </p>

                            <div className="text-5xl font-bold text-teal-400">
                                {restTime}
                            </div>

                            <p className="font-bold">
                                {restExercise}
                            </p>

                            <p className="text-sm text-slate-400">
                                {restNextSet}
                            </p>

                            {restFinished && (
                                <p className="text-green-400 font-bold">
                                    ✓ {t('Ready to continue')}
                                </p>
                            )}

                        </div>

                        <div className="h-2 bg-slate-700 rounded-full">
                            <div
                                className="h-2 bg-teal-400 rounded-full transition-all"
                                style={{
                                    width: `${restProgress}%`
                                }}
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-2">

                            <button
                                type="button"
                                className="btn2"
                                disabled={restEndAt === null}
                                onClick={() => adjustRest(-15)}
                            >
                                −15 {t('sec')}
                            </button>

                            <button
                                type="button"
                                className="btn2"
                                disabled={restEndAt === null}
                                onClick={() => adjustRest(15)}
                            >
                                +15 {t('sec')}
                            </button>

                            <button
                                type="button"
                                className="btn"
                                onClick={stopRest}
                            >
                                {restFinished ? t('Continue') : t('Skip Rest')}
                            </button>

                        </div>

                    </div>
                )}
            {saveError && (
                <p className="text-red-400">
                    {saveError}
                </p>
            )}

            {loadError && (
                <p className="text-red-400">
                    {loadError}
                </p>
            )}

            {historyError && (
                <p className="text-yellow-400 text-sm">
                    History unavailable: {historyError}
                </p>
            )}

            {workoutFinished && (
                <div className="bg-slate-800 rounded-xl p-4 space-y-3">

                    <h3 className="font-bold text-green-400">
                        {t("Workout successfully saved")}
                    </h3>

                    <div className="space-y-4">

    <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            {t("HC Performance · Session Report")}
        </p>
        <InstagramLink coach />
    </div>

    <div className="grid grid-cols-2 gap-3">

        {[
            [t('Total Volume'), `${liveVolume.toLocaleString(locale)} kg`],
            [t('Duration'), workoutTime],
            [t('Total Reps'), liveReps],
            [t('Completed Sets'), completed]
        ].map(([label, value]) => (
            <div
                key={label}
                className="rounded-xl border border-slate-700 bg-slate-900 p-4"
            >
                <p className="text-xs text-slate-400">
                    {label}
                </p>

                <p className="mt-2 text-2xl font-bold text-slate-50">
                    {value}
                </p>
            </div>
        ))}

    </div>

    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">

        <h3 className="mb-3 text-sm font-semibold text-slate-50">
            {t("Session Feedback")}
        </h3>

        <div className="flex items-center justify-between py-2">
            <span className="text-sm text-slate-300">
                {t("Energy Before")}
            </span>

            <span className="font-bold text-teal-400">
                {energyBefore === null ? t('Not recorded') : `${energyBefore}/5`}
            </span>
        </div>

        <div className="flex items-center justify-between border-t border-slate-700 py-2">
            <span className="text-sm text-slate-300">
                {t("Fatigue After")}
            </span>

            <span className="font-bold text-amber-400">
                {fatigueAfter === null ? t('Not recorded') : `${fatigueAfter}/5`}
            </span>
        </div>

    </div>

</div>
<div className="mt-4 rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-4">

    <h3 className="text-lg font-bold text-teal-400">
        {t("Session Comparison")}
    </h3>

    {historyLoading ? (
        <p className="text-sm text-slate-400">
            {t("Loading session history...")}
        </p>
    ) : historyError ? (
        <p className="text-sm text-slate-400">
            {t("Session history unavailable.")}
        </p>
    ) : previousSession ? (
        <>
            <p className="text-xs text-slate-400">
                {t("Compared to your previous session")}
            </p>

            {!comparisonEquivalent && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
                    {t('These sessions are not directly comparable: the exercises or number of completed sets differ. Percent changes reflect the amount of work done, not strength gains.')}
                </p>
            )}

            <div className="grid grid-cols-2 gap-3">

                {[
                    [t('Previous Volume'), `${previousVolume.toLocaleString(locale)} kg`],
                    [t('Current Volume'), `${liveVolume.toLocaleString(locale)} kg`],
                    [t('Previous Reps'), previousReps],
                    [t('Current Reps'), liveReps],
                    [t('Previous Sets'), previousSetCount],
                    [t('Current Sets'), completed]
                ].map(([label, value], index) => (
                    <div
                        key={String(label)}
                        className="rounded-lg bg-slate-800 p-3"
                    >
                        <p className="text-xs text-slate-400">
                            {label}
                        </p>

                        <p className={`text-lg font-bold ${
                            index % 2 === 1
                                ? 'text-teal-400'
                                : 'text-slate-200'
                        }`}>
                            {value}
                        </p>
                    </div>
                ))}

            </div>

            <div className="border-t border-slate-700 pt-3 space-y-3">

                {[
                    { label: t('Volume Change'), value: volumeChange },
                    { label: t('Reps Change'), value: repsChange }
                ].map(({ label, value }) => (
                    <div
                        key={label}
                        className="flex items-center justify-between"
                    >
                        <span className="text-sm text-slate-400">
                            {label}
                        </span>

                        <span className={`font-bold ${
                            value === null || value === 0
                                ? 'text-slate-400'
                                : value > 0
                                    ? 'text-teal-400'
                                    : 'text-amber-400'
                        }`}>
                            {value === null
                                ? t('N/A')
                                : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`
                            }
                        </span>
                    </div>
                ))}

            </div>
        </>
    ) : (
        <p className="text-sm text-slate-400">
            {t("No previous session available.")}{' '}
            {t("Complete another workout to compare your performance.")}
        </p>
    )}

</div>
{newPersonalRecords.length > 0 && (
  <div className="rounded-xl border border-amber-500/40 bg-slate-900 p-4 space-y-4">

    <div>
      <h3 className="text-lg font-bold text-amber-400">
        🏆 {t('Personal Records')}
      </h3>

      <p className="text-sm text-slate-400">
        {newPersonalRecords.length} new personal record(s)
        achieved this session.
      </p>
    </div>

    {newPersonalRecords.map(record => (
      <div
        key={record.exerciseId}
        className="rounded-xl bg-slate-800 p-4 space-y-3"
      >
        <p className="font-bold text-slate-50">
          {record.name}
        </p>

        <div className="grid grid-cols-2 gap-3">

          <div className="rounded-lg bg-slate-900 p-3">
            <p className="text-xs text-slate-400">
              {t("Previous Record")}
            </p>
            <p className="text-lg font-bold">
              {record.previousBest} kg
            </p>
          </div>

          <div className="rounded-lg bg-slate-900 p-3">
            <p className="text-xs text-slate-400">
              {t("New Record")}
            </p>
            <p className="text-lg font-bold text-amber-400">
              {record.currentBest} kg
            </p>
          </div>

        </div>

        <div className="flex justify-between text-sm font-bold text-teal-400">
          <span>
            +{Number(record.improvement.toFixed(2))} kg
          </span>

          {record.percentage !== null && (
            <span>
              +{record.percentage.toFixed(1)}%
            </span>
          )}
        </div>

      </div>
    ))}

  </div>
)}
                    <button
                        type="button"
                        className="btn w-full"
                        onClick={resetWorkout}
                    >
                        {t("Start New Workout")}
                    </button>

                </div>
            )}

            {workoutStarted ? (
                <p className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm text-slate-300">
                    📋 <span className="font-semibold text-slate-100">{programs.find(p => p.id === programId)?.name || t('Program')}</span>
                    {' · '}{days.find(d => d.id === dayId)?.title || t('Workout')}
                </p>
            ) : (
            <div className="bg-slate-800 rounded-xl p-4 space-y-3">

                <label className="label">
                    {t("Training program")}
                </label>

                <select
                    value={programId}
                    disabled={workoutStarted || savingWorkout}
                    onChange={e => {
                        setDayId('');
                        setWorkoutExercises([]);
                        setProgramId(e.target.value);
                    }}
                >
                    {programs.map(p => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </select>

                <label className="label">
                    {t("Workout day")}
                </label>

                <select
                    value={dayId}
                    disabled={workoutStarted || savingWorkout}
                    onChange={e => {
                        setWorkoutExercises([]);
                        setDayId(e.target.value);
                    }}
                >
                    {days.map(d => (
                        <option key={d.id} value={d.id}>
                            {d.title}
                        </option>
                    ))}
                </select>

            </div>
            )}

            {loadingExercises && (
                <p className="text-sm text-slate-400">
                    {t("Loading exercises...")}
                </p>
            )}

            {workoutExercises.length > 1 && (
                <div ref={focusTop} className="scroll-mt-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <button type="button" onClick={toggleFocus} aria-pressed={focusMode}
                            className={`rounded-full border px-3 py-1.5 text-sm ${focusMode ? 'border-teal-400 bg-teal-400/15 text-teal-200' : 'border-slate-600 text-slate-300'}`}>
                            {focusMode ? '◉' : '○'} {t('One exercise at a time')}
                        </button>
                        {focusMode && <span className="text-sm text-slate-400">{t('{done} of {total} exercises done', { done: workoutExercises.filter(x => exerciseDone(x.id)).length, total: workoutExercises.length })}</span>}
                    </div>
                    {focusMode && (
                        <div className="space-y-1.5">
                            <p className="text-xs text-slate-400">{t('Tap any exercise to open it. You can do them in any order.')}</p>
                            <div className="grid gap-1.5 sm:grid-cols-2">
                                {workoutExercises.map((x, i) => {
                                    const rows = setsByExercise[x.id] || [];
                                    const doneSets = rows.filter(r => r.completed && validSet(r)).length;
                                    const done = exerciseDone(x.id);
                                    const active = i === Math.min(focusIndex, Math.max(0, workoutExercises.length - 1));
                                    return (
                                        <button key={x.id} type="button" onClick={() => goToExercise(i)} aria-current={active ? 'true' : undefined}
                                            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start text-sm ${active ? 'border-teal-400 bg-teal-400/15 text-teal-100' : done ? 'border-green-500/30 bg-green-500/10 text-green-200' : 'border-slate-700 bg-slate-800/60 text-slate-200'}`}>
                                            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? 'bg-teal-400 text-slate-950' : done ? 'bg-green-500/30 text-green-200' : 'bg-slate-700 text-slate-300'}`}>
                                                {done ? '✓' : (ssLabels[x.id] || i + 1)}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate font-semibold">{exerciseNames[x.exercise_id] || t('Exercise')}</span>
                                            <span className="shrink-0 text-xs text-slate-400">{doneSets}/{rows.length}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {workoutExercises.map((item, exerciseIndex) => {
                if (focusMode && workoutExercises.length > 1 && exerciseIndex !== Math.min(focusIndex, Math.max(0, workoutExercises.length - 1))) return null;

                const exerciseSets = setsByExercise[item.id] || [];

                const previous = getPreviousSets(item.exercise_id);

                const record = getPersonalRecord(item.exercise_id);

                const bestPrevious = previous.length
                    ? Math.max(...previous.map(row => row.weight_kg))
                    : null;

                // Next-load suggestion from the last session (double progression).
                const suggestion = suggestNextLoad(previous, String(item.reps), exerciseGroups[item.exercise_id] || '');
                const suggestedKg = suggestion ? (suggestion.kind === 'keep' ? suggestion.weight : suggestion.to) : null;

                const currentCompleted = exerciseSets.filter(
                    set => set.completed && validSet(set)
                );

                const currentBest = currentCompleted.length
                    ? Math.max(
                        ...currentCompleted.map(set => Number(set.weight))
                    )
                    : null;

                const newRecord =
                    !historyLoading &&
                    !historyError &&
                    record !== null &&
                    currentBest !== null &&
                    currentBest > record;

                return (
                    <details
                        key={`${item.id}:${focusMode ? 'focus' : 'list'}`}
                        open={focusMode || exerciseIndex === 0}
                        className="bg-slate-800 rounded-xl p-4"
                    >

                        <summary className="cursor-pointer font-bold text-lg">

                            {ssLabels[item.id] || exerciseIndex + 1} ·{' '}
                            {exerciseNames[item.exercise_id] || t('Exercise')}

                        </summary>

                        <div className="space-y-4 mt-4">

                            {(() => {
                                const original = originalExercise(item.id);
                                const swapped = !!swaps[item.id];
                                const started = exerciseSets.some(set => set.completed);
                                if (workoutFinished) return swapped
                                    ? <p className="text-xs text-amber-300">🔄 {t('Instead of {name}', { name: exerciseNames[original] || t('Exercise') })}</p>
                                    : null;
                                const group = exerciseGroups[original];
                                const suggested = Array.from(new Set([
                                    ...(variations[original] || []),
                                    ...Object.keys(exerciseGroups).filter(id => group && exerciseGroups[id] === group)
                                ])).filter(id => id !== original && id !== item.exercise_id && exerciseNames[id]);
                                const search = swapSearch.trim().toLowerCase();
                                const options = (search
                                    ? Object.keys(exerciseNames).filter(id => id !== item.exercise_id && exerciseNames[id].toLowerCase().includes(search))
                                    : suggested
                                ).sort((a, b) => Number((variations[original] || []).includes(b)) - Number((variations[original] || []).includes(a)) || exerciseNames[a].localeCompare(exerciseNames[b])).slice(0, 8);
                                return <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {swapped && <span className="text-xs text-amber-300">🔄 {t('Instead of {name}', { name: exerciseNames[original] || t('Exercise') })}</span>}
                                        <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-200 hover:border-teal-400 disabled:opacity-40"
                                            disabled={started}
                                            title={started ? t('Already started: finish this exercise or swap before the first set.') : undefined}
                                            onClick={() => { setSwapSearch(''); setSwapOpen(swapOpen === item.id ? '' : item.id); }}>
                                            🔄 {t('Swap exercise')}
                                        </button>
                                        {swapped && !started && <button type="button" className="text-xs text-slate-400 underline"
                                            onClick={() => { setSwaps(old => { const next = { ...old }; delete next[item.id]; return next; }); setSwapOpen(''); }}>
                                            {t('Back to original')}
                                        </button>}
                                    </div>
                                    {swapOpen === item.id && !started && <div className="space-y-2 rounded-xl border border-teal-500/40 bg-slate-900 p-3">
                                        <p className="text-sm font-semibold">{t('Machine busy? Pick another exercise for today.')}</p>
                                        <input placeholder={t('Search exercises...')} value={swapSearch} onChange={e => setSwapSearch(e.target.value)} />
                                        {!options.length && <p className="muted text-sm">{t('No similar exercises found. Try the search.')}</p>}
                                        <div className="grid gap-1.5 sm:grid-cols-2">
                                            {options.map(id => <button key={id} type="button"
                                                className="rounded-lg bg-slate-800 px-3 py-2 text-start text-sm hover:bg-slate-700"
                                                onClick={() => { setSwaps(old => ({ ...old, [item.id]: id })); setSwapOpen(''); }}>
                                                {exerciseNames[id]}
                                                {(variations[original] || []).includes(id) && <span className="ms-2 text-xs text-teal-300">★ {t('Similar')}</span>}
                                            </button>)}
                                        </div>
                                        <p className="text-xs text-slate-500">{t('Only for today. The program stays the same.')}</p>
                                    </div>}
                                </div>;
                            })()}

                            <ExerciseMedia exerciseId={item.exercise_id} clientId={clientId} inline canUpload={coachMode && !workoutFinished} />

                            <p className="text-sm text-slate-400">
                                {t('{sets} prescribed sets × {reps} reps', { sets: item.sets, reps: item.reps })}
                                {' · '}
                                {t('{seconds}s rest', { seconds: item.rest_seconds })}
                            </p>

                            {!!item.load_pct && <PrescribedLoad pct={Number(item.load_pct)} sets={history.filter(row => row.exercise_id === item.exercise_id)} />}
                            <LoadPercent key={item.id} sets={history.filter(row => row.exercise_id === item.exercise_id)} reps={item.reps} prescribedPct={item.load_pct ? Number(item.load_pct) : null}
                                onUse={locked ? undefined : weight => setSetsByExercise(previous => ({
                                    ...previous,
                                    [item.id]: (previous[item.id] || []).map(set => set.completed ? set : { ...set, weight: String(weight) })
                                }))} />

                            {ssLabels[item.id] && (
                                <p className="rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-2 text-sm text-teal-200">
                                    🔗 {t('Superset {letter}', { letter: item.superset_group || '' })}: {supersetMembers(workoutExercises, item).map(x => `${ssLabels[x.id]} ${exerciseNames[x.exercise_id] || t('Exercise')}`).join(' → ')}
                                    <span className="block text-xs text-teal-300/80">{t('Do one set of each, back to back. Rest after the last one.')}</span>
                                </p>
                            )}

                            {item.instructions && (
                                <p className="text-sm">
                                    {item.instructions}
                                </p>
                            )}

                            {coachMode && !workoutFinished && (
                                editingItem === item.id
                                    ? programEditor
                                    : <button type="button" className="text-sm text-amber-300 underline" onClick={() => openEditor(item)}>
                                        {t('Edit or remove exercise')}
                                    </button>
                            )}

                            {(() => {
                                const trend = loadTrend(item.exercise_id);
                                if (historyLoading || trend.length < 2) return null;
                                const max = Math.max(...trend.map(p => p.best), 1);
                                const min = Math.min(...trend.map(p => p.best));
                                const change = trend[trend.length - 1].best - trend[0].best;
                                return (
                                    <div className="bg-slate-900 rounded-xl p-3">
                                        <div className="flex justify-between items-baseline">
                                            <p className="text-xs text-slate-400">{t('Load progression · last {count} sessions', { count: trend.length })}</p>
                                            <p className={`text-sm font-bold ${change > 0 ? 'text-teal-400' : change < 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                                                {change > 0 ? '+' : ''}{Number(change.toFixed(2))} kg
                                            </p>
                                        </div>
                                        <div className="mt-2 flex items-end gap-1 h-16">
                                            {trend.map((p, i) => {
                                                const height = max === min ? 60 : 20 + ((p.best - min) / (max - min)) * 80;
                                                return (
                                                    <div key={i} className="flex-1 flex flex-col items-center justify-end h-full" title={`${new Date(p.date).toLocaleDateString(locale)}: ${p.best} kg`}>
                                                        <span className="text-[10px] text-slate-400">{p.best}</span>
                                                        <div className={`w-full rounded-t ${i === trend.length - 1 ? 'bg-teal-400' : 'bg-teal-400/40'}`} style={{ height: `${height}%` }} />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })()}

                            <div className="grid grid-cols-2 gap-2">

                                <div className="bg-slate-900 rounded-xl p-3">
                                    <p className="text-xs text-slate-400">
                                        {t("Last Session — Best Set")}
                                    </p>

                                    <p className="text-xl font-bold text-teal-400">
                                        {historyLoading
                                            ? '...'
                                            : bestPrevious === null
                                                ? '—'
                                                : `${bestPrevious} kg`}
                                    </p>
                                </div>

                                <div className="bg-slate-900 rounded-xl p-3">
                                    <p className="text-xs text-slate-400">
                                        {t("Personal Record")}
                                    </p>

                                    <p className="text-xl font-bold text-amber-400">
                                        {historyLoading
                                            ? '...'
                                            : record === null
                                                ? '—'
                                                : `${record} kg`}
                                    </p>
                                </div>

                            </div>

                            {newRecord && (
                                <div className="bg-amber-500/10 border border-amber-500 rounded-xl p-3">

                                    <p className="text-amber-400 font-bold">
                                        {t("New Personal Record!")}
                                    </p>

                                    <p className="text-sm">
                                        {currentBest} kg
                                        {workoutFinished
                                            ? ` — ${t('saved')}`
                                            : ` — ${t('pending workout save')}`}
                                    </p>

                                </div>
                            )}

                            {!historyLoading &&
                                !historyError &&
                                bestPrevious !== null && (
                                    <div className="bg-slate-900 rounded-xl p-3">

                                        <p className="text-sm font-bold text-teal-400">
                                            {t("Smart Progression")}
                                        </p>

                                        {suggestion ? <>
                                            <p className="mt-1 text-base font-semibold" dir="auto">
                                                {suggestion.kind === 'increase'
                                                    ? <>⬆️ {t('Go up to {kg} kg today', { kg: suggestion.to })}</>
                                                    : suggestion.kind === 'decrease'
                                                        ? <>⬇️ {t('Try {kg} kg today', { kg: suggestion.to })}</>
                                                        : <>➡️ {t('Keep {kg} kg today', { kg: suggestion.weight })}</>}
                                            </p>
                                            <p className="text-sm text-slate-300 mt-1">
                                                {suggestion.kind === 'increase'
                                                    ? t('Last time you did {reps} reps on every set with {kg} kg. Time to go up a little.', { reps: suggestion.reps, kg: suggestion.from })
                                                    : suggestion.kind === 'decrease'
                                                        ? t('Last time {kg} kg was too heavy for the target ({min}+ reps). A little less weight with good technique gives better results.', { kg: suggestion.from, min: suggestion.min })
                                                        : t('Aim for {reps} reps on every set. When you get there, the weight goes up.', { reps: suggestion.target })}
                                            </p>
                                            {!locked && suggestedKg !== null && exerciseSets.some(set => !set.completed && set.weight !== String(suggestedKg)) && (
                                                <button type="button" className="btn2 mt-2 text-sm"
                                                    onClick={() => exerciseSets.forEach((set, i) => { if (!set.completed) updateSet(item.id, i, { weight: String(suggestedKg) }); })}>
                                                    {t('Use {kg} kg', { kg: suggestedKg })}
                                                </button>
                                            )}
                                            <p className="mt-2 text-xs text-slate-500">{t('Only if the technique stays good. Your coach can always adjust.')}</p>
                                        </> : <p className="text-sm text-slate-300 mt-1">
                                            {t('Use your previous session as a reference. Increase weight only if all target reps are completed with good technique and your coach approves.')}
                                        </p>}

                                    </div>
                                )}

                            {previous.length > 0 && (
                                <details className="bg-slate-900 rounded-xl p-3">

                                    <summary className="cursor-pointer text-sm font-bold">
                                        {t("Previous Session")}
                                    </summary>

                                    <div className="space-y-2 mt-3">

                                        {previous.map((row, index) => (
                                            <div
                                                key={index}
                                                className="flex justify-between text-sm"
                                            >
                                                <span>
                                                    {row.set_number === null
                                                        ? t('Recorded set')
                                                        : t('Set {n}', { n: row.set_number })}
                                                </span>

                                                <span>
                                                    {row.weight_kg} kg × {row.reps} {t('reps')}
                                                </span>
                                            </div>
                                        ))}

                                    </div>

                                </details>
                            )}

                            <fieldset disabled={locked} className="space-y-3">


                                {exerciseSets.map((set, index) => {

                                    const previousSet = previous.find(
                                        row => row.set_number === index + 1
                                    );

                                    return (
                                        <div
                                            key={index}
                                            className={`rounded-xl p-2.5 ${set.completed ? 'border border-teal-500/50 bg-teal-500/10' : 'bg-slate-900'}`}
                                        >
                                            <div className="mb-1.5 flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-200">{t('Set {n}', { n: index + 1 })}</span>
                                                <span className="text-slate-400">{t('Previous')}: <span dir="ltr">{previousSet ? `${previousSet.weight_kg} kg × ${previousSet.reps}` : '—'}</span></span>
                                            </div>
                                            <div className="grid grid-cols-[1fr_1fr_52px] items-end gap-2">
                                                <Stepper label={t('Reps')} value={set.reps} step={1} integer
                                                    onChange={v => updateSet(item.id, index, { reps: v, completed: false })} />
                                                <Stepper label="kg" value={set.weight} step={2.5}
                                                    onChange={v => updateSet(item.id, index, { weight: v, completed: false })} />
                                                <button
                                                    type="button"
                                                    disabled={!workoutStarted}
                                                    aria-label={t('Done')}
                                                    className={
                                                        set.completed
                                                            ? 'h-[46px] w-[52px] rounded-xl bg-teal-400 text-xl font-bold text-slate-950'
                                                            : 'h-[46px] w-[52px] rounded-xl border-2 border-slate-500 text-xl text-slate-300'
                                                    }
                                                    onClick={() => {
                                                        if (!set.completed && !validSet(set)) {
                                                            alert(t('Enter valid weight and reps first.'));
                                                            return;
                                                        }

                                                        updateSet(item.id, index, {
                                                            completed: !set.completed
                                                        });

                                                        if (!set.completed) {
                                                            // Carry this set's numbers to the next empty set
                                                            const nextSet = exerciseSets[index + 1];
                                                            if (nextSet && !nextSet.completed && nextSet.weight.trim() === '') {
                                                                updateSet(item.id, index + 1, { weight: set.weight, reps: nextSet.reps.trim() ? nextSet.reps : set.reps });
                                                            }

                                                            // Celebrate a new all-time best for this exercise
                                                            const weight = Number(set.weight);
                                                            if (!historyLoading && !historyError && record !== null && weight > record && (currentBest === null || weight > currentBest)) {
                                                                setPrToast({ name: exerciseNames[item.exercise_id] || t('Exercise'), weight, previous: record });
                                                                try { navigator.vibrate?.([80, 40, 160]); } catch { /* not supported */ }
                                                            }

                                                            const members = supersetMembers(workoutExercises, item);
                                                            const pos = members.findIndex(x => x.id === item.id);
                                                            if (members.length > 1 && pos < members.length - 1) {
                                                                // Superset: go straight to the next exercise of the group, no rest.
                                                                stopRest();
                                                                if (focusMode) goToExercise(workoutExercises.findIndex(x => x.id === members[pos + 1].id));
                                                            } else if (members.length > 1) {
                                                                // Last exercise of the superset: rest, then back to the first one.
                                                                const first = members[0];
                                                                const roundLeft = (setsByExercise[first.id] || []).some(s => !s.completed);
                                                                startRest(
                                                                    item.rest_seconds,
                                                                    t('Superset {letter}', { letter: item.superset_group || '' }),
                                                                    roundLeft
                                                                        ? t('Next: {name}', { name: exerciseNames[first.exercise_id] || t('Exercise') })
                                                                        : t('Exercise recovery')
                                                                );
                                                                if (focusMode && roundLeft) goToExercise(workoutExercises.findIndex(x => x.id === first.id));
                                                            } else {
                                                                startRest(
                                                                    item.rest_seconds,
                                                                    exerciseNames[item.exercise_id] || t('Exercise'),
                                                                    index + 1 < exerciseSets.length
                                                                        ? t('Next: Set {n} of {total}', { n: index + 2, total: exerciseSets.length })
                                                                        : t('Exercise recovery')
                                                                );
                                                            }
                                                        }
                                                    }}
                                                >
                                                    ✓
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}

                                <div className="flex flex-wrap gap-2">

                                    <button
                                        type="button"
                                        className="btn2"
                                        onClick={() => addSet(item.id)}
                                    >
                                        + {t('Add Set')}
                                    </button>

                                    <button
                                        type="button"
                                        className="btn2"
                                        disabled={
                                            exerciseSets.length <= 1 ||
                                            exerciseSets[exerciseSets.length - 1]?.completed
                                        }
                                        onClick={() => removeSet(item.id)}
                                    >
                                        − {t('Remove Set')}
                                    </button>

                                </div>

                                <button
                                    type="button"
                                    className="btn2 w-full"
                                    disabled={!workoutStarted}
                                    onClick={() => {
                                        if (exerciseSets.some(set => !validSet(set))) {
                                            alert(t('Enter valid weights and reps for every set.'));
                                            return;
                                        }

                                        setSetsByExercise(previous => ({
                                            ...previous,
                                            [item.id]: (previous[item.id] || []).map(
                                                set => ({
                                                    ...set,
                                                    completed: true
                                                })
                                            )
                                        }));
                                    }}
                                >
                                    ✓ {t('Complete All')}
                                </button>

                            </fieldset>

                            <p className="text-sm text-slate-400">
                                {t('{done} of {total} sets completed', { done: currentCompleted.length, total: exerciseSets.length })}
                            </p>

                            {focusMode && workoutExercises.length > 1 && (
                                <div className="flex gap-2">
                                    <button type="button" className="btn2" onClick={() => requestAnimationFrame(() => focusTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}>
                                        ☰ {t('All exercises')}
                                    </button>
                                    {(() => {
                                        const order = [...workoutExercises.slice(exerciseIndex + 1), ...workoutExercises.slice(0, exerciseIndex)];
                                        const next = order.find(x => !exerciseDone(x.id));
                                        if (!next) return null;
                                        return (
                                            <button type="button"
                                                className={`flex-1 ${currentCompleted.length === exerciseSets.length && exerciseSets.length > 0 ? 'btn' : 'btn2'}`}
                                                onClick={() => goToExercise(workoutExercises.findIndex(x => x.id === next.id))}>
                                                {t('Next exercise')}: {exerciseNames[next.exercise_id] || t('Exercise')} <span className="inline-block rtl:rotate-180">›</span>
                                            </button>
                                        );
                                    })()}
                                </div>
                            )}

                        </div>

                    </details>
                );
            })}

            {coachMode && dayId && !workoutFinished && !loadingExercises && (
                addingExercise
                    ? programEditor
                    : <button type="button" className="btn2 w-full" onClick={() => openEditor(null)}>+ {t('Add exercise to this workout')}</button>
            )}
            {coachMode && programMessage && <p role="status" className="text-sm text-amber-200">{programMessage}</p>}

        </section>
    );
}