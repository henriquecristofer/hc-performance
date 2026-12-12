'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, useT, type Lang } from '@/lib/i18n';
import { useBrand } from '@/lib/useBrand';
import { waNumber } from './WhatsAppReminders';

const PHOTO_KEY = 'hc-coach-photo';
const SIZE = 1080;

const CARD_TEXT: Record<Lang, string> = {
    en: 'Thank you for trusting me with your health and fitness journey.\n\nFrom today on, your goals are my goals too.\n\nStep by step we will build strength, healthy habits and confidence, with results that last.\n\nI am all in for your progress. Are you? Let\'s go!',
    pt: 'Agradeço por confiar em mim na sua jornada de saúde e treino.\n\nA partir de hoje, seus objetivos também são os meus.\n\nPasso a passo vamos construir força, hábitos saudáveis e confiança, com resultados que duram.\n\nMe comprometo 100% com a sua evolução. E você? Bora!',
    ar: 'شكرًا لثقتك بي في رحلتك نحو الصحة واللياقة.\n\nمن اليوم، أهدافك هي أهدافي أيضًا.\n\nخطوة بخطوة سنبني القوة والعادات الصحية والثقة، بنتائج تدوم.\n\nأنا ملتزم تمامًا بتقدمك. وأنت؟ يلا!'
};

const MESSAGES: Record<Lang, { base: string; form: string }> = {
    en: { base: 'Welcome, {name}! 🎉 So happy to have you on board.', form: 'Before our first session, please fill in this short health questionnaire (about 5 minutes):\n{link}' },
    pt: { base: 'Bem-vindo(a), {name}! 🎉 Muito feliz em ter você comigo.', form: 'Antes do nosso primeiro treino, preencha este questionário de saúde rapidinho (uns 5 minutos):\n{link}' },
    ar: { base: 'أهلًا بك يا {name}! 🎉 سعيد جدًا بانضمامك.', form: 'قبل أول حصة، يرجى تعبئة استبيان الصحة القصير هذا (حوالي 5 دقائق):\n{link}' }
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

/** Wrap text to a width; returns the lines (blank line between paragraphs). */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
    const out: string[] = [];
    text.split('\n').forEach(par => {
        if (!par.trim()) { out.push(''); return; }
        let line = '';
        for (const word of par.split(/\s+/)) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > width && line) { out.push(line); line = word; } else line = test;
        }
        out.push(line);
    });
    return out;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Coach: personalized welcome card for a new client (image) + WhatsApp message, optionally with the health questionnaire link. */
