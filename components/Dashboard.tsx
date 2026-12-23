'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAllExercises } from '@/lib/exercises';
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
import CoachCalendar from './CoachCalendar';
import Habits from './Habits';
import Achievements from './Achievements';
import Birthdays from './Birthdays';
import MonthlyReports from './MonthlyReports';
import NavIcon from './NavIcon';
import ClientRoster from './ClientRoster';
import DailyMotivation from './DailyMotivation';
import CoachToday from './CoachToday';
import WhatsAppReminders from './WhatsAppReminders';
import WeeklySummary from './WeeklySummary';
import PushToggle from './PushToggle';
import PendingApprovals from './PendingApprovals';
import CoachTeam from './CoachTeam';
import { MyPackageCard } from './CancelSession';
import SkinfoldAssessments from './SkinfoldAssessments';
import WelcomeGuide, { WelcomeCard } from './WelcomeGuide';
import ClientLevel from './ClientLevel';
import TemplatePicker from './TemplatePicker';
import Nutrition, { NutritionPrompt } from './Nutrition';
import BodyAssessments from './BodyAssessments';
import InstagramLink from './InstagramLink';
import CoachWhatsApp from './CoachWhatsApp';
import ThemeSwitcher from './ThemeSwitcher';
import BrandTheme from './BrandTheme';
import ProgramImport from './ProgramImport';
import WeeklyCheckin, { CheckinPrompt } from './WeeklyCheckin';
import SessionPackages from './SessionPackages';
import ClientInfo from './ClientInfo';
import HealthFormPrompt from './HealthFormPrompt';
import Reassessments from './Reassessments';
import CoachWelcomeCard from './CoachWelcomeCard';
import CoachBrand from './CoachBrand';
import SupplementLibrary from './SupplementLibrary';
import QuickWorkout from './QuickWorkout';
import { useT, LanguageSwitcher } from '@/lib/i18n';

const HUB_TABS = ['Session', 'Calendar', 'Program', 'Progress', 'InBody', 'Check-ins', 'Nutrition', 'Package', 'Notes', 'Welcome', 'Info'] as const;
type HubTab = typeof HUB_TABS[number];

type Role = 'trainer' | 'student';
type Profile = { id: string; full_name: string; role: Role };
type Student = { id: string; full_name: string; paused?: boolean };
type Program = { id: string; name: string; client_id: string; status?: string };
// Quick workouts (status 'quick') go last so the coach's program stays the default.
const quickLast = (ps: Program[]) => [...ps].sort((a, b) => Number(a.status === 'quick') - Number(b.status === 'quick'));
type Note = { id: string; content: string; visibility: string; author_id: string; created_at: string };

