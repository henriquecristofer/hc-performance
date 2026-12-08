// Supplements the coach can recommend, with a plain explanation for the client.
// General guidance for healthy adults; doses are the usual ones from sports-nutrition guidelines.

import type { Lang3 } from './foods';

export type Supplement = {
    id: string;
    emoji: string;
    name: Lang3;
    what: Lang3;
    dose: Lang3;
    timing: Lang3;
    caution?: Lang3;
};

export type ChosenSupplement = { id: string; dose?: string; timing?: string; note?: string };

const L = (en: string, pt: string, ar: string): Lang3 => ({ en, pt, ar });

export const SUPPLEMENTS: Supplement[] = [
    {
        id: 'whey', emoji: '🥤', name: L('Whey protein', 'Whey protein', 'واي بروتين'),
        what: L('Fast-digesting milk protein. An easy way to reach your daily protein goal and help muscles recover.', 'Proteína do leite de absorção rápida. Um jeito fácil de bater a meta de proteína do dia e ajudar na recuperação muscular.', 'بروتين حليب سريع الهضم. طريقة سهلة للوصول إلى هدف البروتين اليومي ومساعدة العضلات على التعافي.'),
        dose: L('1 scoop (20-30 g protein)', '1 scoop (20-30 g de proteína)', 'مغرفة واحدة (٢٠-٣٠ غ بروتين)'),
        timing: L('After training or as a snack', 'Após o treino ou como lanche', 'بعد التمرين أو كوجبة خفيفة'),
        caution: L('Lactose intolerant? Choose whey isolate or a plant protein.', 'Intolerância à lactose? Prefira whey isolado ou proteína vegetal.', 'عندك حساسية لاكتوز؟ اختر واي معزول أو بروتين نباتي.')
    },
    {
        id: 'casein', emoji: '🌙', name: L('Casein protein', 'Caseína', 'كازين'),
        what: L('Slow-digesting milk protein. Keeps feeding the muscles for hours, good before sleep.', 'Proteína do leite de absorção lenta. Alimenta os músculos por horas, boa antes de dormir.', 'بروتين حليب بطيء الهضم. يغذي العضلات لساعات، مناسب قبل النوم.'),
        dose: L('1 scoop (25-40 g protein)', '1 scoop (25-40 g de proteína)', 'مغرفة واحدة (٢٥-٤٠ غ بروتين)'),
        timing: L('Before bed', 'Antes de dormir', 'قبل النوم')
    },
    {
        id: 'plant-protein', emoji: '🌱', name: L('Plant protein', 'Proteína vegetal', 'بروتين نباتي'),
        what: L('Pea, rice or soy protein. For vegetarians, vegans or people who do not tolerate milk.', 'Proteína de ervilha, arroz ou soja. Para vegetarianos, veganos ou quem não tolera leite.', 'بروتين البازلاء أو الأرز أو الصويا. للنباتيين أو من لا يتحمل الحليب.'),
        dose: L('1 scoop (20-30 g protein)', '1 scoop (20-30 g de proteína)', 'مغرفة واحدة (٢٠-٣٠ غ بروتين)'),
        timing: L('After training or as a snack', 'Após o treino ou como lanche', 'بعد التمرين أو كوجبة خفيفة')
    },
    {
        id: 'creatine', emoji: '💪', name: L('Creatine monohydrate', 'Creatina monohidratada', 'كرياتين مونوهيدرات'),
        what: L('The most studied supplement for strength. Helps you do more reps and gain strength and muscle over time.', 'O suplemento mais estudado para força. Ajuda a fazer mais repetições e a ganhar força e músculo com o tempo.', 'أكثر مكمل مدروس للقوة. يساعدك على أداء تكرارات أكثر واكتساب القوة والعضلات مع الوقت.'),
        dose: L('3-5 g every day', '3-5 g todos os dias', '٣-٥ غ يوميا'),
        timing: L('Any time of day, every day (also on rest days)', 'Qualquer horário, todos os dias (inclusive nos dias de descanso)', 'في أي وقت، كل يوم (حتى أيام الراحة)'),
        caution: L('Drink enough water. Weight may go up 1-2 kg from water in the muscles; this is normal.', 'Beba água suficiente. O peso pode subir 1-2 kg por água nos músculos; isso é normal.', 'اشرب ماء كافيا. قد يزيد الوزن ١-٢ كغ بسبب الماء في العضلات؛ هذا طبيعي.')
    },
    {
        id: 'caffeine', emoji: '☕', name: L('Caffeine / pre-workout', 'Cafeína / pré-treino', 'كافيين / ما قبل التمرين'),
        what: L('More energy, focus and performance in training.', 'Mais energia, foco e rendimento no treino.', 'طاقة وتركيز وأداء أفضل في التمرين.'),
        dose: L('100-200 mg (1-2 coffees)', '100-200 mg (1-2 cafés)', '١٠٠-٢٠٠ ملغ (١-٢ قهوة)'),
        timing: L('30-60 min before training; not after 4 pm', '30-60 min antes do treino; não depois das 16h', 'قبل التمرين بـ٣٠-٦٠ دقيقة؛ ليس بعد الرابعة عصرا'),
        caution: L('Avoid with high blood pressure, heart problems, anxiety or pregnancy. Can hurt sleep.', 'Evite com pressão alta, problemas cardíacos, ansiedade ou gravidez. Pode atrapalhar o sono.', 'تجنبه مع ضغط الدم المرتفع أو مشاكل القلب أو القلق أو الحمل. قد يؤثر على النوم.')
    },
    {
        id: 'vitamin-d', emoji: '☀️', name: L('Vitamin D3', 'Vitamina D3', 'فيتامين د٣'),
        what: L('Supports bones, muscles and immunity. Many people are low, even in sunny countries, because they stay indoors.', 'Ajuda ossos, músculos e imunidade. Muita gente tem deficiência, mesmo em países com sol, por ficar em ambientes fechados.', 'يدعم العظام والعضلات والمناعة. كثيرون لديهم نقص حتى في البلدان المشمسة لبقائهم في الأماكن المغلقة.'),
        dose: L('1,000-2,000 IU a day (or as your doctor says)', '1.000-2.000 UI por dia (ou conforme o médico)', '١٠٠٠-٢٠٠٠ وحدة يوميا (أو حسب الطبيب)'),
        timing: L('With a meal that has some fat', 'Junto com uma refeição que tenha gordura', 'مع وجبة فيها دهون'),
        caution: L('Best to check your blood level first.', 'O ideal é fazer exame de sangue antes.', 'الأفضل فحص مستواه في الدم أولا.')
    },
    {
        id: 'omega-3', emoji: '🐟', name: L('Omega-3 (fish oil)', 'Ômega-3 (óleo de peixe)', 'أوميغا ٣ (زيت السمك)'),
        what: L('Healthy fats for the heart, joints and recovery. Useful if you eat fish less than twice a week.', 'Gorduras boas para coração, articulações e recuperação. Útil se você come peixe menos de 2 vezes por semana.', 'دهون صحية للقلب والمفاصل والتعافي. مفيد إذا كنت تأكل السمك أقل من مرتين أسبوعيا.'),
        dose: L('1-2 g EPA + DHA a day', '1-2 g de EPA + DHA por dia', '١-٢ غ EPA + DHA يوميا'),
        timing: L('With a meal', 'Junto com uma refeição', 'مع وجبة'),
        caution: L('Talk to your doctor if you take blood thinners.', 'Fale com o médico se usa anticoagulante.', 'استشر طبيبك إذا كنت تتناول مميعات الدم.')
    },
    {
        id: 'magnesium', emoji: '😴', name: L('Magnesium', 'Magnésio', 'مغنيسيوم'),
        what: L('Helps muscles relax, sleep and recovery. Lost in sweat.', 'Ajuda no relaxamento muscular, no sono e na recuperação. Perdemos no suor.', 'يساعد على استرخاء العضلات والنوم والتعافي. نفقده مع العرق.'),
        dose: L('200-400 mg a day (glycinate is gentle on the stomach)', '200-400 mg por dia (glicinato é leve para o estômago)', '٢٠٠-٤٠٠ ملغ يوميا (الغليسينات لطيف على المعدة)'),
        timing: L('In the evening', 'À noite', 'في المساء')
    },
    {
        id: 'electrolytes', emoji: '🧂', name: L('Electrolytes', 'Eletrólitos', 'أملاح معدنية (إلكترولايت)'),
        what: L('Sodium, potassium and magnesium lost in sweat. Helps in hot weather, long sessions and HYROX.', 'Sódio, potássio e magnésio perdidos no suor. Ajudam no calor, em treinos longos e no HYROX.', 'الصوديوم والبوتاسيوم والمغنيسيوم المفقودة مع العرق. تفيد في الحر والتمارين الطويلة وهايروكس.'),
        dose: L('1 sachet in 500-750 ml of water', '1 sachê em 500-750 ml de água', 'كيس واحد في ٥٠٠-٧٥٠ مل ماء'),
        timing: L('During or after long or very sweaty sessions', 'Durante ou após treinos longos ou com muito suor', 'أثناء أو بعد التمارين الطويلة أو كثيرة التعرق'),
        caution: L('Check with your doctor if you have high blood pressure.', 'Consulte o médico se tiver pressão alta.', 'استشر طبيبك إذا كان ضغطك مرتفعا.')
    },
    {
        id: 'multivitamin', emoji: '💊', name: L('Multivitamin', 'Multivitamínico', 'فيتامينات متعددة'),
        what: L('A safety net for vitamins and minerals when the diet is limited (dieting, travel, few vegetables).', 'Uma garantia de vitaminas e minerais quando a alimentação é limitada (dieta, viagem, poucos vegetais).', 'ضمان للفيتامينات والمعادن عندما يكون الغذاء محدودا (حمية، سفر، قلة الخضار).'),
        dose: L('1 a day', '1 por dia', 'حبة واحدة يوميا'),
        timing: L('With breakfast', 'No café da manhã', 'مع الفطور')
    },
    {
        id: 'beta-alanine', emoji: '🔥', name: L('Beta-alanine', 'Beta-alanina', 'بيتا ألانين'),
        what: L('Helps in hard efforts of 1-4 minutes (HIIT, HYROX stations, sets of many reps).', 'Ajuda em esforços intensos de 1-4 minutos (HIIT, estações de HYROX, séries longas).', 'يساعد في الجهد العالي من ١-٤ دقائق (HIIT، محطات هايروكس، مجموعات طويلة).'),
        dose: L('3-6 g a day, split in 2-3 doses', '3-6 g por dia, divididos em 2-3 doses', '٣-٦ غ يوميا مقسمة على ٢-٣ جرعات'),
        timing: L('Every day with meals', 'Todos os dias, junto com as refeições', 'يوميا مع الوجبات'),
        caution: L('A harmless tingling on the skin is normal.', 'Um formigamento na pele é normal e inofensivo.', 'الوخز الخفيف في الجلد طبيعي وغير ضار.')
    },
    {
        id: 'citrulline', emoji: '🍉', name: L('Citrulline malate', 'Citrulina malato', 'سيترولين مالات'),
        what: L('May improve blood flow and endurance in training ("pump").', 'Pode melhorar o fluxo sanguíneo e a resistência no treino ("pump").', 'قد يحسن تدفق الدم والتحمل في التمرين.'),
        dose: L('6-8 g', '6-8 g', '٦-٨ غ'),
        timing: L('30-60 min before training', '30-60 min antes do treino', 'قبل التمرين بـ٣٠-٦٠ دقيقة')
    },
    {
        id: 'collagen', emoji: '🦴', name: L('Collagen + vitamin C', 'Colágeno + vitamina C', 'كولاجين + فيتامين سي'),
        what: L('May support tendons, ligaments and joints. Does not replace protein from food.', 'Pode ajudar tendões, ligamentos e articulações. Não substitui a proteína da comida.', 'قد يدعم الأوتار والأربطة والمفاصل. لا يغني عن بروتين الطعام.'),
        dose: L('10-15 g with 50 mg vitamin C', '10-15 g com 50 mg de vitamina C', '١٠-١٥ غ مع ٥٠ ملغ فيتامين سي'),
        timing: L('30-60 min before training', '30-60 min antes do treino', 'قبل التمرين بـ٣٠-٦٠ دقيقة')
    },
    {
        id: 'iron', emoji: '🩸', name: L('Iron', 'Ferro', 'حديد'),
        what: L('Only when a blood test shows low iron (common in women and endurance athletes). Low iron causes tiredness.', 'Só quando o exame de sangue mostra ferro baixo (comum em mulheres e atletas de resistência). Ferro baixo causa cansaço.', 'فقط عندما يظهر فحص الدم نقصا في الحديد (شائع لدى النساء ورياضيي التحمل). نقص الحديد يسبب التعب.'),
        dose: L('As prescribed by the doctor', 'Conforme prescrição médica', 'حسب وصفة الطبيب'),
        timing: L('Away from coffee, tea and milk; with vitamin C', 'Longe de café, chá e leite; com vitamina C', 'بعيدا عن القهوة والشاي والحليب؛ مع فيتامين سي'),
        caution: L('Do not take without a blood test: too much iron is harmful.', 'Não tome sem exame: ferro em excesso faz mal.', 'لا تتناوله بدون فحص: زيادة الحديد ضارة.')
    },
    {
        id: 'b12', emoji: '🌿', name: L('Vitamin B12', 'Vitamina B12', 'فيتامين ب١٢'),
        what: L('Needed for energy and nerves. Essential for vegans and vegetarians.', 'Necessária para energia e nervos. Essencial para veganos e vegetarianos.', 'ضروري للطاقة والأعصاب. أساسي للنباتيين.'),
        dose: L('As on the label (usually 250-1,000 mcg)', 'Conforme o rótulo (geralmente 250-1.000 mcg)', 'حسب الملصق (عادة ٢٥٠-١٠٠٠ ميكروغرام)'),
        timing: L('Any time', 'Qualquer horário', 'في أي وقت')
    },
];

export const SUPPLEMENT_BY_ID = new Map(SUPPLEMENTS.map(s => [s.id, s]));