export default function CoachWelcomeCard({ clientId, clientName }: { clientId: string; clientName: string }) {
    const { t } = useT();
    const brand = useBrand(clientId);
    const canvas = useRef<HTMLCanvasElement>(null);
    const [lang, setLang] = useState<Lang>('en');
    const [text, setText] = useState(CARD_TEXT.en);
    const [photo, setPhoto] = useState('');
    const [phone, setPhone] = useState('');
    const [withForm, setWithForm] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState('');
    const first = clientName.trim().split(/\s+/)[0] || '';
    const coach = brand.coachName || 'HC Performance';
    const gold = /^#[0-9a-f]{6}$/i.test(brand.brandColor || '') ? brand.brandColor! : '#C9A24A';

    useEffect(() => {
        try { setPhoto(window.localStorage.getItem(PHOTO_KEY) || ''); } catch { /* ignore */ }
        void supabase().from('client_info').select('phone').eq('client_id', clientId).limit(1)
            .then(({ data }) => setPhone(((data?.[0] as { phone: string | null } | undefined)?.phone) || ''));
    }, [clientId]);

    useEffect(() => { setText(CARD_TEXT[lang]); }, [lang]);

    useEffect(() => {
        const el = canvas.current;
        if (!el) return;
        let cancelled = false;
        void (async () => {
            const [logo, face] = await Promise.all([loadImage(brand.logoUrl), photo ? loadImage(photo) : Promise.resolve(null)]);
            if (cancelled) return;
            const ctx = el.getContext('2d')!;
            const rtl = lang === 'ar';
            const font = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
            // Background
            const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
            bg.addColorStop(0, '#141414'); bg.addColorStop(1, '#050505');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, SIZE, SIZE);
            const glow = ctx.createRadialGradient(SIZE, 0, 0, SIZE, 0, 520);
            glow.addColorStop(0, `${gold}40`); glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow; ctx.fillRect(0, 0, SIZE, SIZE);
            ctx.strokeStyle = gold; ctx.lineWidth = 3; ctx.strokeRect(28, 28, SIZE - 56, SIZE - 56);
            // Logo
            if (logo) {
                const h = 120, w = Math.min(420, (logo.width / logo.height) * h);
                const lh = (w / logo.width) * logo.height;
                ctx.drawImage(logo, (SIZE - w) / 2, 70 + (h - lh) / 2, w, lh);
            }
            ctx.fillStyle = gold; ctx.fillRect(110, 215, SIZE - 220, 2);
            // Name
            ctx.textBaseline = 'alphabetic';
            ctx.direction = rtl ? 'rtl' : 'ltr';
            ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
            ctx.font = `800 64px ${font}`;
            ctx.fillText(`${first || t('Welcome')},`, SIZE / 2, 310);
            // Photo + text
            const top = 360, bottom = 830;
            let textX = 90, textW = SIZE - 180;
            if (face) {
                const pw = 360, ph = bottom - top;
                const px = rtl ? SIZE - 80 - pw : 80;
                ctx.save(); roundRect(ctx, px, top, pw, ph, 28); ctx.clip();
                const scale = Math.max(pw / face.width, ph / face.height);
                ctx.drawImage(face, px + (pw - face.width * scale) / 2, top + (ph - face.height * scale) / 2, face.width * scale, face.height * scale);
                ctx.restore();
                ctx.strokeStyle = gold; ctx.lineWidth = 3; roundRect(ctx, px, top, pw, ph, 28); ctx.stroke();
                textX = rtl ? 80 : px + pw + 40; textW = SIZE - 80 - pw - 40 - 80;
            }
            let size = 36, lines: string[] = [];
            for (; size >= 22; size -= 2) {
                ctx.font = `400 ${size}px ${font}`;
                lines = wrap(ctx, text, textW);
                if (lines.length * size * 1.35 <= bottom - top) break;
            }
            ctx.fillStyle = '#e8e8e8';
            ctx.textAlign = face ? (rtl ? 'right' : 'left') : 'center';
            const x = face ? (rtl ? textX + textW : textX) : SIZE / 2;
            const blockH = lines.length * size * 1.35;
            let y = top + Math.max(0, (bottom - top - blockH) / 2) + size;
            for (const line of lines) { if (line) ctx.fillText(line, x, y); y += line ? size * 1.35 : size * 0.7; }
            // Footer
            ctx.fillStyle = gold; ctx.fillRect(110, 880, SIZE - 220, 2);
            ctx.textAlign = 'center';
            ctx.font = `800 58px ${font}`; ctx.fillStyle = gold;
            ctx.fillText(coach, SIZE / 2, 960, SIZE - 160);
            ctx.font = `600 26px ${font}`; ctx.fillStyle = '#d4d4d4';
            ctx.fillText('PERSONAL TRAINER', SIZE / 2, 1005);
        })();
        return () => { cancelled = true; };
    }, [brand.logoUrl, photo, text, lang, first, coach, gold, t]);

    function pickPhoto(file: File) {
        const url = URL.createObjectURL(file);
        void loadImage(url).then(img => {
            URL.revokeObjectURL(url);
            if (!img) return;
            const max = 700, scale = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
            c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
            const data = c.toDataURL('image/jpeg', 0.85);
            setPhoto(data);
            try { window.localStorage.setItem(PHOTO_KEY, data); } catch { /* storage full: keep for this session */ }
        });
    }

    async function message(): Promise<string> {
        let msg = MESSAGES[lang].base.replace('{name}', first);
        if (withForm) {
            const { data, error: e } = await supabase().rpc('create_health_questionnaire', { p_client: clientId });
            if (e) throw e;
            msg += `\n\n${MESSAGES[lang].form.replace('{link}', `${window.location.origin}/health-form?code=${String(data)}&lang=${lang}`)}`;
        }
        return msg;
    }

    async function share() {
        const el = canvas.current;
        if (!el) return;
        setBusy(true); setError(''); setDone('');
        try {
            const msg = await message();
            const blob = await new Promise<Blob | null>(r => el.toBlob(r, 'image/png'));
            if (!blob) throw new Error('image');
            const file = new File([blob], `welcome-${first || 'client'}.png`, { type: 'image/png' });
            if (navigator.canShare?.({ files: [file] })) {
                try { await navigator.share({ files: [file], text: msg }); setDone(t('Shared.')); return; }
                catch (e) { if ((e as Error).name === 'AbortError') return; }
            }
            // Computer: download the image and open WhatsApp with the text; attach the image there.
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            window.open(`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
            setDone(t('The image was downloaded. Attach it in the WhatsApp chat that opened.'));
        } catch (e) {
            const m = (e as { message?: string })?.message || '';
            setError(m.includes('create_health_questionnaire') ? `${t('This feature is not set up yet.')} (${m})` : t(m || 'Something went wrong.'));
        } finally {
            setBusy(false);
        }
    }

    return <section className="card space-y-4">
        <div>
            <h3 className="text-lg font-bold">💌 {t('Welcome card')}</h3>
            <p className="text-sm text-slate-400">{t('A personal welcome image for {name}, with your logo and photo, to send on WhatsApp.', { name: first || t('the client') })}</p>
        </div>
        <canvas ref={canvas} width={SIZE} height={SIZE} className="w-full max-w-md rounded-xl border border-slate-700" aria-label={t('Welcome card preview')} />
        <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
                <span className="label">{t('Language')}</span>
                <select value={lang} onChange={e => setLang(e.target.value as Lang)}>
                    {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
            </label>
            <div className="space-y-1 text-sm">
                <span className="label">{t('Your photo')}</span>
                <div className="flex flex-wrap gap-2">
                    <label className="btn2 cursor-pointer text-sm">
                        📷 {photo ? t('Change photo') : t('Choose photo')}
                        <input type="file" accept="image/*" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickPhoto(f); }} />
                    </label>
                    {photo && <button type="button" className="btn2 text-sm" onClick={() => { setPhoto(''); try { window.localStorage.removeItem(PHOTO_KEY); } catch { /* ignore */ } }}>{t('Remove photo')}</button>}
                </div>
                <p className="text-xs text-slate-500">{t('Saved on this device for the next cards.')}</p>
            </div>
        </div>
        <label className="block space-y-1 text-sm">
            <span className="label">{t('Card text')}</span>
            <textarea rows={6} value={text} onChange={e => setText(e.target.value)} />
        </label>
        <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="!w-auto mt-1" checked={withForm} onChange={e => setWithForm(e.target.checked)} />
            <span>{t('Include the health questionnaire link in the message')}</span>
        </label>
        <button className="btn" disabled={busy} onClick={() => void share()}>{busy ? t('Preparing...') : `💬 ${t('Send on WhatsApp')}`}</button>
        {done && <p className="text-sm text-teal-300">{done}</p>}
        {error && <p className="text-sm text-amber-300">{error}</p>}
    </section>;
}
