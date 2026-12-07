'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import WorkoutBuilder from './WorkoutBuilder';
import ExerciseLibrary from './ExerciseLibrary';
import ProgressAnalytics from './ProgressAnalytics';
import SmartWorkoutLog from './SmartWorkoutLog';
import CoachIntelligence from './CoachIntelligence';
import ClientManager from './ClientManager';
import JoinCoach from './JoinCoach';
import WorkoutLibrary from './WorkoutLibrary';
import InstallPrompt from './InstallPrompt';
import TrainingCalendar, { TodayWorkout } from './TrainingCalendar';

type Role = 'trainer' | 'student';
type Profile = { id: string; full_name: string; role: Role };
type Student = { id: string; full_name: string };
type Program = { id: string; name: string; client_id: string };
type Note = { id: string; content: string; visibility: string; author_id: string; created_at: string };

export default function Dashboard({ expected }: { expected: Role }) {
    const router = useRouter();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [students, setStudents] = useState<Student[]>([]);
    const [programs, setPrograms] = useState<Program[]>([]);
    const [notes, setNotes] = useState<Note[]>([]);
    const [clientId, setClientId] = useState('');
    const [programName, setProgramName] = useState('');
    const [note, setNote] = useState('');
    const [privateNote, setPrivateNote] = useState(false);
    const [exercises, setExercises] = useState<{ id: string; name: string }[]>([]);
    const [tab, setTab] = useState('Overview');
    const [hasCoach, setHasCoach] = useState(true);
    // Workout chosen from the calendar ("Start workout"); opens it pre-selected.
    const [startTarget, setStartTarget] = useState<{ programId: string; dayId: string } | null>(null);

    async function load() {
        try {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) { router.replace('/login'); return; }

            const { data: p, error: e } = await db.from('profiles').select('id,full_name,role').eq('id', user.id).single();
            if (e) throw e;
            if (p.role !== expected) { router.replace(p.role === 'trainer' ? '/trainer' : '/student'); return; }
            setProfile(p);

            const [ps, ex] = await Promise.all([
                db.from('programs').select('id,name,client_id').order('created_at', { ascending: false }),
                db.from('exercises').select('id,name').order('name').limit(1000)
            ]);
            if (ps.error) throw ps.error;
            if (ex.error) throw ex.error;
            setPrograms(ps.data || []);
            setExercises(ex.data || []);

            if (expected === 'trainer') {
                const { data: links, error: le } = await db.from('trainer_clients').select('client_id').eq('trainer_id', user.id).eq('status', 'active');
                if (le) throw le;
                const ids = (links || []).map(x => x.client_id);
                let people: Student[] = [];
                if (ids.length) {
                    const { data, error: pe } = await db.from('profiles').select('id,full_name').in('id', ids).order('full_name');
                    if (pe) throw pe;
                    people = data || [];
                }
                setStudents(people);
                setClientId(old => people.some(s => s.id === old) ? old : people[0]?.id || '');
            } else {
                setClientId(user.id);
                const { count, error: ce } = await db.from('trainer_clients').select('trainer_id', { count: 'exact', head: true }).eq('client_id', user.id).eq('status', 'active');
                if (ce) throw ce;
                setHasCoach((count ?? 0) > 0);
            }
        } catch (e) {
            setError((e as { message?: string } | null)?.message || 'Unable to load dashboard');
        } finally {
            setLoading(false);
        }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, []);

    async function loadNotes() {
        if (!clientId) return;
        const { data, error } = await supabase().from('coaching_notes').select('id,content,visibility,author_id,created_at').eq('client_id', clientId).order('created_at', { ascending: false }).limit(30);
        if (error) setError(error.message); else setNotes(data || []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void loadNotes(); }, [clientId]);

    async function saveNote() {
        if (!profile || !clientId || !note.trim()) return;
        const { error } = await supabase().from('coaching_notes').insert({
            client_id: clientId,
            author_id: profile.id,
            content: note.trim(),
            visibility: expected === 'trainer' && privateNote ? 'coach_private' : 'shared'
        });
        if (error) setError(error.message); else { setNote(''); void loadNotes(); }
    }

    async function createProgram() {
        if (!profile || !clientId || !programName.trim()) return;
        const { error } = await supabase().from('programs').insert({ trainer_id: profile.id, client_id: clientId, name: programName.trim() });
        if (error) setError(error.message); else { setProgramName(''); void load(); }
    }

    async function signOut() { await supabase().auth.signOut(); router.replace('/login'); }

    if (loading) return <main className="p-8">Loading secure dashboard...</main>;
    if (!profile) return <main className="p-8">{error || 'Redirecting...'}</main>;

    const isTrainer = expected === 'trainer';
    const tabs = isTrainer
        ? ['Overview', 'Train Client', 'Calendar', 'Clients', 'Programs', 'Workout Library', 'Exercise Library', 'Notes', 'Nutrition', 'InBody', 'Analytics']
        : ['Overview', 'Calendar', 'Workout Log', 'My Workouts', 'Notes', 'Nutrition', 'InBody', 'Analytics'];
    const startWorkout = (programId: string, dayId: string) => {
        setStartTarget({ programId, dayId });
        setTab(isTrainer ? 'Train Client' : 'Workout Log');
    };
    const clientPrograms = isTrainer ? programs.filter(p => p.client_id === clientId) : programs;
    const clientSelect = isTrainer && students.length > 0 && (
        <div>
            <label className="label">Client</label>
            <select value={clientId} onChange={e => setClientId(e.target.value)}>
                {students.map(s => <option key={s.id} value={s.id}>{s.full_name || 'Unnamed client'}</option>)}
            </select>
        </div>
    );

    return <main className="max-w-6xl mx-auto p-4 md:p-9">
        <header className="flex justify-between gap-3 items-start mb-6">
            <div>
                <p className="text-mint text-xs tracking-widest">HC PERFORMANCE</p>
                <h1 className="text-2xl md:text-3xl font-bold mt-2">{isTrainer ? 'Coach Dashboard' : 'Athlete Dashboard'}</h1>
                <p className="muted text-sm mt-2">Welcome, {profile.full_name}</p>
            </div>
            <button className="btn2" onClick={signOut}>Sign out</button>
        </header>

        <InstallPrompt />

        <nav className="flex gap-2 mb-6 overflow-x-auto pb-2 -mx-1 px-1">
            {tabs.map(t => <button key={t} onClick={() => setTab(t)} className={`${tab === t ? 'btn' : 'btn2'} whitespace-nowrap`}>{t}</button>)}
        </nav>

        {error && <div role="status" className="card text-amber-200 mb-5">{error}<button className="ml-3 underline" onClick={() => setError('')}>Dismiss</button></div>}

        {tab === 'Overview' && (isTrainer
            ? <CoachIntelligence students={students} onOpenClient={id => { setClientId(id); setTab('Analytics'); }} />
            : <div className="space-y-4">
            <JoinCoach hasCoach={hasCoach} onJoined={() => void load()} />
            <TodayWorkout clientId={profile.id} onStart={startWorkout} onOpenCalendar={() => setTab('Calendar')} />
            <div className="grid md:grid-cols-3 gap-4">
                <button className="card text-left" onClick={() => setTab('Workout Log')}><h2 className="text-xl font-bold">Start training</h2><p className="muted mt-3">Open today&apos;s workout and log every set.</p></button>
                <button className="card text-left" onClick={() => setTab('Analytics')}><h2 className="text-xl font-bold">My progress</h2><p className="muted mt-3">Volume, records and workout history.</p></button>
                <button className="card text-left" onClick={() => setTab('Notes')}><h2 className="text-xl font-bold">Coach notes</h2><p className="muted mt-3">Feedback and guidance from your coach.</p></button>
            </div>
            </div>)}

        {isTrainer && tab === 'Exercise Library' && <ExerciseLibrary />}

        {tab === 'Calendar' && <div className="space-y-4">
            {isTrainer && <div className="card">{clientSelect || <p className="muted">No clients yet. Add one in the Clients tab.</p>}</div>}
            {(isTrainer ? clientId : profile.id) && <TrainingCalendar
                key={isTrainer ? clientId : profile.id}
                clientId={isTrainer ? clientId : profile.id}
                isTrainer={isTrainer}
                programs={clientPrograms}
                onStart={startWorkout}
            />}
        </div>}

        {isTrainer && tab === 'Train Client' && <div className="space-y-4">
            <div className="card space-y-2">
                {clientSelect || <p className="muted">No clients yet. Add one in the Clients tab.</p>}
                <p className="text-xs text-slate-500">Run the session on this device and log loads for the client. Each client keeps their own in-progress workout, so you can switch between clients.</p>
            </div>
            {clientId && (clientPrograms.length
                ? <SmartWorkoutLog
                    key={`${clientId}:${startTarget?.dayId || ''}`}
                    clientId={clientId}
                    programs={clientPrograms}
                    coachMode
                    clientName={students.find(s => s.id === clientId)?.full_name || ''}
                    initialProgramId={startTarget?.programId}
                    initialDayId={startTarget?.dayId}
                />
                : <section className="card space-y-3">
                    <h2 className="text-xl font-bold">No program for this client</h2>
                    <p className="muted">Assign a program first.</p>
                    <div className="flex flex-wrap gap-2">
                        <button className="btn" onClick={() => setTab('Workout Library')}>Open Workout Library</button>
                        <button className="btn2" onClick={() => setTab('Programs')}>Build a program</button>
                    </div>
                </section>)}
        </div>}

        {isTrainer && tab === 'Workout Library' && <WorkoutLibrary
            students={students}
            exercises={exercises}
            initialClientId={clientId}
            onApplied={id => { setClientId(id); setTab('Programs'); void load(); }}
        />}

        {isTrainer && tab === 'Clients' && <ClientManager
            onChanged={() => void load()}
            onOpenClient={id => { setClientId(id); setTab('Analytics'); }}
        />}

        {(tab === 'Programs' || tab === 'My Workouts') && <section className="card space-y-4">
            <h2 className="text-xl font-bold">Training programs</h2>
            {isTrainer && <div className="grid md:grid-cols-3 gap-3 items-end">
                {clientSelect}
                <div><label className="label">New program</label><input placeholder="Program name" value={programName} onChange={e => setProgramName(e.target.value)} /></div>
                <button className="btn" onClick={createProgram} disabled={!clientId || !programName.trim()}>Create program</button>
            </div>}
            {clientPrograms.length
                ? clientPrograms.map(p => <div key={p.id} className="bg-slate-800 rounded-xl p-3">{p.name}</div>)
                : <p className="muted">No programs assigned.</p>}
            <WorkoutBuilder trainer={isTrainer} programs={programs} clientId={clientId} exercises={exercises} />
        </section>}

        {tab === 'Workout Log' && !isTrainer && (programs.length
            ? <SmartWorkoutLog
                key={startTarget?.dayId || 'default'}
                clientId={profile.id}
                programs={programs}
                initialProgramId={startTarget?.programId}
                initialDayId={startTarget?.dayId}
            />
            : <section className="card"><h2 className="text-xl font-bold">No program yet</h2><p className="muted mt-2">Your coach has not assigned a training program yet.</p></section>)}

        {tab === 'Notes' && <section className="card space-y-4">
            <h2 className="text-xl font-bold">Coaching notes</h2>
            {clientSelect}
            <textarea placeholder="Write feedback or coaching guidance..." value={note} onChange={e => setNote(e.target.value)} maxLength={5000} />
            {isTrainer && <label className="flex gap-2 items-center"><input className="!w-auto" type="checkbox" checked={privateNote} onChange={e => setPrivateNote(e.target.checked)} />Private coach note</label>}
            <button className="btn" onClick={saveNote} disabled={!clientId || !note.trim()}>Save note</button>
            {notes.map(n => <div key={n.id} className="bg-slate-800 rounded-xl p-3">
                <p className="text-xs text-mint">{n.visibility === 'coach_private' ? 'Private coach note' : 'Shared'} • {new Date(n.created_at).toLocaleDateString()}</p>
                <p className="mt-2 whitespace-pre-wrap">{n.content}</p>
            </div>)}
        </section>}

        {['Nutrition', 'InBody'].includes(tab) && <section className="card space-y-3">
            <h2 className="text-xl font-bold">{tab}</h2>
            <p className="muted">Coming soon. The {tab.toLowerCase()} module is planned for a future release.</p>
        </section>}

        {tab === 'Analytics' && <div className="space-y-4">
            {isTrainer && <div className="card">{clientSelect || <p className="muted">No clients linked yet.</p>}</div>}
            <ProgressAnalytics clientId={isTrainer ? clientId : profile.id} exercises={exercises} />
        </div>}
    </main>;
}
