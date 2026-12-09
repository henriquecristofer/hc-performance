// Supplements the coach can recommend, with a plain explanation for the client.
// General guidance for healthy adults; doses are the usual ones from sports-nutrition guidelines.

import type { Lang3 } from './foods';

/** What the supplement helps with (used to group and filter). */
export type SuppGoal = 'muscle' | 'fatloss' | 'bones' | 'wellbeing' | 'performance';
/** Moment of the day in the daily routine. */
export type SuppSlot = 'wake' | 'breakfast' | 'before-lunch' | 'lunch' | 'pre-workout' | 'post-workout' | 'dinner' | 'bedtime' | 'any';

export type Supplement = {
    id: string;
    emoji: string;
    name: Lang3;
    what: Lang3;
    dose: Lang3;
    timing: Lang3;
    caution?: Lang3;
    goals?: SuppGoal[];
    slots?: SuppSlot[];
};

export type ChosenSupplement = { id: string; dose?: string; timing?: string; note?: string };

const L = (en: string, pt: string, ar: string): Lang3 => ({ en, pt, ar });

export const GOAL_INFO: Record<SuppGoal, { icon: string; label: Lang3; style: string }> = {
    muscle: { icon: '💪', label: L('Muscle', 'Massa muscular', 'الكتلة العضلية'), style: 'bg-sky-500/15 text-sky-200 border-sky-500/40' },
    fatloss: { icon: '🔥', label: L('Fat loss', 'Emagrecimento', 'خسارة الدهون'), style: 'bg-orange-500/15 text-orange-200 border-orange-500/40' },
    bones: { icon: '🦴', label: L('Bones', 'Ossos', 'العظام'), style: 'bg-teal-500/15 text-teal-200 border-teal-500/40' },
    wellbeing: { icon: '🌿', label: L('Well-being', 'Bem-estar', 'الصحة العامة'), style: 'bg-green-500/15 text-green-200 border-green-500/40' },
    performance: { icon: '⚡', label: L('Performance', 'Rendimento', 'الأداء'), style: 'bg-violet-500/15 text-violet-200 border-violet-500/40' }
};

export const SLOT_INFO: { id: SuppSlot; icon: string; label: Lang3 }[] = [
    { id: 'wake', icon: '🌅', label: L('On waking (empty stomach)', 'Ao acordar (em jejum)', 'عند الاستيقاظ (على معدة فارغة)') },
    { id: 'breakfast', icon: '🍳', label: L('Breakfast', 'Café da manhã', 'الفطور') },
    { id: 'before-lunch', icon: '⏱️', label: L('Before lunch (20-30 min)', 'Antes do almoço (20-30 min)', 'قبل الغداء (٢٠-٣٠ دقيقة)') },
    { id: 'lunch', icon: '🍽️', label: L('Lunch', 'Almoço', 'الغداء') },
    { id: 'pre-workout', icon: '🏋️', label: L('Before training (30-60 min)', 'Antes do treino (30-60 min)', 'قبل التمرين (٣٠-٦٠ دقيقة)') },
    { id: 'post-workout', icon: '🥤', label: L('After training', 'Depois do treino', 'بعد التمرين') },
    { id: 'dinner', icon: '🌆', label: L('Dinner', 'Jantar', 'العشاء') },
    { id: 'bedtime', icon: '🌙', label: L('Before bed', 'Antes de dormir', 'قبل النوم') },
    { id: 'any', icon: '🕒', label: L('Any time of day', 'Qualquer hora do dia', 'في أي وقت من اليوم') }
];

