// Motivational messages that go with a workout PDF, by program theme, in the three app languages.
import type { Lang3 } from './foods';

export type Theme = 'Travel' | 'Hypertrophy' | 'Strength' | 'Fat Loss' | 'HIIT' | 'HYROX' | 'Endurance' | 'Mobility' | 'General Fitness' | 'Ramadan' | 'Sport' | 'Longevity' | 'Recovery';
export const THEMES: Theme[] = ['General Fitness', 'Travel', 'Hypertrophy', 'Strength', 'Fat Loss', 'HIIT', 'HYROX', 'Endurance', 'Mobility', 'Ramadan', 'Sport', 'Longevity', 'Recovery'];

const L = (en: string, pt: string, ar: string): Lang3 => ({ en, pt, ar });

export const MESSAGES: Record<Theme, Lang3[]> = {
    'Ramadan': [
        L('Ramadan Kareem! This month the goal is to keep what you built, not to break records. Short sessions, plenty of water between iftar and suhoor, protein at both meals and good sleep. Your strength will be waiting for you after Eid.',
          'Ramadan Kareem! Neste mês o objetivo é manter o que você construiu, não bater recordes. Treinos curtos, bastante água entre o iftar e o suhoor, proteína nas duas refeições e sono em dia. Sua força vai estar te esperando depois do Eid.',
          'رمضان كريم! هدف هذا الشهر هو الحفاظ على ما بنيته، لا تحطيم الأرقام. حصص قصيرة، وماء كثير بين الإفطار والسحور، وبروتين في الوجبتين، ونوم جيد. قوتك ستنتظرك بعد العيد.'),
        L('Fasting and training can go together. Listen to your body, train at the time that gives you the most energy and keep it consistent. Small sessions this month make a big difference after Ramadan. Ramadan Mubarak!',
          'Jejum e treino podem andar juntos. Escute seu corpo, treine no horário em que você tem mais energia e mantenha a constância. Treinos pequenos neste mês fazem uma grande diferença depois do Ramadã. Ramadan Mubarak!',
          'الصيام والتمرين يمكن أن يجتمعا. استمع لجسمك، وتمرن في الوقت الذي تكون فيه طاقتك أعلى، وحافظ على الاستمرارية. الحصص الصغيرة هذا الشهر تصنع فرقا كبيرا بعد رمضان. رمضان مبارك!'),
    ],
    'Sport': [
        L('Stronger in the gym, better on the court. This plan protects your shoulders, elbows and knees and makes you faster in every change of direction. See you at the next match!',
          'Mais forte na academia, melhor na quadra. Este plano protege seus ombros, cotovelos e joelhos e te deixa mais rápido em cada troca de direção. Nos vemos na próxima partida!',
          'أقوى في النادي، أفضل في الملعب. هذه الخطة تحمي كتفيك ومرفقيك وركبتيك وتجعلك أسرع في كل تغيير اتجاه. نراك في المباراة القادمة!'),
    ],
    'Longevity': [
        L('Every session is an investment in your independence and quality of life. Move with control, respect your body and celebrate each small improvement. Strength and balance are for every age!',
          'Cada treino é um investimento na sua independência e qualidade de vida. Mova-se com controle, respeite seu corpo e comemore cada pequena melhora. Força e equilíbrio são para todas as idades!',
          'كل حصة استثمار في استقلاليتك وجودة حياتك. تحرك بتحكم، واحترم جسمك، واحتفل بكل تحسن صغير. القوة والتوازن لكل الأعمار!'),
    ],
    'Recovery': [
        L('Recovery is part of training. This plan lets your body rest and adapt while you keep moving. Go easy, focus on good technique and come back stronger.',
          'Recuperar também é treinar. Este plano deixa seu corpo descansar e se adaptar enquanto você continua se movimentando. Vá com calma, foque na boa técnica e volte mais forte.',
          'التعافي جزء من التدريب. هذه الخطة تمنح جسمك الراحة والتكيف بينما تواصل الحركة. خذها بهدوء، وركز على الأداء الصحيح، وعد أقوى.'),
    ],
    'Travel': [
        L('Travelling is no reason to stop. This plan is short and simple so you keep your strength and come back ready to keep progressing. Two or three sessions a week are enough: consistency beats perfection. Enjoy the trip!',
          'Viajar não é motivo para parar. Este plano é curto e simples para você manter a força e voltar pronto para continuar evoluindo. Dois ou três treinos por semana já bastam: constância vale mais que perfeição. Aproveite a viagem!',
          'السفر ليس سببا للتوقف. هذه الخطة قصيرة وبسيطة لتحافظ على قوتك وتعود جاهزا لمواصلة التقدم. حصتان أو ثلاث في الأسبوع تكفي: الاستمرارية أهم من الكمال. استمتع برحلتك!'),
        L('New city, same goal. Keep the weights you normally use, do the sessions in this plan and you will come back exactly where you left off. Every workout away from home is a win.',
          'Cidade nova, mesmo objetivo. Mantenha as cargas que você já usa, faça os treinos deste plano e você volta exatamente de onde parou. Cada treino fora de casa é uma vitória.',
          'مدينة جديدة، والهدف نفسه. حافظ على الأوزان التي تستخدمها عادة، والتزم بحصص هذه الخطة وستعود من حيث توقفت تماما. كل تمرين بعيدا عن المنزل هو انتصار.'),
    ],
    'Hypertrophy': [
        L('Muscle is built one good set at a time. Focus on technique, control the weight and try to beat last week by one rep or a little more load. Eat your protein, sleep well and the results will come.',
          'Músculo se constrói uma boa série de cada vez. Foque na técnica, controle a carga e tente superar a semana passada em uma repetição ou um pouco mais de peso. Bata sua proteína, durma bem e o resultado vem.',
          'العضلات تُبنى مجموعة جيدة تلو الأخرى. ركز على الأداء الصحيح، وتحكم بالوزن، وحاول أن تتفوق على الأسبوع الماضي بتكرار واحد أو وزن أكثر قليلا. تناول البروتين، ونم جيدا، وستأتي النتائج.'),
        L('This program was made for you to grow. Every session counts: show up, train with intention and write down your loads. Small improvements every week become a big change in a few months.',
          'Este programa foi feito para você crescer. Cada treino conta: apareça, treine com intenção e anote suas cargas. Pequenas melhoras toda semana viram uma grande mudança em poucos meses.',
          'صُمم هذا البرنامج لتنمو. كل حصة مهمة: احضر، وتمرن بتركيز، وسجل أوزانك. التحسينات الصغيرة كل أسبوع تصبح تغييرا كبيرا خلال أشهر قليلة.'),
    ],
    'Strength': [
        L('Strength is a skill: practise it with perfect technique and patience. Rest well between heavy sets and respect the plan. Strong today, stronger next month.',
          'Força é uma habilidade: pratique com técnica perfeita e paciência. Descanse bem entre as séries pesadas e respeite o plano. Forte hoje, mais forte no mês que vem.',
          'القوة مهارة: تدرب عليها بأداء مثالي وصبر. استرح جيدا بين المجموعات الثقيلة والتزم بالخطة. قوي اليوم، وأقوى الشهر القادم.'),
        L('Every kilo on the bar is earned. Stay consistent, record your lifts and trust the process. The heavy days build the athlete you want to be.',
          'Cada quilo na barra é conquistado. Seja constante, anote suas cargas e confie no processo. Os dias pesados constroem o atleta que você quer ser.',
          'كل كيلو على البار تكسبه بجهدك. كن مستمرا، وسجل أوزانك، وثق بالعملية. الأيام الثقيلة تصنع الرياضي الذي تريد أن تكونه.'),
    ],
    'Fat Loss': [
        L('You do not need to be perfect, you need to be consistent. Train, walk every day, eat protein and vegetables at every meal and sleep well. Every week is a step closer to your goal.',
          'Você não precisa ser perfeito, precisa ser constante. Treine, caminhe todos os dias, coma proteína e vegetais em todas as refeições e durma bem. Cada semana é um passo mais perto do seu objetivo.',
          'لا تحتاج أن تكون مثاليا، بل مستمرا. تمرن، وامشِ كل يوم، وتناول البروتين والخضار في كل وجبة، ونم جيدا. كل أسبوع خطوة أقرب إلى هدفك.'),
        L('Results come from what you repeat. Keep the weights up in the gym to protect your muscle, move more during the day and be patient with the scale. You are building a new routine, and it is working.',
          'O resultado vem do que você repete. Mantenha as cargas na academia para proteger seus músculos, movimente-se mais durante o dia e tenha paciência com a balança. Você está construindo uma nova rotina, e ela está funcionando.',
          'النتائج تأتي مما تكرره. حافظ على الأوزان في النادي لحماية عضلاتك، وتحرك أكثر خلال اليوم، وتحلَّ بالصبر مع الميزان. أنت تبني روتينا جديدا، وهو ينجح.'),
    ],
    'HIIT': [
        L('Short, intense and effective. Give your best in every interval and recover well between them. Thirty minutes done with intensity beat an hour without focus. Let us go!',
          'Curto, intenso e eficiente. Dê o seu melhor em cada intervalo e recupere bem entre eles. Trinta minutos feitos com intensidade valem mais que uma hora sem foco. Bora!',
          'قصير ومكثف وفعال. ابذل أفضل ما لديك في كل فترة واسترح جيدا بينها. ثلاثون دقيقة بكثافة أفضل من ساعة بلا تركيز. هيا بنا!'),
        L('Your heart, your lungs and your discipline will get stronger with this plan. Warm up well, push hard in the work periods and enjoy the feeling at the end.',
          'Seu coração, seu fôlego e sua disciplina vão ficar mais fortes com este plano. Aqueça bem, acelere nos tiros e aproveite a sensação no final.',
          'قلبك ورئتاك وانضباطك ستصبح أقوى مع هذه الخطة. أحمِ جسمك جيدا، واضغط بقوة في فترات العمل، واستمتع بالشعور في النهاية.'),
    ],
    'HYROX': [
        L('Race day is built in sessions like these. Train the stations, pace the runs and get comfortable being uncomfortable. See you at the finish line!',
          'O dia da prova é construído em treinos como estes. Treine as estações, controle o ritmo das corridas e acostume-se a ficar confortável no desconforto. Nos vemos na linha de chegada!',
          'يوم السباق يُبنى في حصص كهذه. تدرب على المحطات، وتحكم بإيقاع الجري، وتعوّد على الراحة وسط التعب. نراك عند خط النهاية!'),
        L('Strength plus engine: that is HYROX. Stay consistent, recover well and trust the plan. Every session makes the race feel easier.',
          'Força mais condicionamento: isso é HYROX. Seja constante, recupere bem e confie no plano. Cada treino deixa a prova mais fácil.',
          'قوة مع لياقة: هذا هو HYROX. كن مستمرا، واستعد جيدا، وثق بالخطة. كل حصة تجعل السباق أسهل.'),
    ],
    'Endurance': [
        L('Every run and every session adds to your engine. Most runs should feel easy, so you can go hard when it counts. Patience builds endurance.',
          'Cada corrida e cada treino aumentam seu condicionamento. A maioria das corridas deve ser leve, para você conseguir acelerar quando importa. Paciência constrói resistência.',
          'كل جري وكل حصة يضيفان إلى لياقتك. معظم الجري يجب أن يكون سهلا، لتستطيع الضغط عندما يهم. الصبر يبني التحمل.'),
        L('Strong legs, strong lungs, strong mind. Follow the plan, listen to your body and enjoy watching your pace improve week after week.',
          'Pernas fortes, fôlego forte, mente forte. Siga o plano, escute seu corpo e aproveite ver seu ritmo melhorar semana após semana.',
          'أرجل قوية، ورئتان قويتان، وعقل قوي. اتبع الخطة، واستمع لجسمك، واستمتع برؤية سرعتك تتحسن أسبوعا بعد أسبوع.'),
    ],
    'Mobility': [
        L('Moving well is the base of everything. A few minutes of mobility a day keep your joints happy and make every workout better. Breathe, go slowly and enjoy it.',
          'Mover-se bem é a base de tudo. Alguns minutos de mobilidade por dia deixam suas articulações felizes e melhoram todos os treinos. Respire, vá devagar e aproveite.',
          'الحركة الجيدة أساس كل شيء. دقائق قليلة من المرونة يوميا تريح مفاصلك وتحسّن كل تمرين. تنفس، وتحرك ببطء، واستمتع.'),
        L('Your body will thank you. Do these routines on rest days or before training and you will feel the difference in your posture, your lifts and your day.',
          'Seu corpo vai agradecer. Faça estas rotinas nos dias de descanso ou antes do treino e você vai sentir a diferença na postura, nos treinos e no dia a dia.',
          'سيشكرك جسمك. قم بهذه التمارين في أيام الراحة أو قبل التدريب وستشعر بالفرق في قوامك وتمارينك ويومك.'),
    ],
    'General Fitness': [
        L('Here is your new training plan! Show up, do your best and enjoy the process. Consistency is the secret: every session brings you closer to your goal. Count on me!',
          'Aqui está seu novo plano de treino! Apareça, dê o seu melhor e aproveite o processo. Constância é o segredo: cada treino te deixa mais perto do seu objetivo. Conte comigo!',
          'إليك خطة تدريبك الجديدة! احضر، وابذل أفضل ما لديك، واستمتع بالرحلة. الاستمرارية هي السر: كل حصة تقربك من هدفك. أنا معك!'),
        L('A new plan, a new chapter. Focus on good technique, write down your loads and be proud of every workout you finish. Let us make this the best phase yet.',
          'Plano novo, nova fase. Foque na boa técnica, anote suas cargas e tenha orgulho de cada treino concluído. Vamos fazer desta a sua melhor fase.',
          'خطة جديدة وفصل جديد. ركز على الأداء الصحيح، وسجل أوزانك، وافخر بكل تمرين تنهيه. لنجعل هذه أفضل مرحلة حتى الآن.'),
    ],
};

