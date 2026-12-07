'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT, type Lang } from '@/lib/i18n';
import { dateKey } from './TrainingCalendar';

/** One message per day, the same for everyone on that date. */
const QUOTES: Record<Lang, string>[] = [
    { en: 'Small steps every day become big results.', pt: 'Pequenos passos todo dia viram grandes resultados.', ar: 'الخطوات الصغيرة كل يوم تصنع نتائج كبيرة.' },
    { en: 'You do not need to be perfect, just consistent.', pt: 'Você não precisa ser perfeito, só constante.', ar: 'لا تحتاج أن تكون مثاليًا، فقط مواظبًا.' },
    { en: 'The hardest part is showing up. You already did it.', pt: 'O mais difícil é aparecer. Você já fez isso.', ar: 'أصعب جزء هو الحضور. وقد فعلتَه بالفعل.' },
    { en: 'Strength is built one rep at a time.', pt: 'A força é construída uma repetição de cada vez.', ar: 'القوة تُبنى تكرارًا بعد تكرار.' },
    { en: 'Train today for the body you want tomorrow.', pt: 'Treine hoje pelo corpo que você quer amanhã.', ar: 'تدرّب اليوم من أجل الجسم الذي تريده غدًا.' },
    { en: 'Discipline beats motivation. Start, and the energy follows.', pt: 'Disciplina vence motivação. Comece, e a energia vem.', ar: 'الانضباط يتفوق على الحماس. ابدأ وستأتي الطاقة.' },
    { en: 'Every workout counts, even the short ones.', pt: 'Todo treino conta, até os curtos.', ar: 'كل تمرين له قيمة، حتى القصير منه.' },
    { en: 'Progress, not perfection.', pt: 'Progresso, não perfeição.', ar: 'التقدم وليس الكمال.' },
    { en: 'Your only competition is who you were yesterday.', pt: 'Sua única competição é quem você foi ontem.', ar: 'منافسك الوحيد هو نفسك بالأمس.' },
    { en: 'Rest is part of the plan. Recover well and come back stronger.', pt: 'Descanso faz parte do plano. Recupere bem e volte mais forte.', ar: 'الراحة جزء من الخطة. تعافَ جيدًا وعُد أقوى.' },
    { en: 'One more set. One more rep. One more step.', pt: 'Mais uma série. Mais uma repetição. Mais um passo.', ar: 'مجموعة أخرى. تكرار آخر. خطوة أخرى.' },
    { en: 'Good technique first, then the weight.', pt: 'Primeiro a boa técnica, depois a carga.', ar: 'الأداء الصحيح أولًا، ثم الوزن.' },
    { en: 'The results you want are on the other side of consistency.', pt: 'Os resultados que você quer estão do outro lado da constância.', ar: 'النتائج التي تريدها تأتي بعد الاستمرارية.' },
    { en: 'Sleep, water, training. Repeat.', pt: 'Sono, água, treino. Repita.', ar: 'نوم، ماء، تمرين. ثم كرّر.' },
    { en: 'Be proud of how far you have come.', pt: 'Tenha orgulho de quanto você já evoluiu.', ar: 'كن فخورًا بما وصلت إليه.' },
    { en: 'A good day starts with a good workout.', pt: 'Um bom dia começa com um bom treino.', ar: 'اليوم الجيد يبدأ بتمرين جيد.' },
    { en: 'Hard sessions build a strong mind.', pt: 'Treinos difíceis constroem uma mente forte.', ar: 'الحصص الصعبة تبني عقلًا قويًا.' },
    { en: 'Focus on today. Tomorrow takes care of itself.', pt: 'Foque no hoje. O amanhã se resolve.', ar: 'ركّز على اليوم، والغد سيأتي بخيره.' },
    { en: 'Your body can do it. Convince your mind.', pt: 'Seu corpo consegue. Convença sua mente.', ar: 'جسمك يستطيع. أقنع عقلك.' },
    { en: 'Every rep is an investment in your health.', pt: 'Cada repetição é um investimento na sua saúde.', ar: 'كل تكرار استثمار في صحتك.' },
    { en: 'Slow progress is still progress.', pt: 'Progresso lento continua sendo progresso.', ar: 'التقدم البطيء يبقى تقدمًا.' },
    { en: 'Show up for yourself today.', pt: 'Apareça por você hoje.', ar: 'احضر من أجل نفسك اليوم.' },
    { en: 'Strong body, clear mind.', pt: 'Corpo forte, mente leve.', ar: 'جسم قوي، عقل صافٍ.' },
    { en: 'The workout you skip is the one you regret.', pt: 'O treino que você pula é o que você se arrepende.', ar: 'التمرين الذي تتركه هو الذي تندم عليه.' },
    { en: 'Breathe, focus, lift.', pt: 'Respire, foque, levante.', ar: 'تنفّس، ركّز، وارفع.' },
    { en: 'Habits make champions.', pt: 'Hábitos formam campeões.', ar: 'العادات تصنع الأبطال.' },
    { en: 'Today is a good day to get a little better.', pt: 'Hoje é um bom dia para ficar um pouco melhor.', ar: 'اليوم يوم جيد لتصبح أفضل قليلًا.' },
    { en: 'Trust the process. Your coach has a plan.', pt: 'Confie no processo. Seu coach tem um plano.', ar: 'ثق بالعملية. مدربك لديه خطة.' },
    { en: 'Energy comes from moving, not from waiting.', pt: 'A energia vem do movimento, não da espera.', ar: 'الطاقة تأتي من الحركة لا من الانتظار.' },
    { en: 'Finish what you started.', pt: 'Termine o que você começou.', ar: 'أكمل ما بدأته.' },
    { en: 'You are stronger than last month. Keep going.', pt: 'Você está mais forte que no mês passado. Continue.', ar: 'أنت أقوى من الشهر الماضي. استمر.' }
];

