import 'server-only';
import webpush from 'web-push';
import { VAPID_PUBLIC_KEY } from '@/lib/push';

export type PushTarget = { endpoint: string; p256dh: string; auth: string; lang: string };
export type PushMessage = { title: string; body: string; url: string };

type Lang = 'en' | 'pt' | 'ar';
const TEXT: Record<string, Record<Lang, string>> = {
    workoutTitle: { en: 'Training day 💪', pt: 'Dia de treino 💪', ar: 'يوم التدريب 💪' },
    workoutBody: { en: 'Today: {day}. Open the app when you are ready.', pt: 'Hoje: {day}. Abra o app quando estiver pronto.', ar: 'اليوم: {day}. افتح التطبيق عندما تكون جاهزًا.' },
    checkinTitle: { en: 'Weekly check-in 📸', pt: 'Check-in semanal 📸', ar: 'التقييم الأسبوعي 📸' },
    checkinBody: { en: 'Take 2 minutes to send your weekly check-in and photos.', pt: 'Tire 2 minutos para enviar seu check-in e fotos da semana.', ar: 'خصص دقيقتين لإرسال تقييمك الأسبوعي وصورك.' },
    coachTitle: { en: 'Your day at HC Performance', pt: 'Seu dia no HC Performance', ar: 'يومك في HC Performance' },
    coachSessions: { en: '{count} sessions scheduled today', pt: '{count} treinos agendados hoje', ar: '{count} حصص مجدولة اليوم' },
    coachPackages: { en: '{count} packages need attention', pt: '{count} pacotes precisam de atenção', ar: '{count} باقات تحتاج انتباهًا' },
    coachPending: { en: '{count} new athletes waiting for approval', pt: '{count} alunos novos aguardando aprovação', ar: '{count} متدربين جدد بانتظار الموافقة' },
    testTitle: { en: 'Reminders are on ✅', pt: 'Lembretes ativados ✅', ar: 'التذكيرات مفعّلة ✅' },
    testBody: { en: 'This is how your reminders will look.', pt: 'É assim que seus lembretes vão aparecer.', ar: 'هكذا ستظهر تذكيراتك.' }
};

export function pushText(key: keyof typeof TEXT, lang: string, vars: Record<string, string | number> = {}) {
    const l: Lang = lang === 'pt' || lang === 'ar' ? lang : 'en';
    return TEXT[key][l].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export function pushConfigured() {
    return !!process.env.VAPID_PRIVATE_KEY;
}

/** Sends one notification. Returns 'gone' when the device no longer accepts notifications. */
export async function sendPush(target: PushTarget, message: PushMessage): Promise<'ok' | 'gone' | 'error'> {
    try {
        await webpush.sendNotification(
            { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
            JSON.stringify(message),
            {
                TTL: 12 * 3600,
                vapidDetails: { subject: 'https://hc-performance.vercel.app', publicKey: VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY || '' }
            }
        );
        return 'ok';
    } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) return 'gone';
        console.error('push failed', status);
        return 'error';
    }
}
