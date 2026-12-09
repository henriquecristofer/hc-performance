'use client';

import { Fragment, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { defaultWelcomeTemplate, fillWelcome, type WelcomeSection } from '@/lib/welcomeTemplate';

type Guide = { client_id: string; title: string; subtitle: string | null; sections: WelcomeSection[]; published: boolean; updated_at: string };

/** "**bold**" inside a line. */
function inline(text: string) {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>);
}

/** Section text: blank line = new paragraph, "- " = bullet, **bold**. */
export function WelcomeBody({ text, className = '' }: { text: string; className?: string }) {
    const blocks: { type: 'p' | 'ul'; lines: string[] }[] = [];
    for (const raw of text.split('\n')) {
        const line = raw.trimEnd();
        if (/^\s*[-•]\s+/.test(line)) {
            const item = line.replace(/^\s*[-•]\s+/, '');
            const last = blocks[blocks.length - 1];
            if (last?.type === 'ul') last.lines.push(item); else blocks.push({ type: 'ul', lines: [item] });
        } else if (!line.trim()) {
            blocks.push({ type: 'p', lines: [] });
        } else {
            const last = blocks[blocks.length - 1];
            if (last?.type === 'p' && last.lines.length) last.lines.push(line); else blocks.push({ type: 'p', lines: [line] });
        }
    }
    return <div className={className}>
        {blocks.filter(b => b.lines.length).map((b, i) => b.type === 'ul'
            ? <ul key={i}>{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>
            : <p key={i}>{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>)}
    </div>;
}

/** Coach: create and edit the client's welcome guide. */
export default function WelcomeGuide({ clientId, clientName }: { clientId: string; clientName: string }) {
    const { t } = useT();
    const [guide, setGuide] = useState<Guide | null | undefined>(undefined);
    const [myTemplate, setMyTemplate] = useState<{ subtitle: string | null; sections: WelcomeSection[] } | null>(null);
    const [coachName, setCoachName] = useState('');
    const [days, setDays] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [dirty, setDirty] = useState(false);
    const [guideLang, setGuideLang] = useState<'en' | 'pt'>('en');
    const firstName = (clientName || '').trim().split(' ')[0] || t('Client');

    useEffect(() => {
        let active = true;
        void (async () => {
            const db = supabase();
            const { data: { user } } = await db.auth.getUser();
            if (!user) return;
            const [g, tpl, me, link] = await Promise.all([
                db.from('welcome_guides').select('client_id,title,subtitle,sections,published,updated_at').eq('client_id', clientId).maybeSingle(),
                db.from('welcome_templates').select('subtitle,sections').eq('trainer_id', user.id).maybeSingle(),
                db.from('profiles').select('full_name').eq('id', user.id).single(),
                db.from('trainer_clients').select('days_per_week').eq('trainer_id', user.id).eq('client_id', clientId).maybeSingle()
            ]);
            if (!active) return;
            if (g.error) { setMessage(g.error.message.includes('welcome') ? t('This feature is not set up yet.') : g.error.message); setGuide(null); return; }
            const loaded = (g.data as Guide | null) || null;
            if (loaded && /Bem-vind|Olá|Guia de|Parabéns/i.test(`${loaded.title} ${loaded.subtitle || ''} ${loaded.sections[0]?.body || ''}`)) setGuideLang('pt');
            setGuide(loaded);
            setMyTemplate(tpl.data as { subtitle: string | null; sections: WelcomeSection[] } | null);
            setCoachName(me.data?.full_name || '');
            setDays(link.data?.days_per_week ? String(link.data.days_per_week) : '3');
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId]);

    const vars = { name: firstName, coach: coachName || 'HC Performance', days };

    function startFrom(source: 'hc' | 'mine', exampleLang: string = guideLang) {
        const tpl = source === 'mine' && myTemplate ? { subtitle: myTemplate.subtitle || '', sections: myTemplate.sections } : defaultWelcomeTemplate(exampleLang);
        const title = source === 'mine' ? t('Welcome, {name}!', { name: firstName })
            : exampleLang === 'pt' ? `Bem-vindo(a), ${firstName}!` : `Welcome, ${firstName}!`;
        setGuide(g => ({
            client_id: clientId,
            title,
            subtitle: fillWelcome(tpl.subtitle, vars),
            sections: tpl.sections.map(s => ({ title: fillWelcome(s.title, vars), body: fillWelcome(s.body, vars) })),
            published: g?.published ?? false,
            updated_at: g?.updated_at ?? ''
        }));
        setDirty(true);
        setMessage('');
    }

    const update = (patch: Partial<Guide>) => { setGuide(g => g && { ...g, ...patch }); setDirty(true); };
    const updateSection = (i: number, patch: Partial<WelcomeSection>) =>
        update({ sections: guide!.sections.map((s, j) => j === i ? { ...s, ...patch } : s) });
    const move = (i: number, dir: -1 | 1) => {
        const list = [...guide!.sections];
        const j = i + dir;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        update({ sections: list });
    };

    async function save(publish?: boolean) {
        if (!guide) return;
        if (!guide.title.trim()) { setMessage(t('Add a title.')); return; }
        setBusy(true); setMessage('');
        const row = {
            client_id: clientId, title: guide.title.trim(), subtitle: guide.subtitle?.trim() || null,
            sections: guide.sections.filter(s => s.title.trim() || s.body.trim()),
            published: publish ?? guide.published, updated_at: new Date().toISOString()
        };
        const { error } = await supabase().from('welcome_guides').upsert(row, { onConflict: 'client_id' });
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setGuide(g => g && { ...g, ...row });
        setDirty(false);
        setMessage(row.published ? t('Saved. The client can see the guide in the app.') : t('Saved. Only you can see it until you share it with the client.'));
    }

    async function saveAsTemplate() {
        if (!guide) return;
        // Put the placeholders back, so the template works for any client.
        const back = (s: string) => {
            let out = s;
            if (firstName) out = out.split(firstName).join('{name}');
            if (coachName) out = out.split(coachName).join('{coach}');
            return out;
        };
        setBusy(true); setMessage('');
        const tpl = { subtitle: back(guide.subtitle || ''), sections: guide.sections.map(s => ({ title: back(s.title), body: back(s.body) })), updated_at: new Date().toISOString() };
        const { error } = await supabase().from('welcome_templates').upsert(tpl, { onConflict: 'trainer_id' });
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setMyTemplate(tpl);
        setMessage(t('Saved as your template. New guides can start from it.'));
    }

    async function remove() {
        if (!window.confirm(t('Delete this welcome guide?'))) return;
        setBusy(true);
        const { error } = await supabase().from('welcome_guides').delete().eq('client_id', clientId);
        setBusy(false);
        if (error) { setMessage(error.message); return; }
        setGuide(null); setDirty(false); setMessage('');
    }

    if (guide === undefined) return <p className="muted">{t('Loading...')}</p>;

    if (!guide) return <section className="card space-y-3">
        <h2 className="text-xl font-bold">📘 {t('Welcome guide')}</h2>
        <p className="muted text-sm">{t('A personal guide for {name}: what to expect, their focus, the first assessment and your rules. Edit it, share it in the app and print it as PDF.', { name: firstName })}</p>
        <div className="flex flex-wrap items-center gap-2">
            <select className="!w-auto" aria-label={t('Language')} value={guideLang} onChange={e => setGuideLang(e.target.value as 'en' | 'pt')}>
                <option value="en">English</option>
                <option value="pt">Português</option>
            </select>
            <button className="btn" onClick={() => startFrom('hc')}>✨ {t('Start from the example')}</button>
            {myTemplate && <button className="btn2" onClick={() => startFrom('mine')}>📄 {t('Start from my template')}</button>}
        </div>
        {message && <p className="text-sm text-amber-300">{message}</p>}
    </section>;

    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/welcome`;
    const wa = encodeURIComponent(t('Hi {name}! Your welcome guide is ready in the HC Performance app: {link}', { name: firstName, link }));

    return <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
                <h2 className="text-xl font-bold">📘 {t('Welcome guide')}</h2>
                <p className={`text-xs ${guide.published ? 'text-green-300' : 'text-slate-400'}`}>{guide.published ? `✓ ${t('Visible to the client')}` : t('Draft: only you can see it')}{dirty ? ` · ${t('unsaved changes')}` : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                <a className={`btn2 text-sm ${dirty ? 'pointer-events-none opacity-50' : ''}`} href={`/welcome?client=${clientId}`} target="_blank" rel="noopener">📄 {t('View / PDF')}</a>
                {guide.published && !dirty && <a className="btn2 text-sm" href={`https://wa.me/?text=${wa}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
            </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
            <div><label className="label">{t('Title')}</label><input value={guide.title} maxLength={200} onChange={e => update({ title: e.target.value })} /></div>
            <div><label className="label">{t('Subtitle')}</label><input value={guide.subtitle || ''} maxLength={300} onChange={e => update({ subtitle: e.target.value })} /></div>
        </div>
        <p className="text-xs text-slate-400">{t('Tip: start a line with "- " to make a bullet, and write **text** for bold. Leave an empty line between paragraphs.')}</p>

        {guide.sections.map((s, i) => <div key={i} className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="flex items-center gap-2">
                <input className="font-semibold" value={s.title} maxLength={200} placeholder={t('Section title')} onChange={e => updateSection(i, { title: e.target.value })} />
                <button className="btn2 !px-2 text-sm" aria-label={t('Move up')} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button className="btn2 !px-2 text-sm" aria-label={t('Move down')} disabled={i === guide.sections.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button className="btn2 !px-2 text-sm text-red-300" aria-label={t('Delete')} onClick={() => update({ sections: guide.sections.filter((_, j) => j !== i) })}>🗑</button>
            </div>
            <textarea rows={Math.min(14, Math.max(4, s.body.split('\n').length + 1))} maxLength={5000} value={s.body} onChange={e => updateSection(i, { body: e.target.value })} />
        </div>)}
        <button className="btn2 text-sm" disabled={guide.sections.length >= 30} onClick={() => update({ sections: [...guide.sections, { title: '', body: '' }] })}>+ {t('Add section')}</button>

        <div className="flex flex-wrap gap-2 border-t border-slate-700 pt-3">
            <button className="btn" disabled={busy} onClick={() => void save()}>{busy ? t('Saving...') : t('Save')}</button>
            {!guide.published
                ? <button className="btn2" disabled={busy} onClick={() => void save(true)}>👁 {t('Save and share with the client')}</button>
                : <button className="btn2" disabled={busy} onClick={() => void save(false)}>{t('Hide from the client')}</button>}
            <button className="btn2" disabled={busy} onClick={() => {
                const next = guideLang === 'en' ? 'pt' : 'en';
                if (!window.confirm(t('Replace the text with the example in {lang}? Your changes to this guide will be lost.', { lang: next === 'en' ? 'English' : 'Português' }))) return;
                setGuideLang(next);
                startFrom('hc', next);
            }}>🌐 {guideLang === 'en' ? 'Português' : 'English'}</button>
            <button className="btn2" disabled={busy} onClick={() => void saveAsTemplate()}>⭐ {t('Save as my template')}</button>
            <button className="rounded-lg border border-red-500/50 px-4 py-2 text-sm text-red-400" disabled={busy} onClick={() => void remove()}>{t('Delete')}</button>
        </div>
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
    </section>;
}

/** Student home: open the welcome guide (only when the coach shared it). */
export function WelcomeCard({ clientId }: { clientId: string }) {
    const { t } = useT();
    const [ready, setReady] = useState(false);
    useEffect(() => {
        void supabase().from('welcome_guides').select('client_id').eq('client_id', clientId).eq('published', true).maybeSingle()
            .then(({ data }) => setReady(!!data));
    }, [clientId]);
    if (!ready) return null;
    return <a href="/welcome" className="card flex items-center justify-between gap-3 border-teal-500/40 hover:border-teal-400">
        <span>
            <span className="block font-semibold">📘 {t('Your welcome guide')}</span>
            <span className="block text-sm text-slate-400">{t('What to expect, your focus and the rules of our training.')}</span>
        </span>
        <span className="text-teal-300 rtl:rotate-180">›</span>
    </a>;
}