function quoteOfDay(date: Date) {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    return QUOTES[day % QUOTES.length];
}

type Today = { title: string; done: boolean } | 'rest' | null;

/** Student home: daily message plus today's workout. Tapping opens the calendar on today. */
export default function DailyMotivation({ clientId, onOpen }: { clientId: string; onOpen: () => void }) {
    const { t, lang, locale } = useT();
    const [today, setToday] = useState<Today>(null);
    const now = new Date();
    const quote = quoteOfDay(now);

    useEffect(() => {
        let active = true;
        async function load() {
            const db = supabase();
            const start = new Date(); start.setHours(0, 0, 0, 0);
            const [sched, sess] = await Promise.all([
                db.from('scheduled_workouts').select('workout_days(title)').eq('client_id', clientId).eq('scheduled_date', dateKey(new Date())).limit(1),
                db.from('workout_sessions').select('id', { count: 'exact', head: true })
                    .eq('client_id', clientId).not('completed_at', 'is', null).gte('completed_at', start.toISOString())
            ]);
            if (!active) return;
            const row = (sched.data || [])[0] as { workout_days: { title: string } | { title: string }[] | null } | undefined;
            const day = Array.isArray(row?.workout_days) ? row?.workout_days[0] : row?.workout_days;
            setToday(row ? { title: day?.title || t('Workout'), done: (sess.count ?? 0) > 0 } : 'rest');
        }
        void load();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId]);

    return (
        <button type="button" onClick={onOpen}
            className="w-full text-start rounded-2xl border border-teal-500/40 bg-gradient-to-br from-teal-500/20 via-slate-900 to-slate-900 p-5 md:p-6 space-y-4 transition hover:border-teal-400 active:scale-[0.99]">
            <p className="text-xs font-semibold tracking-widest text-teal-400">
                {t('TODAY')} · {now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <p className="text-xl md:text-2xl font-bold leading-snug">“{quote[lang] || quote.en}”</p>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/70 p-3">
                <div className="min-w-0">
                    {today === null && <p className="text-slate-400">{t('Loading...')}</p>}
                    {today === 'rest' && <p className="font-semibold">💤 {t('Rest day')}</p>}
                    {today && today !== 'rest' && <>
                        <p className="text-xs text-slate-400">{t("Today's training")}</p>
                        <p className="font-semibold truncate">{today.done ? '✓ ' : '🏋️ '}{today.title}</p>
                    </>}
                </div>
                <span className="shrink-0 text-sm font-semibold text-teal-300">{t('See my plan')} <span className="inline-block rtl:rotate-180">›</span></span>
            </div>
        </button>
    );
}
