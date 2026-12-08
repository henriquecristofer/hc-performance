// Messages after a session is cancelled (used in the app, WhatsApp, email and push notifications).

export type CancelResult = {
    reason: 'on_time' | 'late' | 'limit';
    counted: boolean;
    notice_hours: number;
    hours_before: number;
    has_package: boolean;
    package_name: string | null;
    sessions_left: number | null;
    expires_on: string | null;
    free_cancellations: number | null;
    free_left: number | null;
    client_id: string;
    client_name: string | null;
    coach_id: string;
    by_client: boolean;
    date: string;
    time: string | null;
};

type Lang = 'en' | 'pt' | 'ar';
const L = (lang: string): Lang => (lang === 'pt' || lang === 'ar' ? lang : 'en');

const TEXT = {
    hi: { en: 'Hi {name}!', pt: 'Olá {name}!', ar: 'مرحبًا {name}!' },
    onTime: {
        en: 'Your session on {when} was cancelled within the cancellation period and was not counted.',
        pt: 'Sua sessão de {when} foi cancelada dentro do prazo de cancelamento e não foi descontada.',
        ar: 'تم إلغاء جلستك في {when} ضمن مهلة الإلغاء ولم تُحتسب.'
    },
    late: {
        en: 'Your session on {when} was cancelled outside the cancellation period (at least {hours}h notice), so it was counted as a session given.',
        pt: 'Sua sessão de {when} foi cancelada fora do prazo de cancelamento (mínimo de {hours}h de antecedência), por isso foi contada como dada.',
        ar: 'تم إلغاء جلستك في {when} خارج مهلة الإلغاء (إشعار {hours} ساعة على الأقل)، لذلك احتُسبت كجلسة منفذة.'
    },
    limit: {
        en: 'Your session on {when} was cancelled. You have already used the {count} cancellations of your package, so it was counted as a session given.',
        pt: 'Sua sessão de {when} foi cancelada. Você já usou os {count} cancelamentos do seu pacote, por isso ela foi contada como dada.',
        ar: 'تم إلغاء جلستك في {when}. لقد استخدمت بالفعل {count} إلغاءات باقتك، لذلك احتُسبت كجلسة منفذة.'
    },
    noPackage: { en: 'Your session on {when} was cancelled.', pt: 'Sua sessão de {when} foi cancelada.', ar: 'تم إلغاء جلستك في {when}.' },
    left: { en: 'You have {left} valid sessions.', pt: 'Você tem {left} sessões válidas.', ar: 'لديك {left} جلسات صالحة.' },
    leftUntil: { en: 'You have {left} valid sessions until {date}.', pt: 'Você tem {left} sessões válidas até {date}.', ar: 'لديك {left} جلسات صالحة حتى {date}.' },
    freeLeft: { en: 'Cancellations left: {count}.', pt: 'Cancelamentos restantes: {count}.', ar: 'الإلغاءات المتبقية: {count}.' },
    at: { en: '{date} at {time}', pt: '{date} às {time}', ar: '{date} الساعة {time}' },
    coachTitle: { en: 'Session cancelled', pt: 'Sessão cancelada', ar: 'تم إلغاء الجلسة' },
    coachOnTime: { en: '{name} cancelled {when} on time (not counted).', pt: '{name} cancelou {when} dentro do prazo (não descontada).', ar: 'ألغى {name} جلسة {when} ضمن المهلة (لم تُحتسب).' },
    coachLate: { en: '{name} cancelled {when} late (counted).', pt: '{name} cancelou {when} fora do prazo (descontada).', ar: 'ألغى {name} جلسة {when} متأخرًا (احتُسبت).' },
    coachLimit: { en: '{name} cancelled {when}: no cancellations left (counted).', pt: '{name} cancelou {when}: sem cancelamentos restantes (descontada).', ar: 'ألغى {name} جلسة {when}: لا إلغاءات متبقية (احتُسبت).' },
    coachLeft: { en: '{left} sessions left.', pt: 'Restam {left} sessões.', ar: 'متبقي {left} جلسات.' }
} as const;

function fill(s: string, vars: Record<string, string | number>) {
    return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** dd.mm.yyyy */
export function shortDate(key: string) {
    const [y, m, d] = key.split('-');
    return `${d}.${m}.${y}`;
}

function when(r: CancelResult, lang: Lang) {
    const date = shortDate(r.date);
    return r.time ? fill(TEXT.at[lang], { date, time: r.time }) : date;
}

/** Message for the client (WhatsApp, email, push, and the screen). */
export function clientCancelMessage(r: CancelResult, language: string, withGreeting = true) {
    const lang = L(language);
    const w = when(r, lang);
    const parts: string[] = [];
    const first = (r.client_name || '').trim().split(' ')[0];
    if (withGreeting && first) parts.push(fill(TEXT.hi[lang], { name: first }));
    if (!r.has_package) {
        parts.push(fill(TEXT.noPackage[lang], { when: w }));
    } else {
        parts.push(fill(TEXT[r.reason === 'on_time' ? 'onTime' : r.reason === 'late' ? 'late' : 'limit'][lang],
            { when: w, hours: r.notice_hours, count: r.free_cancellations ?? 0 }));
        if (r.sessions_left !== null) {
            parts.push(r.expires_on
                ? fill(TEXT.leftUntil[lang], { left: r.sessions_left, date: shortDate(r.expires_on) })
                : fill(TEXT.left[lang], { left: r.sessions_left }));
        }
        if (r.free_left !== null && r.reason === 'on_time') parts.push(fill(TEXT.freeLeft[lang], { count: r.free_left }));
    }
    return parts.join(' ') + (withGreeting ? '\n\nHC Performance' : '');
}

/** Short notification for the coach when the client cancels in the app. */
export function coachCancelMessage(r: CancelResult, language: string) {
    const lang = L(language);
    const vars = { name: r.client_name || '', when: when(r, lang) };
    const main = fill(TEXT[r.reason === 'on_time' ? 'coachOnTime' : r.reason === 'late' ? 'coachLate' : 'coachLimit'][lang], vars);
    const left = r.has_package && r.sessions_left !== null ? ` ${fill(TEXT.coachLeft[lang], { left: r.sessions_left })}` : '';
    return { title: TEXT.coachTitle[lang], body: main + left };
}

export function clientPushTitle(language: string) {
    return TEXT.coachTitle[L(language)];
}