export const SUPPLEMENT_TIPS: Lang3[] = [
    L('Consistency matters more than the exact time, especially for creatine, vitamin D and omega-3.', 'Constância é mais importante que horário exato, principalmente para creatina, vitamina D e ômega-3.', 'الانتظام أهم من التوقيت الدقيق، خاصة للكرياتين وفيتامين د وأوميغا ٣.'),
    L('Keep away from caffeine: calcium and iron (coffee lowers absorption) and the evening magnesium.', 'Separe da cafeína: cálcio e ferro (o café diminui a absorção) e o magnésio da noite.', 'ابتعد عن الكافيين عند تناول الكالسيوم والحديد (القهوة تقلل الامتصاص) والمغنيسيوم المسائي.'),
    L('Take psyllium 2 h away from medicines and other supplements, because it reduces their absorption.', 'Psyllium fica 2h longe de remédios e de outros suplementos, porque atrapalha a absorção.', 'تناول السيليوم بعيدًا عن الأدوية والمكملات الأخرى بساعتين لأنه يقلل امتصاصها.'),
    L('Start with few supplements and add one at a time, to notice any side effects.', 'Comece com poucos suplementos e acrescente um de cada vez, para perceber efeitos colaterais.', 'ابدأ بعدد قليل من المكملات وأضف واحدًا في كل مرة لملاحظة أي آثار جانبية.'),
    L('Get blood tests (vitamin D, B12, iron) to supplement only what you need.', 'Faça exames de sangue (vitamina D, B12, ferro) para suplementar só o que você precisa.', 'أجرِ فحوصات الدم (فيتامين د، ب١٢، الحديد) لتأخذ فقط ما تحتاجه.'),
    L('Choose brands with a purity certificate: adulterated creatine and whey are common.', 'Prefira marcas com laudo de pureza: creatina e whey adulterados são comuns.', 'اختر علامات تجارية لديها شهادة نقاء: الكرياتين والواي المغشوشان شائعان.'),
    L('Confirm doses with a doctor or dietitian, especially if you take medicine, are pregnant or breastfeeding.', 'Confirme as doses com um médico ou nutricionista, principalmente se toma remédios, está grávida ou amamentando.', 'تأكد من الجرعات مع طبيب أو أخصائي تغذية، خاصة إذا كنت تتناول أدوية أو حاملًا أو مرضعة.')
];

