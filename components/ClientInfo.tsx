'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import AppInvite from './AppInvite';
import HealthQuestionnaire from './HealthQuestionnaire';

type Info = {
    full_name: string;
    login_email: string | null;
    member_since: string | null;
    is_managed: boolean;
    phone: string | null;
    email: string | null;
    birth_date: string | null;
    emergency_contact: string | null;
    health_notes: string | null;
    access_blocked: boolean | null;
    blocked_at: string | null;
};

function ageFrom(birth: string | null) {
    if (!birth) return null;
    const b = new Date(`${birth}T12:00:00`);
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
    return age >= 0 && age < 120 ? age : null;
}

const waNumber = (phone: string) => phone.replace(/[^\d]/g, '');

/** Coach: the client's contact details, with an edit form. */
export default function ClientInfo({ clientId, onSaved }: { clientId: string; onSaved: () => void }) {
    const { t, locale } = useT();
    const [info, setInfo] = useState<Info | null>(null);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({ name: '', phone: '', email: '', birth: '', emergency: '', health: '' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        let active = true;
        void (async () => {
            const { data, error: e } = await supabase().rpc('get_client_info', { p_client: clientId });
            if (!active) return;
            if (e) { setError(e.message); return; }
            const row = (Array.isArray(data) ? data[0] : data) as Info | undefined;
            setInfo(row || null);
        })();
        return () => { active = false; };
    }, [clientId, refresh]);

    function startEdit() {
        if (!info) return;
        setForm({
            name: info.full_name || '',
            phone: info.phone || '',
            email: info.email || info.login_email || '',
            birth: info.birth_date || '',
            emergency: info.emergency_contact || '',
            health: info.health_notes || ''
        });
        setError('');
        setEditing(true);
    }

    async function setAccess(block: boolean) {
        if (block && !window.confirm(t('Block {name}? The client will not be able to use the app until you unblock. Their data is kept.', { name: info?.full_name || t('this client') }))) return;
        setBusy(true); setError('');
        const { error: e } = await supabase().rpc('set_client_access', { p_client: clientId, p_blocked: block });
        setBusy(false);
        if (e) { setError(e.message); return; }
        setRefresh(n => n + 1);
    }

    async function save() {
        if (!form.name.trim()) { setError(t('Name is required')); return; }
        setBusy(true); setError('');
        const { error: e } = await supabase().rpc('save_client_info', {
            p_client: clientId, p_name: form.name, p_phone: form.phone, p_email: form.email,
            p_birth: form.birth || null, p_emergency: form.emergency, p_health: form.health
        });
        setBusy(false);
        if (e) { setError(e.message); return; }
        setEditing(false);
        setRefresh(n => n + 1);
        onSaved();
    }

    if (!info) return <section className="card">{error ? <p className="text-amber-300">{error}</p> : <p className="muted">{t('Loading...')}</p>}</section>;

    const age = ageFrom(info.birth_date);
    const email = info.email || info.login_email;

    if (editing) return <section className="card space-y-3">
        <h2 className="text-xl font-bold">✏️ {t('Edit client')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
            <div><label className="label">{t('Full name')}</label><input value={form.name} maxLength={120} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="label">{t('Phone / WhatsApp')}</label><input type="tel" inputMode="tel" placeholder="+974 5555 5555" value={form.phone} maxLength={40} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label className="label">{t('Email')}</label><input type="email" inputMode="email" value={form.email} maxLength={200} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label">{t('Birth date')}</label><input type="date" value={form.birth} onChange={e => setForm({ ...form, birth: e.target.value })} /></div>
            <div className="md:col-span-2"><label className="label">{t('Emergency contact')}</label><input placeholder={t('Name and phone')} value={form.emergency} maxLength={200} onChange={e => setForm({ ...form, emergency: e.target.value })} /></div>
            <div className="md:col-span-2"><label className="label">{t('Health notes (injuries, medication, restrictions)')}</label><textarea rows={4} value={form.health} maxLength={3000} onChange={e => setForm({ ...form, health: e.target.value })} /></div>
        </div>
        {info.login_email && <p className="text-xs text-slate-500">{t('The login email ({email}) does not change here: it is the email the client uses to sign in.', { email: info.login_email })}</p>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={busy} onClick={() => void save()}>{busy ? t('Please wait...') : t('Save')}</button>
            <button className="btn2" disabled={busy} onClick={() => setEditing(false)}>{t('Cancel')}</button>
        </div>
    </section>;

    const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
        <div className="rounded-xl bg-slate-800 p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <div className="mt-1 break-words">{children}</div>
        </div>
    );
    const empty = <span className="text-slate-500">—</span>;

    return <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">👤 {info.full_name || t('Client')}</h2>
            <button className="btn" onClick={startEdit}>✏️ {t('Edit')}</button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
            <Row label={t('Phone / WhatsApp')}>
                {info.phone ? <div className="flex flex-wrap items-center gap-2">
                    <span>{info.phone}</span>
                    <a className="btn2 !px-2 !py-1 text-xs" href={`tel:${info.phone.replace(/\s/g, '')}`}>📞 {t('Call')}</a>
                    {waNumber(info.phone).length >= 8 && <a className="btn2 !px-2 !py-1 text-xs" href={`https://wa.me/${waNumber(info.phone)}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
                </div> : empty}
            </Row>
            <Row label={t('Email')}>
                {email ? <a className="text-teal-300 underline" href={`mailto:${email}`}>{email}</a> : empty}
                {info.login_email && info.email && info.email !== info.login_email && <p className="text-xs text-slate-500">{t('Login')}: {info.login_email}</p>}
            </Row>
            <Row label={t('Birth date')}>
                {info.birth_date ? <>{new Date(`${info.birth_date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}{age !== null && <span className="text-slate-400"> · {t('{age} years', { age })}</span>}</> : empty}
            </Row>
            <Row label={t('Client since')}>
                {info.member_since ? new Date(info.member_since).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : empty}
                {info.is_managed && <p className="text-xs text-slate-500">{t('No app login (managed by you)')}</p>}
            </Row>
            <Row label={t('Emergency contact')}>{info.emergency_contact || empty}</Row>
            <Row label={t('Health notes (injuries, medication, restrictions)')}>
                {info.health_notes ? <p className="whitespace-pre-wrap">{info.health_notes}</p> : empty}
            </Row>
        </div>
        <HealthQuestionnaire clientId={clientId} clientName={info.full_name} phone={info.phone || ''} />
        {info.is_managed && <AppInvite clientId={clientId} clientName={info.full_name} phone={info.phone || ''} />}
        {!info.is_managed && <div className={`space-y-2 rounded-xl border p-3 ${info.access_blocked ? 'border-red-500/60 bg-red-500/10' : 'border-slate-700'}`}>
            <p className="font-semibold">{info.access_blocked ? `🔒 ${t('App access blocked')}` : `✅ ${t('App access active')}`}</p>
            <p className="text-sm text-slate-400">{info.access_blocked
                ? t('Blocked since {date}. The client sees a message to contact you.', { date: info.blocked_at ? new Date(info.blocked_at).toLocaleDateString(locale) : '—' })
                : t('Use this if the monthly fee is not paid. You keep all the client data.')}</p>
            {info.access_blocked
                ? <button className="btn" disabled={busy} onClick={() => void setAccess(false)}>🔓 {t('Unblock access')}</button>
                : <button className="rounded-lg border border-red-500/60 px-4 py-2 text-sm font-semibold text-red-300" disabled={busy} onClick={() => void setAccess(true)}>🔒 {t('Block access')}</button>}
            {error && <p className="text-sm text-amber-300">{error}</p>}
        </div>}
        <p className="text-xs text-slate-500">🔒 {t('Only you can see this information.')}</p>
    </section>;
}
