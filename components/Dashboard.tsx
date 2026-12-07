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
import NavIcon from './NavIcon';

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
    const [menuOpen, setMenuOpen] = useState(false);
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
    const go = (id: string) => { setTab(id); setMenuOpen(false); window.scrollTo({ top: 0 }); };
    const startWorkout = (programId: string, dayId: string) => {
        setStartTarget({ programId, dayId });
        go(isTrainer ? 'Train Client' : 'Workout Log');
    };
    const clientPrograms = isTrainer ? programs.filter(p => p.client_id === clientId) : programs;
    const clientName = students.find(s => s.id === clientId)?.full_name || '';

    type NavItem = { id: string; label: string; icon: string };
    const nav: { group: string; items: NavItem[] }[] = isTrainer
        ? [
            { group: 'Today', items: [
                { id: 'Overview', label: 'Overview', icon: 'overview' },
                { id: 'Train Client', label: 'Train Client', icon: 'train' },
                { id: 'Calendar', label: 'Calendar', icon: 'calendar' }
            ] },
            { group: 'Client', items: [
                { id: 'Programs', label: 'Programs', icon: 'programs' },
                { id: 'Analytics', label: 'Analytics', icon: 'analytics' },
                { id: 'Notes', label: 'Notes', icon: 'notes' }
            ] },
            { group: 'Manage', items: [
                { id: 'Clients', label: 'Clients & Invites', icon: 'clients' },
                { id: 'Workout Library', label: 'Workout Library', icon: 'library' },
                { id: 'Exercise Library', label: 'Exercise Library', icon: 'exercises' }
            ] }
        ]
        : [
            { group: 'Training', items: [
                { id: 'Overview', label: 'Home', icon: 'overview' },
                { id: 'Workout Log', label: 'Workout', icon: 'log' },
                { id: 'Calendar', label: 'Calendar', icon: 'calendar' }
            ] },
            { group: 'Progress', items: [
                { id: 'Analytics', label: 'My Progress', icon: 'analytics' },
                { id: 'My Workouts', label: 'My Program', icon: 'programs' },
                { id: 'Notes', label: 'Coach Notes', icon: 'notes' }
            ] }
        ];

    // Pages that show one client's data use the client chosen in the menu.
    const clientPages = ['Train Client', 'Calendar', 'Programs', 'Analytics', 'Notes'];
    const needsClient = isTrainer && clientPages.includes(tab);
    const current = nav.flatMap(g => g.items).find(i => i.id === tab);

    const clientPicker = isTrainer && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <label className="label">Current client</label>
            {students.length
                ? <select value={clientId} onChange={e => setClientId(e.target.value)}>
                    {students.map(s => <option key={s.id} value={s.id}>{s.full_name || 'Unnamed client'}</option>)}
                </select>
                : <button className="text-sm text-teal-400 underline" onClick={() => go('Clients')}>Add your first client</button>}
        </div>
    );

    const sidebar = <div className="flex h-full flex-col gap-5">
        <div className="flex items-center gap-3">
            <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
            <div>
                <p className="text-mint text-xs font-bold tracking-widest">HC PERFORMANCE</p>
                <p className="text-xs text-slate-400">{isTrainer ? 'Coach' : 'Athlete'}</p>
            </div>
        </div>
        {clientPicker}
        <nav className="space-y-5">
            {nav.map(g => <div key={g.group}>
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.group}</p>
                {g.items.map(item => <button key={item.id} onClick={() => go(item.id)} aria-current={tab === item.id ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${tab === item.id ? 'bg-teal-400/15 text-teal-300 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
                    <NavIcon name={item.icon} />{item.label}
                </button>)}
            </div>)}
        </nav>
        <div className="mt-auto border-t border-slate-800 pt-4">
            <p className="truncate px-3 text-sm text-slate-300">{profile.full_name}</p>
            <button onClick={signOut} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-400 hover:bg-slate-800">
                <NavIcon name="signout" />Sign out
            </button>
        </div>
    </div>;

    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const pageTitle = tab === 'Overview'
        ? `${greeting}, ${profile.full_name.split(' ')[0] || (isTrainer ? 'coach' : 'athlete')}`
        : current?.label || tab;

    const noClient = <section className="card space-y-3">
        <h2 className="text-xl font-bold">No clients yet</h2>
        <p className="muted">Invite a client or add an in-person client to get started.</p>
        <button className="btn" onClick={() => go('Clients')}>Go to Clients & Invites</button>
    </section>;

    return <div className="min-h-screen md:flex">
        <aside className="hidden md:block w-64 shrink-0 border-r border-slate-800 bg-[#0e1621] p-4 h-screen sticky top-0 overflow-y-auto">{sidebar}</aside>

        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0b1119]/95 px-4 py-3 backdrop-blur">
            <button className="flex items-center gap-2" onClick={() => setMenuOpen(true)} aria-label="Open menu">
                <NavIcon name="menu" className="h-6 w-6" />
                <span className="font-semibold">{current?.label || 'Menu'}</span>
            </button>
            {isTrainer && clientName && <span className="truncate text-xs text-teal-300">{clientName}</span>}
        </header>

        {menuOpen && <div className="md:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
            <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] overflow-y-auto bg-[#0e1621] p-4">
                <button className="mb-3 ml-auto flex text-slate-400" onClick={() => setMenuOpen(false)} aria-label="Close menu"><NavIcon name="close" className="h-6 w-6" /></button>
                {sidebar}
            </aside>
        </div>}

        <main className="flex-1 min-w-0">
            <div className="mx-auto max-w-5xl p-4 md:p-8 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold">{pageTitle}</h1>
                        {needsClient && clientName && <p className="text-sm text-slate-400 mt-1">Client: <span className="text-teal-300 font-semibold">{clientName}</span></p>}
                    </div>
                </div>

                <InstallPrompt />

                {error && <div role="status" className="card text-amber-200">{error}<button className="ml-3 underline" onClick={() => setError('')}>Dismiss</button></div>}

                {needsClient && !clientId ? noClient : <>

                {tab === 'Overview' && (isTrainer
                    ? <CoachIntelligence students={students} onOpenClient={id => { setClientId(id); go('Analytics'); }} />
                    : <div className="space-y-4">
                        <JoinCoach hasCoach={hasCoach} onJoined={() => void load()} />
                        <TodayWorkout clientId={profile.id} onStart={startWorkout} onOpenCalendar={() => go('Calendar')} />
                        <div className="grid md:grid-cols-3 gap-4">
                            <button className="card text-left" onClick={() => go('Workout Log')}><h2 className="text-xl font-bold">Start training</h2><p className="muted mt-3">Open your workout and log every set.</p></button>
                            <button className="card text-left" onClick={() => go('Analytics')}><h2 className="text-xl font-bold">My progress</h2><p className="muted mt-3">Volume, records and workout history.</p></button>
                            <button className="card text-left" onClick={() => go('Notes')}><h2 className="text-xl font-bold">Coach notes</h2><p className="muted mt-3">Feedback and guidance from your coach.</p></button>
                        </div>
                    </div>)}

                {isTrainer && tab === 'Exercise Library' && <ExerciseLibrary />}

                {tab === 'Calendar' && <TrainingCalendar
                    key={isTrainer ? clientId : profile.id}
                    clientId={isTrainer ? clientId : profile.id}
                    isTrainer={isTrainer}
                    programs={clientPrograms}
                    onStart={startWorkout}
                />}

                {isTrainer && tab === 'Train Client' && (clientPrograms.length
                    ? <SmartWorkoutLog
                        key={`${clientId}:${startTarget?.dayId || ''}`}
                        clientId={clientId}
                        programs={clientPrograms}
                        coachMode
                        clientName={clientName}
                        initialProgramId={startTarget?.programId}
                        initialDayId={startTarget?.dayId}
                    />
                    : <section className="card space-y-3">
                        <h2 className="text-xl font-bold">No program for this client</h2>
                        <p className="muted">Assign a program first.</p>
                        <div className="flex flex-wrap gap-2">
                            <button className="btn" onClick={() => go('Workout Library')}>Open Workout Library</button>
                            <button className="btn2" onClick={() => go('Programs')}>Build a program</button>
                        </div>
                    </section>)}

                {isTrainer && tab === 'Workout Library' && <WorkoutLibrary
                    students={students}
                    exercises={exercises}
                    initialClientId={clientId}
                    onApplied={id => { setClientId(id); go('Programs'); void load(); }}
                />}

                {isTrainer && tab === 'Clients' && <ClientManager
                    onChanged={() => void load()}
                    onOpenClient={id => { setClientId(id); go('Analytics'); }}
                />}

                {(tab === 'Programs' || tab === 'My Workouts') && <section className="card space-y-4">
                    {isTrainer && <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
                        <div><label className="label">New program for {clientName || 'this client'}</label><input placeholder="Program name" value={programName} onChange={e => setProgramName(e.target.value)} /></div>
                        <button className="btn" onClick={createProgram} disabled={!clientId || !programName.trim()}>Create program</button>
                    </div>}
                    {!clientPrograms.length && <p className="muted">No programs assigned.{isTrainer && ' Create one above or use the Workout Library.'}</p>}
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
                    <textarea placeholder={isTrainer ? 'Write feedback or coaching guidance...' : 'Write a message or update for your coach...'} value={note} onChange={e => setNote(e.target.value)} maxLength={5000} />
                    {isTrainer && <label className="flex gap-2 items-center"><input className="!w-auto" type="checkbox" checked={privateNote} onChange={e => setPrivateNote(e.target.checked)} />Private coach note (only you can see it)</label>}
                    <button className="btn" onClick={saveNote} disabled={!clientId || !note.trim()}>Save note</button>
                    {!notes.length && <p className="muted text-sm">No notes yet.</p>}
                    {notes.map(n => <div key={n.id} className="bg-slate-800 rounded-xl p-3">
                        <p className="text-xs text-mint">{n.visibility === 'coach_private' ? 'Private coach note' : 'Shared'} • {new Date(n.created_at).toLocaleDateString()}</p>
                        <p className="mt-2 whitespace-pre-wrap">{n.content}</p>
                    </div>)}
                </section>}

                {tab === 'Analytics' && <ProgressAnalytics clientId={isTrainer ? clientId : profile.id} exercises={exercises} />}
                </>}
            </div>
        </main>
    </div>;
}