/** Guess the theme from the template goal or the program name. */
export function themeFor(goal: string | null | undefined, name: string): Theme {
    if (goal && (THEMES as string[]).includes(goal)) return goal as Theme;
    if (goal === 'Running') return 'Endurance';
    if (goal === 'CrossFit') return 'HIIT';
    const n = name.toLowerCase();
    if (/ramad|رمضان/.test(n)) return 'Ramadan';
    if (/padel|tennis|tênis|football|futebol|sport/.test(n)) return 'Sport';
    if (/50+|60+|longev|senior|idos/.test(n)) return 'Longevity';
    if (/deload|recover|recupera|joint|knee|joelho|back friendly|articula/.test(n)) return 'Recovery';
    if (/travel|viag|hotel|سفر/.test(n)) return 'Travel';
    if (/hyrox/.test(n)) return 'HYROX';
    if (/hiit|interval/.test(n)) return 'HIIT';
    if (/run|corrid|endur|hybrid|híbrid/.test(n)) return 'Endurance';
    if (/mobil|stretch|along/.test(n)) return 'Mobility';
    if (/fat|emagrec|cut|defin|weight loss/.test(n)) return 'Fat Loss';
    if (/strength|força|forca|power/.test(n)) return 'Strength';
    if (/hypertroph|hipertrof|ppl|push pull|bodybuild|muscle|glute/.test(n)) return 'Hypertrophy';
    return 'General Fitness';
}

const HELLO: Lang3 = { en: 'Hi {name}!', pt: 'Olá, {name}!', ar: 'مرحبا {name}!' };

/** The message, with a greeting when we know the client's first name. */
export function motivationText(theme: Theme, index: number, lang: keyof Lang3, firstName?: string | null) {
    const list = MESSAGES[theme];
    const body = list[((index % list.length) + list.length) % list.length][lang];
    return firstName ? `${HELLO[lang].replace('{name}', firstName)} ${body}` : body;
}
