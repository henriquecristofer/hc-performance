'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { DEFAULT_LOGO, logoUrl } from '@/lib/useBrand';
import { applyBrandColor, colorFromImage, HC_GOLD, isHexColor } from '@/lib/brandColor';

type Form = {
    instagram: string; slug: string; headline: string; bio: string; services: string; whatsapp: string;
    published: boolean; logo_path: string | null; brand_color: string | null;
};
const EMPTY: Form = { instagram: '', slug: '', headline: '', bio: '', services: '', whatsapp: '', published: false, logo_path: null, brand_color: null };

/** The coach's logo and Instagram (used on PDFs and in the app for their clients) and their public page. */
export default function CoachBrand({ coachId }: { coachId: string }) {
    const { t } = useT();
    const [form, setForm] = useState<Form>(EMPTY);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let active = true;
        void supabase().from('coach_brand').select('instagram,slug,headline,bio,services,whatsapp,published,logo_path,brand_color')
            .eq('trainer_id', coachId).maybeSingle().then(({ data, error }) => {
                if (!active) return;
                if (error) setMessage(error.message);
                if (data) setForm({
                    instagram: data.instagram || '', slug: data.slug || '', headline: data.headline || '', bio: data.bio || '',
                    services: data.services || '', whatsapp: data.whatsapp || '', published: !!data.published, logo_path: data.logo_path, brand_color: data.brand_color || null
                });
                setLoaded(true);
            });
        return () => { active = false; };
    }, [coachId]);

    const set = (k: keyof Form, v: string | boolean) => setForm(f => ({ ...f, [k]: v }));
    const pageUrl = form.slug && typeof window !== 'undefined' ? `${window.location.origin}/c/${form.slug}` : '';

    async function save(next: Form = form) {
        setBusy(true); setMessage('');
        const instagram = next.instagram.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
        const slug = next.slug.trim().toLowerCase();
        const whatsapp = next.whatsapp.replace(/\D/g, '');
        if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) { setBusy(false); setMessage(t('Check the Instagram username.')); return; }
        if (slug && !/^[a-z0-9-]{3,40}$/.test(slug)) { setBusy(false); setMessage(t('Page address: 3-40 lowercase letters, numbers or hyphens.')); return; }
        if (whatsapp && (whatsapp.length < 6 || whatsapp.length > 15)) { setBusy(false); setMessage(t('WhatsApp: numbers only, with country code (e.g. 97455551234).')); return; }
        if (next.published && !slug) { setBusy(false); setMessage(t('Choose a page address before publishing.')); return; }
        const { error } = await supabase().from('coach_brand').upsert({
            trainer_id: coachId, instagram: instagram || null, slug: slug || null,
            headline: next.headline.trim() || null, bio: next.bio.trim() || null, services: next.services.trim() || null,
            whatsapp: whatsapp || null, published: next.published, logo_path: next.logo_path, brand_color: isHexColor(next.brand_color) ? next.brand_color.toLowerCase() : null, updated_at: new Date().toISOString()
        });
        setBusy(false);
        if (error) {
            setMessage(error.code === '23505' ? t('This page address is already taken. Choose another.') : error.message);
            return;
        }
        setForm({ ...next, instagram, slug, whatsapp });
        applyBrandColor(next.brand_color);
        setMessage(t('Saved successfully'));
    }

    async function uploadLogo(file: File) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setMessage(t('Use a PNG, JPG or WebP image.')); return; }
        if (file.size > 2 * 1024 * 1024) { setMessage(t('The image must be 2 MB or smaller.')); return; }
        setBusy(true); setMessage('');
        const db = supabase();
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${coachId}/logo-${Date.now()}.${ext}`;
        const up = await db.storage.from('brand-logos').upload(path, file, { contentType: file.type });
        if (up.error) { setBusy(false); setMessage(up.error.message); return; }
        const old = form.logo_path;
        // New logo: suggest its main colour when the coach has not chosen one yet.
        const suggested = form.brand_color ? null : await colorFromImage(logoUrl(path));
        await save({ ...form, logo_path: path, brand_color: suggested || form.brand_color });
        if (suggested) setMessage(t('Saved. The app colour now follows your logo. You can change it below.'));
        if (old) await db.storage.from('brand-logos').remove([old]);
    }

    async function removeLogo() {
        const old = form.logo_path;
        await save({ ...form, logo_path: null });
        if (old) await supabase().storage.from('brand-logos').remove([old]);
    }

    if (!loaded) return <div className="card"><p className="muted">{t('Loading...')}</p></div>;
    const field = 'label text-xs text-slate-300';

    return <div className="space-y-5">
        <div className="card space-y-4">
            <div>
                <h2 className="text-xl font-bold">{t('My brand')}</h2>
                <p className="muted text-sm">{t('Your logo and Instagram appear on PDFs and reports, and in the app for your clients.')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-24 w-48 items-center justify-center rounded-xl border border-slate-700 bg-black p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={form.logo_path ? logoUrl(form.logo_path) : DEFAULT_LOGO} alt={t('Logo')} className="max-h-full max-w-full object-contain" />
                </div>
                <div className="space-y-2">
                    <label className="btn2 inline-block cursor-pointer text-sm">
                        {form.logo_path ? t('Change logo') : t('Upload logo')}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={busy}
                            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadLogo(f); }} />
                    </label>
                    {form.logo_path && <button className="btn2 block text-sm" disabled={busy} onClick={() => void removeLogo()}>{t('Use the HC Performance logo')}</button>}
                    <p className="text-xs text-slate-400">{t('PNG with transparent background works best. Max 2 MB.')}</p>
                </div>
            </div>
            <div className="space-y-2">
                <label className={field}>{t('App colour')}</label>
                <p className="text-xs text-slate-400">{t('Buttons and highlights in the app, for you and your clients.')}</p>
                <div className="flex flex-wrap items-center gap-2">
                    <input type="color" className="!h-11 !w-16 !p-1" value={form.brand_color || HC_GOLD} disabled={busy}
                        onChange={e => { setForm(f => ({ ...f, brand_color: e.target.value })); applyBrandColor(e.target.value); }} />
                    <button className="btn text-sm" disabled={busy} onClick={() => void save()}>{t('Save colour')}</button>
                    {form.logo_path && <button className="btn2 text-sm" disabled={busy} onClick={() => void (async () => {
                        const c = await colorFromImage(logoUrl(form.logo_path));
                        if (!c) { setMessage(t('Could not find a clear colour in the logo. Choose one by hand.')); return; }
                        setForm(f => ({ ...f, brand_color: c })); applyBrandColor(c);
                        setMessage(t('Colour taken from your logo. Tap "Save colour" to keep it.'));
                    })()}>{t('Take from my logo')}</button>}
                    {form.brand_color && <button className="btn2 text-sm" disabled={busy} onClick={() => void save({ ...form, brand_color: null })}>{t('HC gold')}</button>}
                </div>
            </div>
            <div>
                <label className={field}>{t('Instagram username')}</label>
                <input value={form.instagram} onChange={e => set('instagram', e.target.value)} placeholder="@yourname" dir="ltr" maxLength={60} />
            </div>
        </div>

        <div className="card space-y-4">
            <div>
                <h2 className="text-xl font-bold">{t('My public page')}</h2>
                <p className="muted text-sm">{t('A page for your Instagram bio: who you are, what you offer, and a button to sign up with you.')}</p>
            </div>
            <div>
                <label className={field}>{t('Page address')}</label>
                <div className="flex items-center gap-1" dir="ltr">
                    <span className="text-sm text-slate-400">/c/</span>
                    <input value={form.slug} onChange={e => set('slug', e.target.value.toLowerCase())} placeholder="henrique" maxLength={40} />
                </div>
            </div>
            <div><label className={field}>{t('Headline')}</label>
                <input value={form.headline} onChange={e => set('headline', e.target.value)} maxLength={120} placeholder={t('e.g. Private personal training in Doha')} /></div>
            <div><label className={field}>{t('About you')}</label>
                <textarea value={form.bio} onChange={e => set('bio', e.target.value)} maxLength={1500} rows={4} /></div>
            <div><label className={field}>{t('What you offer (one per line)')}</label>
                <textarea value={form.services} onChange={e => set('services', e.target.value)} maxLength={1500} rows={4}
                    placeholder={t('e.g. Personal training at home or in the gym')} /></div>
            <div><label className={field}>{t('WhatsApp (with country code)')}</label>
                <input value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} placeholder="97455551234" dir="ltr" inputMode="tel" maxLength={20} />
                <p className="text-xs text-slate-400 mt-1">{t('Your clients see a "Message my coach" button in the app with this number. It also appears on your public page.')}</p></div>
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={form.published} onChange={e => set('published', e.target.checked)} />
                {t('Page visible to everyone')}
            </label>
            {pageUrl && form.published && <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 p-3 text-sm space-y-2">
                <p>{t('Put this link in your Instagram bio:')}</p>
                <p className="break-all font-semibold text-teal-200" dir="ltr">{pageUrl}</p>
                <div className="flex flex-wrap gap-2">
                    <button className="btn2 text-sm" onClick={() => {
                        void navigator.clipboard?.writeText(pageUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
                    }}>{copied ? t('Copied') : t('Copy link')}</button>
                    <a className="btn2 text-sm" href={pageUrl} target="_blank" rel="noopener noreferrer">{t('Open page')}</a>
                </div>
            </div>}
        </div>

        <div className="flex items-center gap-3">
            <button className="btn" disabled={busy} onClick={() => void save()}>{busy ? t('Saving...') : t('Save')}</button>
            {message && <p role="status" className="text-sm text-amber-200">{message}</p>}
        </div>
    </div>;
}