export const SUPPLEMENTS: Supplement[] = [
    // ---------------- Muscle ----------------
    {
        id: 'creatine', emoji: '💪', name: L('Creatine monohydrate', 'Creatina monohidratada', 'كرياتين مونوهيدرات'),
        what: L('The most studied supplement for strength. More strength and power, more reps and more lean mass over time; it may also help memory.', 'O suplemento mais estudado para força. Mais força e potência, mais repetições e ganho de massa magra com o tempo; pode ajudar a memória.', 'أكثر مكمل مدروس للقوة. قوة وقدرة أكبر وتكرارات أكثر وزيادة في الكتلة العضلية مع الوقت؛ وقد يساعد الذاكرة.'),
        dose: L('3-5 g every day', '3-5 g todos os dias', '٣-٥ غ يوميًا'),
        timing: L('Any time, every day (also on rest days), with a meal or after training', 'Qualquer hora, todos os dias (inclusive sem treino), junto de uma refeição ou depois do treino', 'في أي وقت، كل يوم (حتى أيام الراحة)، مع وجبة أو بعد التمرين'),
        caution: L('Drink enough water. Weight may go up 1-2 kg from water in the muscles; this is normal.', 'Beba água suficiente. O peso pode subir 1-2 kg por água nos músculos; isso é normal.', 'اشرب ماءً كافيًا. قد يزيد الوزن ١-٢ كغ بسبب الماء في العضلات؛ هذا طبيعي.'),
        goals: ['muscle', 'performance'], slots: ['breakfast', 'post-workout']
    },
    {
        id: 'whey', emoji: '🥤', name: L('Whey protein', 'Whey protein', 'واي بروتين'),
        what: L('Builds and repairs muscle, keeps you full and completes the protein of the day. In a diet it protects muscle and reduces sweet cravings.', 'Constrói e recupera o músculo, dá saciedade e completa a proteína do dia. Na dieta, preserva o músculo e reduz a vontade de doce.', 'يبني العضلات ويصلحها، ويمنح الشبع ويكمل بروتين اليوم. في الحمية يحافظ على العضلات ويقلل الرغبة في الحلويات.'),
        dose: L('20-40 g per serving', '20-40 g por porção', '٢٠-٤٠ غ للحصة'),
        timing: L('After training or at breakfast; also as a snack', 'Depois do treino ou no café da manhã; também como lanche', 'بعد التمرين أو مع الفطور؛ أو كوجبة خفيفة'),
        caution: L('Choose brands with a purity certificate. Lactose intolerant? Choose whey isolate or a plant protein.', 'Prefira marcas com laudo de pureza. Intolerância à lactose? Prefira whey isolado ou proteína vegetal.', 'اختر علامات لديها شهادة نقاء. عندك حساسية لاكتوز؟ اختر واي معزول أو بروتين نباتي.'),
        goals: ['muscle', 'fatloss'], slots: ['post-workout', 'breakfast']
    },
    {
        id: 'plant-protein', emoji: '🌱', name: L('Plant protein', 'Proteína vegetal', 'بروتين نباتي'),
        what: L('Pea, rice or soy protein. Same role as whey, for vegetarians, vegans or people who do not tolerate milk.', 'Proteína de ervilha, arroz ou soja. Mesma função do whey, para vegetarianos, veganos ou quem não tolera leite.', 'بروتين البازلاء أو الأرز أو الصويا. نفس دور الواي، للنباتيين أو من لا يتحمل الحليب.'),
        dose: L('20-40 g per serving', '20-40 g por porção', '٢٠-٤٠ غ للحصة'),
        timing: L('After training or at breakfast; also as a snack', 'Depois do treino ou no café da manhã; também como lanche', 'بعد التمرين أو مع الفطور؛ أو كوجبة خفيفة'),
        goals: ['muscle', 'fatloss'], slots: ['post-workout', 'breakfast']
    },
    {
        id: 'casein', emoji: '🌙', name: L('Casein protein', 'Caseína', 'كازين'),
        what: L('Slow-digesting milk protein. Keeps feeding the muscles for hours, good before sleep.', 'Proteína do leite de absorção lenta. Alimenta os músculos por horas, boa antes de dormir.', 'بروتين حليب بطيء الهضم. يغذي العضلات لساعات، مناسب قبل النوم.'),
        dose: L('1 scoop (25-40 g protein)', '1 scoop (25-40 g de proteína)', 'مغرفة واحدة (٢٥-٤٠ غ بروتين)'),
        timing: L('Before bed', 'Antes de dormir', 'قبل النوم'),
        goals: ['muscle'], slots: ['bedtime']
    },
    {
        id: 'caffeine', emoji: '☕', name: L('Caffeine / pre-workout', 'Cafeína / pré-treino', 'كافيين / ما قبل التمرين'),
        what: L('More energy, focus and performance; less feeling of tiredness. Also raises energy use a little.', 'Mais energia, foco e rendimento; menos sensação de cansaço. Também aumenta um pouco o gasto de energia.', 'طاقة وتركيز وأداء أكبر وإحساس أقل بالتعب. ويرفع استهلاك الطاقة قليلًا.'),
        dose: L('3-6 mg per kg of body weight (start low: 100-200 mg)', '3-6 mg por kg de peso (comece baixo: 100-200 mg)', '٣-٦ ملغ لكل كغ من الوزن (ابدأ بجرعة منخفضة: ١٠٠-٢٠٠ ملغ)'),
        timing: L('30-60 min before training', '30-60 min antes do treino', 'قبل التمرين بـ٣٠-٦٠ دقيقة'),
        caution: L('Not after 2-4 pm so it does not hurt sleep. Avoid with high blood pressure, heart problems, anxiety or pregnancy.', 'Não tomar depois das 14-16h para não atrapalhar o sono. Evite com pressão alta, problemas cardíacos, ansiedade ou gravidez.', 'لا تتناوله بعد الثانية إلى الرابعة عصرًا حتى لا يؤثر على النوم. تجنبه مع ضغط الدم المرتفع أو مشاكل القلب أو القلق أو الحمل.'),
        goals: ['muscle', 'fatloss', 'performance'], slots: ['pre-workout']
    },
    {
        id: 'beta-alanine', emoji: '🔥', name: L('Beta-alanine', 'Beta-alanina', 'بيتا ألانين'),
        what: L('More endurance in hard efforts of 1 to 4 minutes (HIIT, HYROX stations, sets of many reps).', 'Mais resistência em esforços intensos de 1 a 4 minutos (HIIT, estações de HYROX, séries longas).', 'تحمل أكبر في الجهد العالي من ١ إلى ٤ دقائق (HIIT، محطات هايروكس، مجموعات طويلة).'),
        dose: L('3-6 g a day', '3-6 g por dia', '٣-٦ غ يوميًا'),
        timing: L('Any time, split in 2 doses', 'Qualquer hora, dividida em 2 doses', 'في أي وقت، مقسمة على جرعتين'),
        caution: L('May cause a harmless tingling on the skin.', 'Pode causar formigamento na pele (inofensivo).', 'قد يسبب وخزًا خفيفًا في الجلد (غير ضار).'),
        goals: ['muscle', 'performance'], slots: ['any']
    },
    {
        id: 'citrulline', emoji: '🍉', name: L('Citrulline malate', 'Citrulina malato', 'سيترولين مالات'),
        what: L('May improve blood flow and endurance in training ("pump").', 'Pode melhorar o fluxo sanguíneo e a resistência no treino ("pump").', 'قد يحسن تدفق الدم والتحمل في التمرين.'),
        dose: L('6-8 g', '6-8 g', '٦-٨ غ'),
        timing: L('30-60 min before training', '30-60 min antes do treino', 'قبل التمرين بـ٣٠-٦٠ دقيقة'),
        goals: ['performance'], slots: ['pre-workout']
    },
    {
        id: 'electrolytes', emoji: '🧂', name: L('Electrolytes', 'Eletrólitos', 'أملاح معدنية (إلكترولايت)'),
        what: L('Sodium, potassium and magnesium lost in sweat. Helps in hot weather, long sessions and HYROX.', 'Sódio, potássio e magnésio perdidos no suor. Ajudam no calor, em treinos longos e no HYROX.', 'الصوديوم والبوتاسيوم والمغنيسيوم المفقودة مع العرق. تفيد في الحر والتمارين الطويلة وهايروكس.'),
        dose: L('1 sachet in 500-750 ml of water', '1 sachê em 500-750 ml de água', 'كيس واحد في ٥٠٠-٧٥٠ مل ماء'),
        timing: L('During or after long or very sweaty sessions', 'Durante ou após treinos longos ou com muito suor', 'أثناء أو بعد التمارين الطويلة أو كثيرة التعرق'),
        caution: L('Check with your doctor if you have high blood pressure.', 'Consulte o médico se tiver pressão alta.', 'استشر طبيبك إذا كان ضغطك مرتفعًا.'),
        goals: ['performance'], slots: ['post-workout']
    },

    // ---------------- Fat loss ----------------
    {
        id: 'psyllium', emoji: '🌾', name: L('Psyllium / glucomannan', 'Psyllium / glucomanano', 'سيليوم / غلوكومانان'),
        what: L('Fibre that keeps you full, regulates the gut and helps control blood sugar and cholesterol.', 'Fibra que dá saciedade, regula o intestino e ajuda no controle do açúcar e do colesterol.', 'ألياف تمنح الشبع وتنظم الأمعاء وتساعد في ضبط السكر والكوليسترول.'),
        dose: L('As on the label', 'Conforme o rótulo', 'حسب الملصق'),
        timing: L('20-30 min before lunch and dinner, with 1 large glass of water', '20-30 min antes do almoço e do jantar, com 1 copo grande de água', 'قبل الغداء والعشاء بـ٢٠-٣٠ دقيقة مع كوب ماء كبير'),
        caution: L('Take 2 h away from medicines and other supplements.', 'Tomar 2h longe de remédios e de outros suplementos.', 'تناوله بعيدًا عن الأدوية والمكملات الأخرى بساعتين.'),
        goals: ['fatloss'], slots: ['before-lunch']
    },
    {
        id: 'green-tea', emoji: '🍵', name: L('Green tea', 'Chá verde', 'الشاي الأخضر'),
        what: L('Raises energy use a little and gives more energy during the day.', 'Aumenta levemente o gasto de energia e a disposição.', 'يرفع استهلاك الطاقة قليلًا ويمنح نشاطًا أكبر خلال اليوم.'),
        dose: L('Prefer the tea (2-3 cups) to the extract', 'Prefira o chá (2-3 xícaras) ao extrato', 'فضّل الشاي (٢-٣ أكواب) على المستخلص'),
        timing: L('In the morning or before training', 'De manhã ou antes do treino', 'في الصباح أو قبل التمرين'),
        caution: L('Concentrated green tea extracts can affect the liver.', 'Extratos concentrados de chá verde podem afetar o fígado.', 'مستخلصات الشاي الأخضر المركزة قد تؤثر على الكبد.'),
        goals: ['fatloss'], slots: ['breakfast']
    },

    // ---------------- Bones ----------------
    {
        id: 'vitamin-d', emoji: '☀️', name: L('Vitamin D3', 'Vitamina D3', 'فيتامين د٣'),
        what: L('Calcium absorption, strong bones, immunity and mood. Many people are low, even in sunny countries, because they stay indoors.', 'Absorção de cálcio, ossos fortes, imunidade e humor. Muita gente tem deficiência, mesmo em países com sol, por ficar em ambientes fechados.', 'امتصاص الكالسيوم وعظام قوية ومناعة ومزاج أفضل. كثيرون لديهم نقص حتى في البلدان المشمسة لبقائهم في الأماكن المغلقة.'),
        dose: L('1,000-2,000 IU a day (adjust by blood test)', '1.000-2.000 UI por dia (ajustar pelo exame)', '١٠٠٠-٢٠٠٠ وحدة يوميًا (حسب الفحص)'),
        timing: L('At lunch, with a meal that has some fat', 'No almoço, com refeição que tenha gordura', 'مع الغداء، في وجبة فيها دهون'),
        caution: L('Get a blood test first.', 'Fazer exame de sangue antes.', 'أجرِ فحص الدم أولًا.'),
        goals: ['bones', 'wellbeing'], slots: ['lunch']
    },
    {
        id: 'vitamin-k2', emoji: '🥬', name: L('Vitamin K2 (MK-7)', 'Vitamina K2 (MK-7)', 'فيتامين ك٢ (MK-7)'),
        what: L('Sends calcium to the bones and not to the arteries. Works together with vitamin D3.', 'Leva o cálcio para os ossos e não para as artérias. Funciona junto com a vitamina D3.', 'يوجه الكالسيوم إلى العظام وليس إلى الشرايين. يعمل مع فيتامين د٣.'),
        dose: L('90-200 mcg a day', '90-200 mcg por dia', '٩٠-٢٠٠ ميكروغرام يوميًا'),
        timing: L('With vitamin D3, at the same meal', 'Junto com a D3, na mesma refeição', 'مع فيتامين د٣ في نفس الوجبة'),
        caution: L('Interferes with blood thinners (e.g. warfarin).', 'Interfere com anticoagulantes (ex.: varfarina).', 'يتداخل مع مميعات الدم (مثل الوارفارين).'),
        goals: ['bones'], slots: ['lunch']
    },
    {
        id: 'calcium', emoji: '🥛', name: L('Calcium', 'Cálcio', 'الكالسيوم'),
        what: L('Density and strength of bones and teeth.', 'Densidade e resistência dos ossos e dentes.', 'كثافة وقوة العظام والأسنان.'),
        dose: L('Only if the diet does not reach 1,000-1,200 mg a day; max 500 mg at a time', 'Só se a dieta não chegar a 1.000-1.200 mg/dia; no máximo 500 mg de cada vez', 'فقط إذا لم يصل الغذاء إلى ١٠٠٠-١٢٠٠ ملغ يوميًا؛ ٥٠٠ ملغ كحد أقصى في المرة'),
        timing: L('With meals (lunch and dinner)', 'Com as refeições (almoço e jantar)', 'مع الوجبات (الغداء والعشاء)'),
        caution: L('Take away from iron and coffee.', 'Tomar longe do ferro e do café.', 'تناوله بعيدًا عن الحديد والقهوة.'),
        goals: ['bones'], slots: ['lunch', 'dinner']
    },
    {
        id: 'collagen', emoji: '🦴', name: L('Hydrolysed collagen', 'Colágeno hidrolisado', 'كولاجين متحلل'),
        what: L('May support bones, joints, tendons and skin. Does not replace protein from food.', 'Pode apoiar ossos, articulações, tendões e pele. Não substitui a proteína da comida.', 'قد يدعم العظام والمفاصل والأوتار والبشرة. لا يغني عن بروتين الطعام.'),
        dose: L('5-10 g a day', '5-10 g por dia', '٥-١٠ غ يوميًا'),
        timing: L('Any time; with vitamin C, or dissolved in coffee or juice', 'Qualquer hora; com vitamina C ou dissolvido no café ou suco', 'في أي وقت؛ مع فيتامين سي أو مذابًا في القهوة أو العصير'),
        caution: L('Limited evidence.', 'Evidência limitada.', 'الأدلة محدودة.'),
        goals: ['bones'], slots: ['any']
    },

    // ---------------- Well-being ----------------
    {
        id: 'omega-3', emoji: '🐟', name: L('Omega-3 (EPA/DHA)', 'Ômega-3 (EPA/DHA)', 'أوميغا ٣ (EPA/DHA)'),
        what: L('Heart, brain, mood and less inflammation. Useful if you eat fish less than twice a week.', 'Coração, cérebro, humor e menos inflamação. Útil se você come peixe menos de 2 vezes por semana.', 'للقلب والدماغ والمزاج وتقليل الالتهاب. مفيد إذا كنت تأكل السمك أقل من مرتين أسبوعيًا.'),
        dose: L('1-2 g EPA + DHA a day', '1-2 g de EPA + DHA por dia', '١-٢ غ EPA + DHA يوميًا'),
        timing: L('With lunch or dinner (with some fat)', 'Com o almoço ou o jantar (junto de gordura)', 'مع الغداء أو العشاء (مع دهون)'),
        caution: L('High doses thin the blood: talk to your doctor if you take blood thinners.', 'Em dose alta tem efeito anticoagulante: fale com o médico se usa anticoagulante.', 'الجرعات العالية تميّع الدم: استشر طبيبك إذا كنت تتناول مميعات الدم.'),
        goals: ['wellbeing'], slots: ['lunch']
    },
    {
        id: 'magnesium', emoji: '😴', name: L('Magnesium glycinate', 'Magnésio glicinato', 'غليسينات المغنيسيوم'),
        what: L('Better sleep, relaxation, fewer cramps and less stress; also helps the bones. Lost in sweat.', 'Sono melhor, relaxamento, menos cãibras e estresse; ajuda os ossos. Perdemos no suor.', 'نوم أفضل واسترخاء وتشنجات وتوتر أقل؛ ويساعد العظام. نفقده مع العرق.'),
        dose: L('200-400 mg a day', '200-400 mg por dia', '٢٠٠-٤٠٠ ملغ يوميًا'),
        timing: L('In the evening, 30-60 min before bed', 'À noite, 30-60 min antes de dormir', 'في المساء، قبل النوم بـ٣٠-٦٠ دقيقة'),
        caution: L('Keep away from caffeine.', 'Separar da cafeína.', 'ابتعد عن الكافيين عند تناوله.'),
        goals: ['wellbeing', 'bones'], slots: ['bedtime']
    },
    {
        id: 'probiotic', emoji: '🦠', name: L('Probiotic', 'Probiótico', 'بروبيوتيك'),
        what: L('Balance of the gut, digestion and immunity.', 'Equilíbrio do intestino, digestão e imunidade.', 'توازن الأمعاء والهضم والمناعة.'),
        dose: L('Depends on the strain (as on the label)', 'Depende da cepa (conforme o rótulo)', 'حسب السلالة (كما على الملصق)'),
        timing: L('On an empty stomach or before breakfast (or as on the label)', 'Em jejum ou antes do café da manhã (ou conforme o rótulo)', 'على معدة فارغة أو قبل الفطور (أو حسب الملصق)'),
        goals: ['wellbeing'], slots: ['wake']
    },
    {
        id: 'b12', emoji: '🌿', name: L('Vitamin B12', 'Vitamina B12', 'فيتامين ب١٢'),
        what: L('Energy, nervous system and blood formation.', 'Energia, sistema nervoso e formação do sangue.', 'الطاقة والجهاز العصبي وتكوين الدم.'),
        dose: L('According to the blood test', 'Conforme exame', 'حسب الفحص'),
        timing: L('In the morning', 'De manhã', 'في الصباح'),
        caution: L('Essential for vegans and people over 50.', 'Essencial para veganos e pessoas com mais de 50 anos.', 'أساسي للنباتيين ومن تجاوزوا الخمسين.'),
        goals: ['wellbeing'], slots: ['breakfast']
    },
    {
        id: 'ashwagandha', emoji: '🧘', name: L('Ashwagandha', 'Ashwagandha', 'أشواغاندا'),
        what: L('Less stress and anxiety, better sleep.', 'Menos estresse e ansiedade, sono melhor.', 'توتر وقلق أقل ونوم أفضل.'),
        dose: L('300-600 mg a day', '300-600 mg por dia', '٣٠٠-٦٠٠ ملغ يوميًا'),
        timing: L('At night, or split between morning and night', 'À noite, ou dividida entre manhã e noite', 'في الليل، أو مقسمة بين الصباح والمساء'),
        caution: L('Avoid in pregnancy and with thyroid disease.', 'Evitar na gravidez e em doenças da tireoide.', 'تجنبه أثناء الحمل ومع أمراض الغدة الدرقية.'),
        goals: ['wellbeing'], slots: ['bedtime']
    },
    {
        id: 'multivitamin', emoji: '💊', name: L('Multivitamin', 'Multivitamínico', 'فيتامينات متعددة'),
        what: L('A safety net for vitamins and minerals when the diet is limited (dieting, travel, few vegetables).', 'Uma garantia de vitaminas e minerais quando a alimentação é limitada (dieta, viagem, poucos vegetais).', 'ضمان للفيتامينات والمعادن عندما يكون الغذاء محدودًا (حمية، سفر، قلة الخضار).'),
        dose: L('1 a day', '1 por dia', 'حبة واحدة يوميًا'),
        timing: L('With breakfast', 'No café da manhã', 'مع الفطور'),
        goals: ['wellbeing'], slots: ['breakfast']
    },
    {
        id: 'iron', emoji: '🩸', name: L('Iron', 'Ferro', 'حديد'),
        what: L('Only when a blood test shows low iron (common in women and endurance athletes). Low iron causes tiredness.', 'Só quando o exame de sangue mostra ferro baixo (comum em mulheres e atletas de resistência). Ferro baixo causa cansaço.', 'فقط عندما يظهر فحص الدم نقصًا في الحديد (شائع لدى النساء ورياضيي التحمل). نقص الحديد يسبب التعب.'),
        dose: L('As prescribed by the doctor', 'Conforme prescrição médica', 'حسب وصفة الطبيب'),
        timing: L('Away from coffee, tea, milk and calcium; with vitamin C', 'Longe de café, chá, leite e cálcio; com vitamina C', 'بعيدًا عن القهوة والشاي والحليب والكالسيوم؛ مع فيتامين سي'),
        caution: L('Do not take without a blood test: too much iron is harmful.', 'Não tome sem exame: ferro em excesso faz mal.', 'لا تتناوله بدون فحص: زيادة الحديد ضارة.'),
        goals: ['wellbeing'], slots: ['any']
    },
];

export const SUPPLEMENT_BY_ID = new Map(SUPPLEMENTS.map(s => [s.id, s]));
