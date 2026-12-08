// Default welcome guide (the coach edits it for each client).
// Placeholders: {name} = client's first name, {coach} = coach's name, {days} = training days per week.
// Formatting in the text: a line starting with "- " is a bullet; **text** is bold.

export type WelcomeSection = { title: string; body: string };
export type WelcomeTemplate = { subtitle: string; sections: WelcomeSection[] };

const PT: WelcomeTemplate = {
    subtitle: 'Guia de Orientações, Alinhamento e Regras do Acompanhamento | {coach}',
    sections: [
        {
            title: '1. Parabéns pela escolha e o que esperar do acompanhamento',
            body: 'Olá, {name}! É uma grande satisfação ter você no meu time de alunos. Decidir treinar {days} vezes por semana é um passo importante e mostra o quanto você está comprometido(a) com a sua saúde, bem-estar e evolução física.\n\nAo iniciar este acompanhamento, você pode esperar dedicação, profissionalismo e um planejamento voltado totalmente para os seus objetivos. Meu papel é guiar cada passo seu com segurança, eficiência e atenção aos detalhes, para que cada treino seja produtivo.'
        },
        {
            title: '2. O seu foco',
            body: 'Com base na nossa conversa, estes serão os seus focos principais:\n- **Objetivo principal:** (ex.: ganhar força e massa muscular)\n- **Pontos de atenção:** (ex.: postura, mobilidade de quadril, dor lombar)\n- **Meta para os próximos 3 meses:** (ex.: reduzir 3% de gordura e melhorar o agachamento)'
        },
        {
            title: '3. O primeiro encontro: avaliação inicial',
            body: 'No nosso primeiro treino, antes de avançarmos, faremos uma avaliação completa para entender exatamente como está a sua condição física hoje. Essa etapa é fundamental para personalizar a sua jornada e respeitar os seus limites.\n\nNesta sessão faremos:\n- **Avaliação de composição corporal:** InBody ou dobras cutâneas e medidas.\n- **Teste cardiorrespiratório:** resposta ao esforço na esteira ou bike.\n- **Testes de core:** abdominal e prancha, para força e estabilidade.\n- **Gravação de vídeos:** registro dos movimentos para análise técnica e acompanhamento da sua evolução.'
        },
        {
            title: '4. Compromisso mútuo e reserva de horário',
            body: 'Quando você contrata o meu serviço, não está pagando apenas pelos minutos em que estamos treinando, mas **reservando um horário exclusivo na minha agenda**. Aquele espaço é inteiramente seu.\n\nDa mesma forma, o meu compromisso é estar 100% presente, pontual e focado em entregar o melhor em cada sessão.'
        },
        {
            title: '5. Regras do serviço',
            body: 'Para mantermos uma relação transparente e organizada, combinamos algumas regras simples:\n- **Data de vencimento:** o pagamento vence todo dia **4 de cada mês**.\n- **Cancelamentos:** avise com pelo menos **24 horas** de antecedência. Cancelamentos com menos tempo contam como sessão dada.\n- **Atrasos:** o horário da sessão é mantido; atrasos reduzem o tempo de treino.\n- **Pagamento em atraso:** o acesso ao app pode ser pausado até a regularização.'
        },
        {
            title: '6. Próximos passos',
            body: '- Baixe o app e confira o seu treino e o calendário.\n- Ative as notificações para receber os lembretes de treino.\n- Qualquer dúvida, fale comigo pelo WhatsApp.\n\nVamos juntos! 💪\n{coach}'
        }
    ]
};

const EN: WelcomeTemplate = {
    subtitle: 'Guidelines, Alignment and Coaching Rules | {coach}',
    sections: [
        {
            title: '1. Congratulations and what to expect',
            body: 'Hi {name}! It is a real pleasure to have you on my team. Deciding to train {days} times a week is an important step and shows how committed you are to your health, well-being and progress.\n\nFrom now on you can expect dedication, professionalism and a plan built entirely around your goals. My role is to guide every step with safety, efficiency and attention to detail, so every session is productive.'
        },
        {
            title: '2. Your focus',
            body: 'Based on our conversation, these will be your main focus points:\n- **Main goal:** (e.g. build strength and muscle)\n- **Points of attention:** (e.g. posture, hip mobility, lower back)\n- **Goal for the next 3 months:** (e.g. reduce body fat by 3% and improve the squat)'
        },
        {
            title: '3. The first session: initial assessment',
            body: 'In our first session, before moving on, we will do a complete assessment to understand exactly where you are today. This step is essential to personalise your journey and respect your limits.\n\nIn this session we will do:\n- **Body composition:** InBody or skinfolds and measurements.\n- **Cardio test:** response to effort on the treadmill or bike.\n- **Core tests:** abs and plank, for strength and stability.\n- **Video recording:** movements recorded for technical analysis and to follow your progress.'
        },
        {
            title: '4. Mutual commitment and booked time',
            body: 'When you hire my service you are not only paying for the minutes we train, but **booking an exclusive time in my schedule**. That slot is entirely yours.\n\nIn the same way, my commitment is to be 100% present, on time and focused on giving my best in every session.'
        },
        {
            title: '5. Service rules',
            body: 'To keep things clear and organised, we agree on a few simple rules:\n- **Due date:** payment is due on the **4th of every month**.\n- **Cancellations:** give at least **24 hours** notice. Later cancellations count as a session given.\n- **Lateness:** the session time is kept; arriving late shortens the session.\n- **Late payment:** app access may be paused until the payment is made.'
        },
        {
            title: '6. Next steps',
            body: '- Download the app and check your program and calendar.\n- Turn on notifications to get your workout reminders.\n- Any question, message me on WhatsApp.\n\nLet\'s do this! 💪\n{coach}'
        }
    ]
};

export function defaultWelcomeTemplate(lang: string): WelcomeTemplate {
    return lang === 'pt' ? PT : EN;
}

export function fillWelcome(text: string, vars: { name: string; coach: string; days: string }) {
    return text.replace(/\{(name|coach|days)\}/g, (_, k: 'name' | 'coach' | 'days') => vars[k]);
}
