'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LANGS, useT, type Lang } from '@/lib/i18n';
import { FOOD_BY_ID, type Lang3 } from '@/lib/foods';
import { waNumber } from './WhatsAppReminders';
import { planMacros, type Meal } from './NutritionMeals';

const COPY: Record<Lang, { hello: string; intro: string; total: string; link: string; tick: string }> = {
    en: { hello: 'Hi {name}!', intro: 'Here is your meal plan 🍱', total: 'Day total', link: '📄 Full guide (PDF): {url}', tick: 'In the app, tap "I ate this meal" after each meal ✅' },
    pt: { hello: 'Oi {name}!', intro: 'Aqui está seu plano alimentar 🍱', total: 'Total do dia', link: '📄 Guia completo (PDF): {url}', tick: 'No app, toque em "Comi esta refeição" depois de cada refeição ✅' },
    ar: { hello: 'مرحبًا {name}!', intro: 'هذه خطة وجباتك 🍱', total: 'مجموع اليوم', link: '📄 الدليل الكامل (PDF): {url}', tick: 'في التطبيق، اضغط "تناولت هذه الوجبة" بعد كل وجبة ✅' },
};

export function mealPlanText(meals: Meal[], lang: Lang, firstName: string, url: string) {
    const c = COPY[lang];
    const L = (x: Lang3) => x[lang] || x.en;
    const lines = [firstName ? c.hello.replace('{name}', firstName) : '', c.intro, ''].filter((x, i) => x || i === 2);
    for (const meal of meals) {
        lines.push(`*${meal.time ? `${meal.time} · ` : ''}${meal.name}*`);
        for (const it of meal.items) {
            if ('text' in it) { lines.push(`• ${it.text}`); continue; }
            const food = FOOD_BY_ID.get(it.id);
            if (food) lines.push(`• ${L(food.name)}: ${it.g} ${food.ml ? 'ml' : 'g'}`);
        }
        if (meal.note) lines.push(`📝 ${meal.note}`);
        lines.push('');
    }
    const m = planMacros(meals);
    if (m.kcal > 0) lines.push(`${c.total}: ≈ ${Math.round(m.kcal)} kcal · P ${Math.round(m.p)} g · C ${Math.round(m.c)} g · G ${Math.round(m.f)} g`, '');
    lines.push(c.tick, '', c.link.replace('{url}', url));
    return lines.join('\n');
}

/** Coach: send the meal plan to the client on WhatsApp (meals as text + link to the nutrition PDF). */
export default function SendMealPlanWhatsApp({ clientId, meals }: { clientId: string; meals: Meal[] }) {
    const { t, lang: appLang } = useT();
    const [open, setOpen] = useState(false);
    const [phone, setPhone] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lang, setLang] = useState<Lang>(appLang as Lang);
    const [text, setText] = useState('');
    const [edited, setEdited] = useState(false);

    useEffect(() => {
        if (!open) return;
        let active = true;
        void (async () => {
            const db = supabase();
            const [info, person] = await Promise.all([
                db.from('client_info').select('phone').eq('client_id', clientId).maybeSingle(),
                db.from('profiles').select('full_name').eq('id', clientId).maybeSingle()
            ]);
            if (!active) return;
            setPhone((info.data as { phone: string | null } | null)?.phone || '');
            setFirstName((person.data?.full_name || '').trim().split(/\s+/)[0] || '');
        })();
        return () => { active = false; };
    }, [open, clientId]);

    useEffect(() => {
        if (edited || !open) return;
        setText(mealPlanText(meals, lang, firstName, `${window.location.origin}/nutrition-report`));
    }, [meals, lang, firstName, edited, open]);

    const number = waNumber(phone);
    if (!meals.length) return null;
    if (!open) return <button type="button" className="btn2 text-sm" onClick={() => setOpen(true)}>📲 {t('Send meal plan on WhatsApp')}</button>;

    return <div className="w-full space-y-3 rounded-xl border border-teal-500/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">📲 {t('Send meal plan on WhatsApp')}</h3>
            <button type="button" className="text-sm text-slate-400 underline" onClick={() => setOpen(false)}>{t('Close')}</button>
        </div>
        <select className="!w-auto text-sm" value={lang} aria-label={t('Language')} onChange={e => { setLang(e.target.value as Lang); setEdited(false); }}>
            {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        <textarea rows={10} maxLength={4000} value={text} onChange={e => { setText(e.target.value); setEdited(true); }} />
        <button type="button" className="btn" disabled={!text.trim()}
            onClick={() => window.open(`https://wa.me/${number}?text=${encodeURIComponent(text.trim())}`, '_blank', 'noopener')}>
            💬 {number ? t('Open WhatsApp chat') : t('Open WhatsApp and choose the contact')}
        </button>
        {!number && <p className="text-xs text-amber-300">{t('This client has no phone number. Add it in the client details to open the chat directly.')}</p>}
        <p className="text-xs text-slate-400">{t('Save the meal plan first: the message uses what is on the screen, the PDF link shows the saved plan.')}</p>
    </div>;
}