export default function Dashboard({ expected }: { expected: Role }) {
    const router = useRouter();
    const { t, locale } = useT();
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
    const [calendarFocus, setCalendarFocus] = useState(false);
    // Coach calendar: every client together, or one client.
    const [calendarAll, setCalendarAll] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [hasCoach, setHasCoach] = useState(true);
    const [blocked, setBlocked] = useState<{ coach: string } | null>(null);
    // Workout chosen from the calendar ("Start workout"); opens it pre-selected.
    const [startTarget, setStartTarget] = useState<{ programId: string; dayId: string } | null>(null);
    // Section shown inside one client's page (My Clients → client).
    const [hubTab, setHubTab] = useState<HubTab>('Session');
    const [bodyMode, setBodyMode] = useState<'inbody' | 'skinfold'>('inbody');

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
                db.from('programs').select('id,name,client_id,status').order('created_at', { ascending: false }),
                fetchAllExercises<{ id: string; name: string; name_pt?: string | null }>('id,name,name_pt').catch(() => fetchAllExercises()).then(data => ({ data, error: null }), error => ({ data: null, error }))
            ]);
            if (ps.error) throw ps.error;
            if (ex.error) throw ex.error;
            setPrograms(quickLast(ps.data || []));
            setExercises(ex.data || []);

            if (expected === 'trainer') {
                const { data: links, error: le } = await db.from('trainer_clients').select('client_id,paused').eq('trainer_id', user.id).eq('status', 'active');
                if (le) throw le;
                const ids = (links || []).map(x => x.client_id);
                let people: Student[] = [];
                if (ids.length) {
                    const { data, error: pe } = await db.from('profiles').select('id,full_name').in('id', ids).order('full_name');
                    if (pe) throw pe;
                    const paused = new Set((links || []).filter(x => x.paused).map(x => x.client_id));
                    people = (data || []).map(p => ({ ...p, paused: paused.has(p.id) }));
                }
                setStudents(people);
                setClientId(old => people.some(s => s.id === old) ? old : people[0]?.id || '');
            } else {
                setClientId(user.id);
                const { count, error: ce } = await db.from('trainer_clients').select('trainer_id', { count: 'exact', head: true }).eq('client_id', user.id).eq('status', 'active');
                if (ce) throw ce;
                setHasCoach((count ?? 0) > 0);
                const { data: access } = await db.rpc('my_access');
                const a = access as { blocked?: boolean; coach_name?: string } | null;
                setBlocked(a?.blocked ? { coach: a.coach_name || '' } : null);
            }
        } catch (e) {
            setError((e as { message?: string } | null)?.message || 'Unable to load dashboard');
        } finally {
            setLoading(false);
        }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { void load(); }, []);
    // The administrator (first coach) also manages the coach team.
    useEffect(() => { void supabase().rpc('is_admin').then(({ data }) => setIsAdmin(data === true)); }, []);

    async function deleteProgram(id: string, name: string) {
        if (!window.confirm(t('Delete the program "{name}"? Its workouts and calendar days will be removed. Workouts already done stay in the history.', { name }))) return;
        const { error: de } = await supabase().rpc('delete_program', { p_program: id });
        if (de) { setError(de.message); return; }
        await refreshPrograms();
    }

    // Keep the program list fresh (e.g. a program added from another device or the SQL editor).
    async function refreshPrograms() {
        const { data, error: pe } = await supabase().from('programs').select('id,name,client_id,status').order('created_at', { ascending: false });
        if (!pe && data) setPrograms(quickLast(data));
    }
    useEffect(() => {
        const onVisible = () => { if (document.visibilityState === 'visible') void refreshPrograms(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible); };
    }, []);
    useEffect(() => { if (clientId) void refreshPrograms(); }, [clientId, hubTab]);

    // Back button: every page change is a browser history step, so the phone's back button
    // (and the "Back" button in the header) returns one page instead of leaving the app.
    const [navDepth, setNavDepth] = useState(0);
    useEffect(() => {
        const onPop = (e: PopStateEvent) => {
            const s = (e.state as { hc?: { tab: string; hubTab: HubTab; clientId: string; depth: number } } | null)?.hc;
            if (!s) return;
            setTab(s.tab);
            setHubTab(s.hubTab);
            if (s.clientId) setClientId(s.clientId);
            setNavDepth(s.depth);
            setMenuOpen(false);
            window.scrollTo({ top: 0 });
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);
    useEffect(() => {
        const current = (window.history.state as { hc?: { tab: string; hubTab: HubTab; depth: number } } | null)?.hc;
        const keep = window.history.state || {};
        if (!current) {
            window.history.replaceState({ ...keep, hc: { tab, hubTab, clientId, depth: 0 } }, '');
            setNavDepth(0);
        } else if (current.tab !== tab || (tab === 'Client Hub' && current.hubTab !== hubTab)) {
            const depth = current.depth + 1;
            window.history.pushState({ ...keep, hc: { tab, hubTab, clientId, depth } }, '');
            setNavDepth(depth);
        } else {
            window.history.replaceState({ ...keep, hc: { ...current, tab, hubTab, clientId } }, '');
        }
    }, [tab, hubTab, clientId]);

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

    if (loading) return <main className="p-8">{t('Loading...')}</main>;
    if (!profile) return <main className="p-8">{error || t('Redirecting...')}</main>;

    const isTrainer = expected === 'trainer';
    const go = (id: string, focusDay = false) => { setTab(id); setCalendarFocus(focusDay); setMenuOpen(false); window.scrollTo({ top: 0 }); };
    // Coach: always train inside the client's page (Session tab).
    const startForClient = (id: string, programId: string, dayId: string) => {
        setClientId(id);
        setStartTarget({ programId, dayId });
        setHubTab('Session');
        go('Client Hub');
    };
    const startWorkout = (programId: string, dayId: string) => {
        if (isTrainer) { startForClient(clientId, programId, dayId); return; }
        setStartTarget({ programId, dayId });
        go('Workout Log');
    };
    const openClient = (id: string, section: HubTab = 'Session') => {
        if (id !== clientId) setStartTarget(null);
        setClientId(id);
        setHubTab(section);
        go('Client Hub');
    };
    const clientPrograms = isTrainer ? programs.filter(p => p.client_id === clientId) : programs;
    const clientName = students.find(s => s.id === clientId)?.full_name || '';
    // Paused clients (holiday, travel) are hidden from today's lists and reminders.
    const activeStudents = students.filter(s => !s.paused);
    const clientPaused = Boolean(students.find(s => s.id === clientId)?.paused);
    async function togglePause() {
        const pause = !clientPaused;
        if (pause && !window.confirm(t('Pause {name}? They will not appear in "Training today", WhatsApp reminders or alerts, and will not get workout reminders until you turn them back on.', { name: clientName }))) return;
        const { error: pe } = await supabase().rpc('set_client_paused', { p_client: clientId, p_paused: pause });
        if (pe) { setError(pe.message); return; }
        setStudents(list => list.map(s => s.id === clientId ? { ...s, paused: pause } : s));
    }

    type NavItem = { id: string; label: string; icon: string };
    const nav: { group: string; items: NavItem[] }[] = isTrainer
        ? [
            { group: 'Training', items: [
                { id: 'Overview', label: 'Today', icon: 'overview' },
                { id: 'My Clients', label: 'My Clients', icon: 'clients' },
                { id: 'Calendar', label: 'Calendar', icon: 'calendar' }
            ] },
            { group: 'Manage', items: [
                { id: 'Clients', label: 'Manage clients', icon: 'clients' },
                ...(isAdmin ? [{ id: 'Coaches', label: 'Coaches', icon: 'coach' }] : []),
                { id: 'Workout Library', label: 'Workout Library', icon: 'library' },
                { id: 'Exercise Library', label: 'Exercise Library', icon: 'exercises' },
                { id: 'Supplement library', label: 'Supplement library', icon: 'pill' },
                { id: 'Insights', label: 'Client insights', icon: 'analytics' },
                { id: 'My brand', label: 'My brand', icon: 'brand' }
            ] }
        ]
        : [
            { group: 'Training', items: [
                { id: 'Overview', label: 'Home', icon: 'overview' },
                { id: 'Workout Log', label: 'Workout', icon: 'log' },
                { id: 'Quick workout', label: 'Quick workout', icon: 'train' },
                { id: 'Calendar', label: 'Calendar', icon: 'calendar' }
            ] },
            { group: 'Progress', items: [
                { id: 'Analytics', label: 'My Progress', icon: 'analytics' },
                { id: 'InBody', label: 'Body (InBody)', icon: 'body' },
                { id: 'My Workouts', label: 'My Program', icon: 'programs' },
                { id: 'Nutrition', label: 'Nutrition', icon: 'nutrition' },
                { id: 'Check-in', label: 'Weekly check-in', icon: 'camera' },
                { id: 'Notes', label: 'Coach Notes', icon: 'notes' }
            ] }
        ];

    // Pages that show one client's data use the client chosen in the menu.
    const clientPages = ['Train Client', 'Calendar', 'Programs', 'Analytics', 'InBody', 'Notes', 'Client Hub'];
    const needsClient = isTrainer && clientPages.includes(tab);
    const current = tab === 'Client Hub'
        ? { id: 'Client Hub', label: clientName || t('Client'), icon: 'clients' }
        : nav.flatMap(g => g.items).find(i => i.id === tab);
    const hubLabel = (h: HubTab) => h === 'Session' ? `▶ ${t('Session')}` : h === 'InBody' ? 'InBody' : h === 'Info' ? `👤 ${t('Info')}` : h === 'Welcome' ? `📘 ${t('Welcome guide')}` : t(h);
    const navActive = tab === 'Client Hub' ? 'My Clients' : tab;
    const bottomTabs: NavItem[] = isTrainer
        ? [
            { id: 'Overview', label: 'Today', icon: 'overview' },
            { id: 'My Clients', label: 'Clients', icon: 'clients' },
            { id: 'Calendar', label: 'Calendar', icon: 'calendar' }
        ]
        : [
            { id: 'Overview', label: 'Home', icon: 'overview' },
            { id: 'Workout Log', label: 'Workout', icon: 'log' },
            { id: 'Calendar', label: 'Calendar', icon: 'calendar' },
            { id: 'Analytics', label: 'Progress', icon: 'analytics' }
        ];
    const inBottomBar = bottomTabs.some(b => b.id === navActive);

    const clientPicker = isTrainer && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <label className="label">{t('Current client')}</label>
            {students.length
                ? <select value={clientId} onChange={e => { setStartTarget(null); setClientId(e.target.value); }}>
                    {students.map(s => <option key={s.id} value={s.id}>{s.full_name || t('Unnamed client')}</option>)}
                </select>
                : <button className="text-sm text-teal-400 underline" onClick={() => go('Clients')}>{t('Add your first client')}</button>}
        </div>
    );

    const sidebar = <div className="flex h-full flex-col gap-5">
        <div className="px-3">
            <img src="/brand/wordmark.png" alt="HC Performance" className="h-auto w-40" />
            <p className="mt-1 text-[11px] uppercase tracking-[0.25em] text-slate-400">{isTrainer ? t('Coach') : t('Athlete')}</p>
        </div>
        <nav className="space-y-5">
            {nav.map(g => <div key={g.group}>
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t(g.group)}</p>
                {g.items.map(item => <button key={item.id} onClick={() => go(item.id)} aria-current={navActive === item.id ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm transition-colors ${navActive === item.id ? 'bg-teal-400/15 text-teal-300 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
                    <NavIcon name={item.icon} />{t(item.label)}
                </button>)}
            </div>)}
        </nav>
        <div className="mt-auto border-t border-slate-800 pt-4 space-y-2">
            <PushToggle />
            <LanguageSwitcher className="px-3" />
            <ThemeSwitcher className="px-3" />
            <BrandTheme />
            <InstagramLink className="px-3" coach />
            {!isTrainer && <CoachWhatsApp variant="link" className="px-3" />}
            <button type="button" onClick={() => void editMyName()} title={t('Change my name')}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-slate-300 hover:bg-slate-800">
                <span className="min-w-0 truncate">{profile.full_name || t('Add your name')}</span><span className="text-xs text-slate-500">✏️</span>
            </button>
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm text-slate-400 hover:bg-slate-800">
                <NavIcon name="signout" />{t('Sign out')}
            </button>
        </div>
    </div>;

    async function editMyName() {
        if (!profile) return;
        const next = window.prompt(t('Your name (shown to your clients and in the app):'), profile.full_name || '');
        if (next === null || !next.trim() || next.trim() === profile.full_name) return;
        const { data, error: e } = await supabase().rpc('update_my_name', { p_name: next });
        if (e) { setError(e.message); return; }
        setProfile({ ...profile, full_name: String(data) });
    }

    const hour = new Date().getHours();
    const greeting = hour < 12 ? t('Good morning') : hour < 18 ? t('Good afternoon') : t('Good evening');
    const pageTitle = tab === 'Overview'
        ? `${greeting}, ${isTrainer ? t('Coach') : profile.full_name.split(' ')[0] || t('Athlete')}`
        : tab === 'Client Hub' ? current?.label || '' : t(current?.label || tab);

    // ---- Views for the selected client (shared by the menu pages and the client hub) ----
    const calendarView = <TrainingCalendar
        key={`${isTrainer ? clientId : profile.id}:${calendarFocus}`}
        focusDetail={calendarFocus}
        clientId={isTrainer ? clientId : profile.id}
        isTrainer={isTrainer}
        programs={clientPrograms}
        onStart={startWorkout}
    />;

    const trainView = clientPrograms.length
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
            <h2 className="text-xl font-bold">{t('No program for this client')}</h2>
            <p className="muted">{t('Assign a program first.')}</p>
            <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={() => go('Workout Library')}>{t('Open Workout Library')}</button>
                <button className="btn2" onClick={() => tab === 'Client Hub' ? setHubTab('Program') : go('Programs')}>{t('Build a program')}</button>
            </div>
        </section>;

    const programsView = <div className="space-y-4">
        {isTrainer && clientId && <ClientLevel key={`level:${clientId}`} clientId={clientId} />}
        <section className="card space-y-4">
        {isTrainer && clientId && <TemplatePicker key={`pick:${clientId}`} clientId={clientId} clientName={clientName} onApplied={() => void load()} />}
        {isTrainer && clientId && <ProgramImport key={clientId} clientId={clientId} clientName={clientName} onSaved={() => void load()} />}
        {isTrainer && <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
            <div><label className="label">{t('New program for {name}', { name: clientName || t('this client') })}</label><input placeholder={t('Program name')} value={programName} onChange={e => setProgramName(e.target.value)} /></div>
            <button className="btn" onClick={createProgram} disabled={!clientId || !programName.trim()}>{t('Create program')}</button>
        </div>}
        {!clientPrograms.length && <p className="muted">{t('No programs assigned.')}{isTrainer && ` ${t('Create one above or use the Workout Library.')}`}</p>}
        {isTrainer && clientPrograms.length > 0 && <div className="space-y-2 rounded-xl border border-slate-700 p-3">
            <p className="text-sm font-semibold">{t('Programs of {name}', { name: clientName || t('this client') })}</p>
            {clientPrograms.map(p => <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-800 px-3 py-2">
                <span className="min-w-0 truncate">{p.name}</span>
                <button className="shrink-0 rounded-lg border border-red-500/50 px-3 py-1 text-sm text-red-400" onClick={() => void deleteProgram(p.id, p.name)}>🗑 {t('Delete')}</button>
            </div>)}
        </div>}
        <WorkoutBuilder trainer={isTrainer} programs={programs} clientId={clientId} exercises={exercises} />
    </section></div>;

    const noteForm = (compact: boolean) => <div className="space-y-3">
        <textarea placeholder={isTrainer ? (compact ? t('Quick note during the session...') : t('Write feedback or coaching guidance...')) : t('Write a message or update for your coach...')}
            value={note} onChange={e => setNote(e.target.value)} maxLength={5000} rows={compact ? 3 : undefined} />
        {isTrainer && <label className="flex gap-2 items-center text-sm"><input className="!w-auto" type="checkbox" checked={privateNote} onChange={e => setPrivateNote(e.target.checked)} />{t('Private coach note (only you can see it)')}</label>}
        <button className="btn" onClick={saveNote} disabled={!clientId || !note.trim()}>{t('Save note')}</button>
    </div>;
    const noteList = (limit?: number) => <>
        {!notes.length && <p className="muted text-sm">{t('No notes yet.')}</p>}
        {notes.slice(0, limit ?? notes.length).map(n => <div key={n.id} className="bg-slate-800 rounded-xl p-3">
            <p className="text-xs text-mint">{n.visibility === 'coach_private' ? t('Private coach note') : t('Shared')} • {new Date(n.created_at).toLocaleDateString(locale)}</p>
            <p className="mt-2 whitespace-pre-wrap">{n.content}</p>
        </div>)}
    </>;
    const notesView = <section className="card space-y-4">{noteForm(false)}{noteList()}</section>;

    const analyticsView = <div className="space-y-4">
        <a className="btn2 inline-flex items-center gap-2" href={`/report${isTrainer ? `?client=${clientId}` : ''}`} target="_blank" rel="noopener">📄 {t('Monthly report')}</a>
        <Achievements key={`ach:${isTrainer ? clientId : profile.id}`} clientId={isTrainer ? clientId : profile.id} celebrate={!isTrainer} />
        <Habits key={`hab:${isTrainer ? clientId : profile.id}`} clientId={isTrainer ? clientId : profile.id} coach={isTrainer} />
        <ProgressAnalytics clientId={isTrainer ? clientId : profile.id} exercises={exercises} />
    </div>;

    const inbodyView = <div className="space-y-4">
        <div className="inline-flex gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1">
            {([['inbody', '📊 InBody'], ['skinfold', `📏 ${t('Skinfolds & measurements')}`]] as const).map(([k, label]) =>
                <button key={k} onClick={() => setBodyMode(k)} aria-pressed={bodyMode === k}
                    className={`rounded-lg px-3 py-1.5 text-sm ${bodyMode === k ? 'bg-teal-400/20 text-teal-200 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>{label}</button>)}
        </div>
        {bodyMode === 'inbody'
            ? <BodyAssessments key={isTrainer ? clientId : profile.id} clientId={isTrainer ? clientId : profile.id} canEdit={isTrainer} clientName={clientName} />
            : <SkinfoldAssessments key={`sf:${isTrainer ? clientId : profile.id}`} clientId={isTrainer ? clientId : profile.id} canEdit={isTrainer} />}
    </div>;

    const hubView = <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
            <button className="btn2 text-sm" onClick={() => go('My Clients')}><span className="inline-block rtl:rotate-180">←</span> {t('All clients')}</button>
            <div className="flex flex-wrap gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1">
                {HUB_TABS.map(h => <button key={h} onClick={() => setHubTab(h)} aria-pressed={hubTab === h}
                    className={`rounded-lg px-3 py-1.5 text-sm ${hubTab === h ? 'bg-teal-400/20 text-teal-200 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
                    {hubLabel(h)}
                </button>)}
            </div>
        </div>

        {hubTab === 'Session' && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
            <div className="space-y-4 min-w-0">
                {!startTarget && <TodayWorkout key={clientId} clientId={clientId} onStart={startWorkout} onOpenCalendar={() => setHubTab('Calendar')} />}
                {trainView}
            </div>
            <aside className="card space-y-3 lg:sticky lg:top-4">
                <p className="text-xs font-semibold tracking-widest text-teal-400">{t('SESSION NOTES')}</p>
                {noteForm(true)}
                <div className="space-y-2 max-h-[50vh] overflow-y-auto">{noteList(4)}</div>
                {notes.length > 4 && <button className="text-sm text-teal-400 underline" onClick={() => setHubTab('Notes')}>{t('See all notes')}</button>}
            </aside>
        </div>}
        {hubTab === 'Calendar' && calendarView}
        {hubTab === 'Program' && programsView}
        {hubTab === 'Progress' && analyticsView}
        {hubTab === 'InBody' && inbodyView}
        {hubTab === 'Check-ins' && <WeeklyCheckin key={clientId} clientId={clientId} isCoach />}
        {hubTab === 'Nutrition' && <Nutrition key={clientId} clientId={clientId} isCoach />}
        {hubTab === 'Package' && <SessionPackages key={clientId} clientId={clientId} clientName={clientName} />}
        {hubTab === 'Notes' && notesView}
        {hubTab === 'Welcome' && <div className="space-y-4"><CoachWelcomeCard key={`wc:${clientId}`} clientId={clientId} clientName={clientName} /><WelcomeGuide key={clientId} clientId={clientId} clientName={clientName} /></div>}
        {hubTab === 'Info' && <ClientInfo key={clientId} clientId={clientId} onSaved={() => void load()} />}
    </div>;

    const noClient = <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t('No clients yet')}</h2>
        <p className="muted">{t('Send the app link to your clients or add an in-person client to get started.')}</p>
        <button className="btn" onClick={() => go('Clients')}>{t('Manage clients')}</button>
    </section>;

    return <div className="min-h-screen md:flex">
        <aside className="hidden md:block w-64 shrink-0 border-e border-slate-800 bg-side p-4 h-screen sticky top-0 overflow-y-auto">{sidebar}</aside>

        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-ink/95 px-4 py-3 backdrop-blur">
            <button className="flex items-center gap-2" onClick={() => setMenuOpen(true)} aria-label={t('Open menu')}>
                <NavIcon name="menu" className="h-6 w-6" />
                <span className="font-semibold">{current ? (tab === 'Client Hub' ? current.label : t(current.label)) : t('Menu')}</span>
            </button>
            {isTrainer && clientName && tab === 'Client Hub' && <span className="truncate text-xs text-teal-300">{clientName}</span>}
        </header>

        {menuOpen && <div className="md:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
            <aside className="absolute start-0 top-0 h-full w-72 max-w-[85vw] overflow-y-auto bg-side p-4">
                <button className="mb-3 ms-auto flex text-slate-400" onClick={() => setMenuOpen(false)} aria-label={t('Close menu')}><NavIcon name="close" className="h-6 w-6" /></button>
                {sidebar}
            </aside>
        </div>}

        <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-800 bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label={t('Menu')}>
            {bottomTabs.map(b => <button key={b.id} onClick={() => go(b.id)} aria-current={navActive === b.id ? 'page' : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${navActive === b.id ? 'text-teal-300 font-semibold' : 'text-slate-400'}`}>
                <NavIcon name={b.icon} className="h-6 w-6" />{t(b.label)}
            </button>)}
            <button onClick={() => setMenuOpen(true)} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${!inBottomBar ? 'text-teal-300 font-semibold' : 'text-slate-400'}`}>
                <NavIcon name="menu" className="h-6 w-6" />{t('More')}
            </button>
        </nav>

        <main className="flex-1 min-w-0 pb-24 md:pb-0">
            <div className="mx-auto max-w-5xl p-4 md:p-8 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        {navDepth > 0 && <button type="button" onClick={() => window.history.back()} className="mb-1 flex items-center gap-1 text-sm text-slate-400 hover:text-teal-300"><span className="inline-block rtl:rotate-180">←</span> {t('Go back')}</button>}
                        {tab === 'Client Hub' && isTrainer
                            ? <button type="button" className="text-start text-2xl md:text-3xl font-bold hover:text-teal-300" title={t('Client info')} onClick={() => setHubTab('Info')}>{pageTitle} <span className="align-middle text-base text-slate-400">✏️</span></button>
                            : <h1 className="text-2xl md:text-3xl font-bold">{pageTitle}</h1>}
                        {tab === 'Client Hub' && isTrainer && clientId && <button type="button" onClick={() => void togglePause()} aria-pressed={!clientPaused}
                            className="mt-2 flex items-center gap-2 text-sm" title={t('Turn off while the client is on a break or travelling')}>
                            <span className={`relative inline-block h-6 w-11 rounded-full transition-colors ${clientPaused ? 'bg-slate-700' : 'bg-teal-400'}`}>
                                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${clientPaused ? 'start-0.5' : 'start-[1.375rem]'}`} />
                            </span>
                            <span className={clientPaused ? 'font-semibold text-slate-400' : 'text-slate-300'}>{clientPaused ? `⏸ ${t('On pause')}` : t('Active')}</span>
                        </button>}
                        {needsClient && tab !== 'Client Hub' && !(tab === 'Calendar' && calendarAll) && clientName && <p className="text-sm text-slate-400 mt-1">{t('Client')}: <span className="text-teal-300 font-semibold">{clientName}</span></p>}
                    </div>
                </div>

                <InstallPrompt />

                {error && <div role="status" className="card text-amber-200">{error}<button className="ms-3 underline" onClick={() => setError('')}>{t('Dismiss')}</button></div>}

                {!isTrainer && blocked ? <section className="card space-y-3 border-red-500/50 text-center">
                    <p className="text-4xl">🔒</p>
                    <h2 className="text-xl font-bold">{t('Access paused')}</h2>
                    <p className="muted">{t('Your access to the app is paused. Please contact {name} to reactivate it.', { name: blocked.coach || t('your coach') })}</p>
                </section> : needsClient && !clientId ? noClient : <>

                {tab === 'Overview' && (isTrainer
                    ? <div className="space-y-4">
                        <CoachTeam compact />
                        <PendingApprovals onChanged={() => void load()} />
                        <PushToggle variant="card" />
                        {students.length
                            ? <>
                                <WhatsAppReminders students={activeStudents} coachId={profile.id} coachName={profile.full_name || ''} onOpen={id => openClient(id, 'Info')} />
                                <Birthdays students={students} coachName={profile.full_name || ''} />
                                <CoachToday students={activeStudents} onStart={startForClient} onOpen={(id, section) => openClient(id, section)} onAllClients={() => go('My Clients')} />
                                <WeeklySummary students={activeStudents} coachName={profile.full_name || ''} />
                                <MonthlyReports students={activeStudents} />
                                <Reassessments students={activeStudents} coachName={profile.full_name || ''} onOpen={id => openClient(id, 'InBody')} />
                            </>
                            : noClient}
                    </div>
                    : <div className="space-y-4">
                        <div className="relative h-28 md:h-44 overflow-hidden rounded-2xl border border-teal-500/30">
                            <img src="/brand/banner.jpg" alt="Henrique Cristofer · Private personal training" className="h-full w-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                        </div>
                        <JoinCoach hasCoach={hasCoach} onJoined={() => void load()} />
                        {hasCoach && <HealthFormPrompt clientId={profile.id} />}
                        {hasCoach && <DailyMotivation clientId={profile.id} onOpen={() => go('Calendar', true)} />}
                        {hasCoach && <Achievements clientId={profile.id} compact celebrate onOpen={() => go('Analytics')} />}
                        {hasCoach && <Habits clientId={profile.id} compact onOpen={() => go('Analytics')} />}
                        {hasCoach && <NutritionPrompt clientId={profile.id} onOpen={() => go('Nutrition')} />}
                        {hasCoach && <CheckinPrompt clientId={profile.id} onOpen={() => go('Check-in')} />}
                        {hasCoach && <WelcomeCard clientId={profile.id} />}
                        {hasCoach && <MyPackageCard clientId={profile.id} />}
                        {hasCoach && <CoachWhatsApp />}
                        {hasCoach && <PushToggle variant="card" />}
                        <div className="text-center"><InstagramLink coach /></div>
                    </div>)}

                {isTrainer && tab === 'Exercise Library' && <ExerciseLibrary />}
                {isTrainer && tab === 'Supplement library' && <SupplementLibrary />}

                {isTrainer && tab === 'My brand' && <CoachBrand coachId={profile.id} />}
                {isTrainer && tab === 'Insights' && <CoachIntelligence students={students} onOpenClient={id => openClient(id, 'Progress')} />}

                {isTrainer && tab === 'My Clients' && <ClientRoster students={students} onOpen={(id, section) => openClient(id, section)} onManage={() => go('Clients')} onChanged={() => void load()} />}

                {isTrainer && tab === 'Client Hub' && hubView}

                {tab === 'Calendar' && isTrainer && <div className="flex flex-wrap gap-2" role="tablist">
                    <button role="tab" aria-selected={calendarAll} className={calendarAll ? 'btn' : 'btn2'} onClick={() => setCalendarAll(true)}>👥 {t('All clients')}</button>
                    <button role="tab" aria-selected={!calendarAll} className={!calendarAll ? 'btn' : 'btn2'} onClick={() => setCalendarAll(false)}>👤 {t('One client')}</button>
                </div>}
                {tab === 'Calendar' && isTrainer && calendarAll && <CoachCalendar
                    students={students}
                    onStart={startForClient}
                    onOpenClient={id => { setStartTarget(null); setClientId(id); setCalendarAll(false); window.scrollTo({ top: 0 }); }}
                />}
                {tab === 'Calendar' && (!isTrainer || !calendarAll) && <>{clientPicker}{calendarView}</>}

                {isTrainer && tab === 'Train Client' && trainView}

                {isTrainer && tab === 'Workout Library' && <WorkoutLibrary
                    students={students}
                    exercises={exercises}
                    initialClientId={clientId}
                    onApplied={id => { void load(); openClient(id, 'Program'); }}
                />}

                {isTrainer && tab === 'Clients' && <PendingApprovals onChanged={() => void load()} />}
                {isTrainer && tab === 'Coaches' && <CoachTeam />}
                {isTrainer && tab === 'Clients' && <ClientManager
                    onChanged={() => void load()}
                    onOpenClient={id => openClient(id)}
                />}

                {(tab === 'Programs' || tab === 'My Workouts') && programsView}

                {tab === 'Workout Log' && !isTrainer && (programs.length
                    ? <SmartWorkoutLog
                        key={startTarget?.dayId || 'default'}
                        clientId={profile.id}
                        programs={programs}
                        initialProgramId={startTarget?.programId}
                        initialDayId={startTarget?.dayId}
                    />
                    : <section className="card"><h2 className="text-xl font-bold">{t('No program yet')}</h2><p className="muted mt-2">{t('Your coach has not assigned a training program yet.')}</p><button className="btn mt-3" onClick={() => go('Quick workout')}>⚡ {t('Choose a quick workout')}</button></section>)}

                {tab === 'Quick workout' && !isTrainer && <QuickWorkout onStart={async (programId, dayId) => { await refreshPrograms(); startWorkout(programId, dayId); }} />}

                {tab === 'Notes' && notesView}

                {tab === 'Analytics' && analyticsView}

                {tab === 'InBody' && inbodyView}

                {tab === 'Check-in' && !isTrainer && <WeeklyCheckin clientId={profile.id} isCoach={false} />}
                {tab === 'Nutrition' && !isTrainer && <Nutrition clientId={profile.id} isCoach={false} />}
                </>}
            </div>
        </main>
    </div>;
}
