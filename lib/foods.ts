// Food guide: approximate values per 100 g (or 100 ml for drinks), from standard food tables.
// Cooked weight for meat, fish, rice, pasta and legumes. Values are a guide, not lab-exact.

export type Lang3 = { en: string; pt: string; ar: string };
export type FoodCategory = 'protein' | 'carbs' | 'fruit' | 'veg' | 'fat' | 'dairy' | 'meals' | 'snacks';
export type Food = {
    id: string;
    emoji: string;
    cat: FoodCategory;
    name: Lang3;
    /** kcal, protein g, carbs g, fat g per 100 g/ml */
    per100: [number, number, number, number];
    /** Usual portion in g/ml and how to say it */
    portion: number;
    portionName: Lang3;
    ml?: boolean;
};

const f = (id: string, emoji: string, cat: FoodCategory, en: string, pt: string, ar: string,
    per100: Food['per100'], portion: number, pen: string, ppt: string, par: string, ml = false): Food =>
    ({ id, emoji, cat, name: { en, pt, ar }, per100, portion, portionName: { en: pen, pt: ppt, ar: par }, ml });

export const FOODS: Food[] = [
    // Protein
    f('chicken-breast', '🍗', 'protein', 'Chicken breast (grilled)', 'Peito de frango (grelhado)', 'صدر دجاج مشوي', [165, 31, 0, 3.6], 150, '1 fillet', '1 filé', 'قطعة واحدة'),
    f('chicken-thigh', '🍗', 'protein', 'Chicken thigh (no skin)', 'Sobrecoxa de frango (sem pele)', 'فخذ دجاج بدون جلد', [209, 26, 0, 10.9], 120, '1 large thigh', '1 sobrecoxa grande', 'فخذ كبير'),
    f('turkey-breast', '🦃', 'protein', 'Turkey breast', 'Peito de peru', 'صدر ديك رومي', [135, 30, 0, 1], 120, '1 portion', '1 porção', 'حصة واحدة'),
    f('lean-beef', '🥩', 'protein', 'Lean beef (cooked)', 'Carne bovina magra (cozida)', 'لحم بقري قليل الدهن', [200, 27, 0, 10], 150, '1 steak', '1 bife', 'شريحة واحدة'),
    f('lamb', '🍖', 'protein', 'Lean lamb (cooked)', 'Cordeiro magro (cozido)', 'لحم ضأن قليل الدهن', [206, 28, 0, 9.5], 150, '1 portion', '1 porção', 'حصة واحدة'),
    f('salmon', '🐟', 'protein', 'Salmon (cooked)', 'Salmão (cozido)', 'سلمون مطبوخ', [206, 22, 0, 12], 150, '1 fillet', '1 posta', 'قطعة واحدة'),
    f('white-fish', '🐟', 'protein', 'White fish (hammour, tilapia)', 'Peixe branco (hamour, tilápia)', 'سمك أبيض (هامور، بلطي)', [128, 26, 0, 2.7], 150, '1 fillet', '1 filé', 'قطعة واحدة'),
    f('tuna-can', '🥫', 'protein', 'Tuna in water (canned)', 'Atum em água (lata)', 'تونة بالماء (معلبة)', [116, 26, 0, 0.8], 120, '1 can, drained', '1 lata escorrida', 'علبة مصفاة'),
    f('shrimp', '🦐', 'protein', 'Shrimp (cooked)', 'Camarão (cozido)', 'روبيان مطبوخ', [99, 24, 0.2, 0.3], 150, '1 portion', '1 porção', 'حصة واحدة'),
    f('egg', '🥚', 'protein', 'Whole egg', 'Ovo inteiro', 'بيضة كاملة', [143, 12.6, 0.7, 9.5], 50, '1 large egg', '1 ovo grande', 'بيضة كبيرة'),
    f('egg-white', '🥚', 'protein', 'Egg whites', 'Claras de ovo', 'بياض البيض', [52, 11, 0.7, 0.2], 100, '3 whites', '3 claras', '٣ بياض'),
    f('whey', '🥤', 'protein', 'Whey protein', 'Whey protein', 'واي بروتين', [400, 80, 10, 5], 30, '1 scoop', '1 scoop', 'مغرفة واحدة'),
    f('tofu', '🧊', 'protein', 'Tofu (firm)', 'Tofu (firme)', 'توفو', [144, 17, 3, 9], 150, '1 portion', '1 porção', 'حصة واحدة'),

    // Dairy
    f('greek-yogurt', '🥣', 'dairy', 'Greek yogurt 0%', 'Iogurte grego 0%', 'زبادي يوناني خالي الدسم', [59, 10, 3.6, 0.4], 170, '1 pot', '1 pote', 'علبة واحدة'),
    f('cottage', '🥣', 'dairy', 'Cottage cheese (light)', 'Queijo cottage (light)', 'جبن قريش', [81, 11, 3.4, 2.3], 100, '½ cup', '½ xícara', 'نصف كوب'),
    f('labneh', '🥣', 'dairy', 'Labneh', 'Labneh (coalhada)', 'لبنة', [160, 8, 4, 12], 30, '2 tablespoons', '2 colheres de sopa', 'ملعقتان كبيرتان'),
    f('milk-skim', '🥛', 'dairy', 'Skimmed milk', 'Leite desnatado', 'حليب خالي الدسم', [34, 3.4, 5, 0.1], 250, '1 glass', '1 copo', 'كوب واحد', true),
    f('milk-whole', '🥛', 'dairy', 'Whole milk', 'Leite integral', 'حليب كامل الدسم', [61, 3.2, 4.8, 3.3], 250, '1 glass', '1 copo', 'كوب واحد', true),
    f('laban', '🥛', 'dairy', 'Laban (low fat)', 'Laban / leite fermentado', 'لبن قليل الدسم', [42, 3.3, 4.8, 1], 250, '1 glass', '1 copo', 'كوب واحد', true),
    f('halloumi', '🧀', 'dairy', 'Halloumi', 'Halloumi', 'حلوم', [321, 21, 2.2, 25], 50, '2 slices', '2 fatias', 'شريحتان'),
    f('feta', '🧀', 'dairy', 'Feta cheese', 'Queijo feta', 'جبنة فيتا', [264, 14, 4, 21], 30, '1 piece', '1 pedaço', 'قطعة واحدة'),
    f('cheddar', '🧀', 'dairy', 'Cheddar cheese', 'Queijo cheddar', 'جبنة شيدر', [403, 25, 1.3, 33], 30, '1 slice', '1 fatia', 'شريحة واحدة'),

    // Carbs
    f('white-rice', '🍚', 'carbs', 'White rice (cooked)', 'Arroz branco (cozido)', 'أرز أبيض مطبوخ', [130, 2.7, 28, 0.3], 150, '1 cup', '1 xícara', 'كوب واحد'),
    f('brown-rice', '🍚', 'carbs', 'Brown rice (cooked)', 'Arroz integral (cozido)', 'أرز بني مطبوخ', [123, 2.7, 26, 1], 150, '1 cup', '1 xícara', 'كوب واحد'),
    f('oats', '🥣', 'carbs', 'Oats (dry)', 'Aveia (crua)', 'شوفان', [379, 13.2, 67.7, 6.5], 40, '½ cup', '½ xícara', 'نصف كوب'),
    f('pasta', '🍝', 'carbs', 'Pasta (cooked)', 'Macarrão (cozido)', 'معكرونة مطبوخة', [158, 5.8, 31, 0.9], 180, '1 plate', '1 prato', 'طبق واحد'),
    f('potato', '🥔', 'carbs', 'Potato (boiled)', 'Batata (cozida)', 'بطاطس مسلوقة', [87, 1.9, 20, 0.1], 200, '1 medium', '1 média', 'حبة متوسطة'),
    f('sweet-potato', '🍠', 'carbs', 'Sweet potato (baked)', 'Batata-doce (assada)', 'بطاطا حلوة مشوية', [90, 2, 20.7, 0.2], 150, '1 medium', '1 média', 'حبة متوسطة'),
    f('quinoa', '🥣', 'carbs', 'Quinoa (cooked)', 'Quinoa (cozida)', 'كينوا مطبوخة', [120, 4.4, 21.3, 1.9], 150, '1 cup', '1 xícara', 'كوب واحد'),
    f('wholemeal-bread', '🍞', 'carbs', 'Wholemeal bread', 'Pão integral', 'خبز أسمر', [247, 13, 41, 3.4], 60, '2 slices', '2 fatias', 'شريحتان'),
    f('arabic-bread', '🫓', 'carbs', 'Arabic bread (pita)', 'Pão sírio (pita)', 'خبز عربي', [275, 9, 55.7, 1.2], 60, '1 small loaf', '1 pão pequeno', 'رغيف صغير'),
    f('lentils', '🫘', 'carbs', 'Lentils (cooked)', 'Lentilha (cozida)', 'عدس مطبوخ', [116, 9, 20, 0.4], 150, '¾ cup', '¾ xícara', '¾ كوب'),
    f('chickpeas', '🫘', 'carbs', 'Chickpeas (cooked)', 'Grão-de-bico (cozido)', 'حمص حب مطبوخ', [164, 8.9, 27.4, 2.6], 150, '¾ cup', '¾ xícara', '¾ كوب'),
    f('beans', '🫘', 'carbs', 'Beans (cooked)', 'Feijão (cozido)', 'فاصوليا مطبوخة', [127, 8.7, 22.8, 0.5], 150, '1 ladle', '1 concha', 'مغرفة واحدة'),
    f('rice-cakes', '🍘', 'carbs', 'Rice cakes', 'Biscoito de arroz', 'كعك الأرز', [387, 8, 81, 2.8], 18, '2 cakes', '2 unidades', 'قطعتان'),

    // Fruit
    f('banana', '🍌', 'fruit', 'Banana', 'Banana', 'موز', [89, 1.1, 22.8, 0.3], 120, '1 medium', '1 média', 'حبة متوسطة'),
    f('apple', '🍎', 'fruit', 'Apple', 'Maçã', 'تفاح', [52, 0.3, 13.8, 0.2], 180, '1 medium', '1 média', 'حبة متوسطة'),
    f('dates', '🌴', 'fruit', 'Dates', 'Tâmaras', 'تمر', [282, 2.5, 75, 0.4], 24, '3 dates', '3 tâmaras', '٣ تمرات'),
    f('orange', '🍊', 'fruit', 'Orange', 'Laranja', 'برتقال', [47, 0.9, 11.8, 0.1], 150, '1 medium', '1 média', 'حبة متوسطة'),
    f('strawberries', '🍓', 'fruit', 'Strawberries', 'Morangos', 'فراولة', [32, 0.7, 7.7, 0.3], 150, '1 cup', '1 xícara', 'كوب واحد'),
    f('mango', '🥭', 'fruit', 'Mango', 'Manga', 'مانجو', [60, 0.8, 15, 0.4], 150, '1 cup, cubed', '1 xícara em cubos', 'كوب مقطع'),
    f('watermelon', '🍉', 'fruit', 'Watermelon', 'Melancia', 'بطيخ', [30, 0.6, 7.6, 0.2], 250, '1 big slice', '1 fatia grande', 'شريحة كبيرة'),
    f('grapes', '🍇', 'fruit', 'Grapes', 'Uvas', 'عنب', [69, 0.7, 18, 0.2], 100, '1 cup', '1 xícara', 'كوب واحد'),

    // Vegetables
    f('salad', '🥗', 'veg', 'Green salad (lettuce, tomato, cucumber)', 'Salada verde (alface, tomate, pepino)', 'سلطة خضراء', [18, 1, 3.5, 0.2], 200, '1 big bowl', '1 tigela grande', 'وعاء كبير'),
    f('broccoli', '🥦', 'veg', 'Broccoli (cooked)', 'Brócolis (cozido)', 'بروكلي مطبوخ', [35, 2.4, 7.2, 0.4], 150, '1 cup', '1 xícara', 'كوب واحد'),
    f('spinach', '🥬', 'veg', 'Spinach', 'Espinafre', 'سبانخ', [23, 2.9, 3.6, 0.4], 60, '2 cups raw', '2 xícaras cru', 'كوبان نيء'),
    f('carrot', '🥕', 'veg', 'Carrot', 'Cenoura', 'جزر', [41, 0.9, 9.6, 0.2], 80, '1 medium', '1 média', 'حبة متوسطة'),
    f('green-beans', '🫛', 'veg', 'Green beans (cooked)', 'Vagem (cozida)', 'فاصوليا خضراء', [35, 1.9, 7.9, 0.3], 125, '1 cup', '1 xícara', 'كوب واحد'),
    f('mixed-veg', '🥕', 'veg', 'Mixed vegetables (cooked)', 'Legumes variados (cozidos)', 'خضار مشكلة مطبوخة', [65, 2.6, 13, 0.3], 150, '1 cup', '1 xícara', 'كوب واحد'),

    // Fats
    f('olive-oil', '🫒', 'fat', 'Olive oil', 'Azeite de oliva', 'زيت زيتون', [884, 0, 0, 100], 13, '1 tablespoon', '1 colher de sopa', 'ملعقة كبيرة', true),
    f('avocado', '🥑', 'fat', 'Avocado', 'Abacate', 'أفوكادو', [160, 2, 8.5, 14.7], 70, '½ avocado', '½ abacate', 'نصف حبة'),
    f('almonds', '🌰', 'fat', 'Almonds', 'Amêndoas', 'لوز', [579, 21, 22, 50], 30, '1 handful (~23)', '1 punhado (~23)', 'حفنة (~٢٣)'),
    f('cashews', '🥜', 'fat', 'Cashews', 'Castanha de caju', 'كاجو', [553, 18, 30, 44], 30, '1 handful', '1 punhado', 'حفنة'),
    f('walnuts', '🌰', 'fat', 'Walnuts', 'Nozes', 'جوز', [654, 15, 14, 65], 30, '1 handful', '1 punhado', 'حفنة'),
    f('peanut-butter', '🥜', 'fat', 'Peanut butter', 'Pasta de amendoim', 'زبدة الفول السوداني', [588, 25, 20, 50], 32, '2 tablespoons', '2 colheres de sopa', 'ملعقتان كبيرتان'),
    f('tahini', '🥣', 'fat', 'Tahini', 'Tahine', 'طحينة', [595, 17, 21, 54], 15, '1 tablespoon', '1 colher de sopa', 'ملعقة كبيرة'),
    f('butter', '🧈', 'fat', 'Butter', 'Manteiga', 'زبدة', [717, 0.9, 0.1, 81], 10, '1 teaspoon', '1 colher de chá', 'ملعقة صغيرة'),
    f('dark-chocolate', '🍫', 'fat', 'Dark chocolate 70%', 'Chocolate amargo 70%', 'شوكولاتة داكنة ٧٠٪', [598, 7.8, 46, 43], 20, '2 squares', '2 quadradinhos', 'مربعان'),

    // Meals (typical portions, approximate)
    f('hummus', '🥣', 'meals', 'Hummus', 'Homus', 'حمص بالطحينة', [166, 7.9, 14.3, 9.6], 60, '¼ cup', '¼ xícara', 'ربع كوب'),
    f('falafel', '🧆', 'meals', 'Falafel', 'Falafel', 'فلافل', [333, 13.3, 31.8, 17.8], 85, '5 pieces', '5 unidades', '٥ حبات'),
    f('shawarma', '🌯', 'meals', 'Chicken shawarma wrap', 'Shawarma de frango (wrap)', 'شاورما دجاج', [200, 12, 18, 8.8], 250, '1 wrap', '1 wrap', 'لفة واحدة'),
    f('machboos', '🍛', 'meals', 'Chicken machboos', 'Machboos de frango (arroz com frango)', 'مجبوس دجاج', [157, 8.6, 18.6, 5.1], 350, '1 plate', '1 prato', 'طبق واحد'),
    f('pizza', '🍕', 'meals', 'Pizza', 'Pizza', 'بيتزا', [266, 11, 33, 10], 110, '1 slice', '1 fatia', 'شريحة واحدة'),
    f('burger', '🍔', 'meals', 'Burger (fast food)', 'Hambúrguer (fast food)', 'برجر', [250, 13, 24, 11], 220, '1 burger', '1 hambúrguer', 'برجر واحد'),
    f('fries', '🍟', 'meals', 'French fries', 'Batata frita', 'بطاطس مقلية', [312, 3.4, 41, 15], 120, '1 medium portion', '1 porção média', 'حصة متوسطة'),

    // Snacks and drinks
    f('protein-bar', '🍫', 'snacks', 'Protein bar', 'Barra de proteína', 'لوح بروتين', [367, 33, 37, 12], 60, '1 bar', '1 barra', 'لوح واحد'),
    f('croissant', '🥐', 'snacks', 'Croissant', 'Croissant', 'كرواسون', [406, 8.2, 45.8, 21], 60, '1 croissant', '1 croissant', 'كرواسون واحد'),
    f('soft-drink', '🥤', 'snacks', 'Soft drink', 'Refrigerante', 'مشروب غازي', [42, 0, 10.6, 0], 330, '1 can', '1 lata', 'علبة واحدة', true),
    f('orange-juice', '🧃', 'snacks', 'Orange juice', 'Suco de laranja', 'عصير برتقال', [45, 0.7, 10.4, 0.2], 250, '1 glass', '1 copo', 'كوب واحد', true),
    f('latte', '☕', 'snacks', 'Latte (whole milk)', 'Café com leite (latte)', 'لاتيه', [56, 3, 4.6, 3], 350, '1 medium cup', '1 copo médio', 'كوب متوسط', true),
    f('karak', '🍵', 'snacks', 'Karak tea', 'Chá karak', 'شاي كرك', [65, 1.8, 10, 2], 200, '1 cup', '1 copo', 'كوب واحد', true),
];

export const FOOD_BY_ID = new Map(FOODS.map(x => [x.id, x]));

export const CATEGORIES: { id: FoodCategory; emoji: string; name: Lang3 }[] = [
    { id: 'protein', emoji: '🍗', name: { en: 'Protein', pt: 'Proteínas', ar: 'بروتين' } },
    { id: 'dairy', emoji: '🥛', name: { en: 'Dairy', pt: 'Laticínios', ar: 'ألبان' } },
    { id: 'carbs', emoji: '🍚', name: { en: 'Carbs', pt: 'Carboidratos', ar: 'كربوهيدرات' } },
    { id: 'fruit', emoji: '🍎', name: { en: 'Fruit', pt: 'Frutas', ar: 'فواكه' } },
    { id: 'veg', emoji: '🥦', name: { en: 'Vegetables', pt: 'Vegetais', ar: 'خضار' } },
    { id: 'fat', emoji: '🥑', name: { en: 'Good fats', pt: 'Gorduras boas', ar: 'دهون صحية' } },
    { id: 'meals', emoji: '🍛', name: { en: 'Meals', pt: 'Pratos', ar: 'وجبات' } },
    { id: 'snacks', emoji: '🥤', name: { en: 'Snacks & drinks', pt: 'Lanches e bebidas', ar: 'وجبات خفيفة ومشروبات' } },
];

export type Macros = { kcal: number; p: number; c: number; f: number };

export function macrosFor(food: Food, grams: number): Macros {
    const k = grams / 100;
    const [kcal, p, c, fat] = food.per100;
    return { kcal: kcal * k, p: p * k, c: c * k, f: fat * k };
}

export function sumMacros(items: { id: string; g: number }[]): Macros {
    const total = { kcal: 0, p: 0, c: 0, f: 0 };
    for (const it of items) {
        const food = FOOD_BY_ID.get(it.id);
        if (!food) continue;
        const m = macrosFor(food, it.g);
        total.kcal += m.kcal; total.p += m.p; total.c += m.c; total.f += m.f;
    }
    return total;
}

export type Goal = 'lose' | 'maintain' | 'gain';
export type Activity = 'low' | 'moderate' | 'high';

/**
 * Starting targets from body weight (simple coach method, adjust after 2-3 weeks):
 * calories = kg x factor (goal and activity), protein in g/kg, fat 25% of calories, carbs the rest.
 */
export function suggestTargets(weightKg: number, goal: Goal, activity: Activity) {
    const factor = { lose: { low: 24, moderate: 27, high: 30 }, maintain: { low: 28, moderate: 32, high: 36 }, gain: { low: 33, moderate: 37, high: 41 } }[goal][activity];
    const proteinPerKg = { lose: 2.2, maintain: 1.8, gain: 2.0 }[goal];
    const calories = Math.round((weightKg * factor) / 50) * 50;
    const protein = Math.round(weightKg * proteinPerKg);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
    return { calories, protein, carbs, fat };
}

// ---------------------------------------------------------------------------
// Tips (shown to clients; written in the three app languages)
// ---------------------------------------------------------------------------
export const PLATE: { emoji: string; share: number; name: Lang3; examples: Lang3 }[] = [
    { emoji: '🥦', share: 50, name: { en: 'Vegetables', pt: 'Vegetais', ar: 'خضار' }, examples: { en: 'salad, broccoli, carrots, green beans', pt: 'salada, brócolis, cenoura, vagem', ar: 'سلطة، بروكلي، جزر، فاصوليا خضراء' } },
    { emoji: '🍗', share: 25, name: { en: 'Protein', pt: 'Proteína', ar: 'بروتين' }, examples: { en: 'chicken, fish, eggs, lean meat, tofu', pt: 'frango, peixe, ovos, carne magra, tofu', ar: 'دجاج، سمك، بيض، لحم قليل الدهن، توفو' } },
    { emoji: '🍚', share: 25, name: { en: 'Carbs', pt: 'Carboidratos', ar: 'كربوهيدرات' }, examples: { en: 'rice, potato, bread, pasta, fruit', pt: 'arroz, batata, pão, macarrão, fruta', ar: 'أرز، بطاطس، خبز، معكرونة، فاكهة' } },
];

export const TIPS: Record<'general' | Goal, { emoji: string; text: Lang3 }[]> = {
    general: [
        { emoji: '🍗', text: { en: 'Have a palm-sized portion of protein in every meal.', pt: 'Coma uma porção de proteína do tamanho da palma da mão em cada refeição.', ar: 'تناول حصة بروتين بحجم كف اليد في كل وجبة.' } },
        { emoji: '💧', text: { en: 'Drink water through the day; most "hunger" between meals is thirst.', pt: 'Beba água ao longo do dia; muita "fome" entre as refeições é sede.', ar: 'اشرب الماء طوال اليوم؛ كثير من "الجوع" بين الوجبات هو عطش.' } },
        { emoji: '🥗', text: { en: 'Fill half the plate with vegetables: more food, fewer calories.', pt: 'Encha metade do prato com vegetais: mais comida, menos calorias.', ar: 'املأ نصف الطبق بالخضار: طعام أكثر وسعرات أقل.' } },
        { emoji: '🫒', text: { en: 'Oil counts: 1 tablespoon is about 120 kcal. Measure it.', pt: 'Óleo conta: 1 colher de sopa tem cerca de 120 kcal. Meça.', ar: 'الزيت يُحسب: ملعقة كبيرة فيها حوالي ١٢٠ سعرة. قِسها.' } },
        { emoji: '🥤', text: { en: 'Drinks add up fast: juice, soft drinks and karak can be 300+ kcal a day.', pt: 'Bebidas somam rápido: suco, refrigerante e karak podem passar de 300 kcal por dia.', ar: 'المشروبات تتراكم بسرعة: العصير والمشروبات الغازية والكرك قد تتجاوز ٣٠٠ سعرة يوميا.' } },
        { emoji: '😴', text: { en: 'Sleep 7+ hours: poor sleep increases hunger and cravings.', pt: 'Durma 7 horas ou mais: dormir mal aumenta a fome e a vontade de doces.', ar: 'نم ٧ ساعات أو أكثر: قلة النوم تزيد الجوع والرغبة في الحلويات.' } },
    ],
    lose: [
        { emoji: '🍽️', text: { en: 'Start meals with salad or vegetables, then protein, then carbs.', pt: 'Comece a refeição pela salada ou vegetais, depois a proteína e por último o carboidrato.', ar: 'ابدأ الوجبة بالسلطة أو الخضار، ثم البروتين، ثم الكربوهيدرات.' } },
        { emoji: '🍚', text: { en: 'Keep carbs to a fist-sized portion per meal.', pt: 'Mantenha o carboidrato em uma porção do tamanho do punho por refeição.', ar: 'اجعل الكربوهيدرات بحجم قبضة اليد في كل وجبة.' } },
        { emoji: '🔁', text: { en: 'Smart swaps: soft drink → zero drink, fries → baked potato, croissant → eggs on wholemeal toast.', pt: 'Trocas inteligentes: refrigerante → zero, batata frita → batata assada, croissant → ovos com pão integral.', ar: 'بدائل ذكية: مشروب غازي ← زيرو، بطاطس مقلية ← بطاطس مشوية، كرواسون ← بيض مع خبز أسمر.' } },
        { emoji: '🍎', text: { en: 'Snack on protein or fruit: Greek yogurt, an apple, tuna, a few almonds.', pt: 'Lanche de proteína ou fruta: iogurte grego, maçã, atum, algumas amêndoas.', ar: 'وجبة خفيفة من البروتين أو الفاكهة: زبادي يوناني، تفاحة، تونة، بعض اللوز.' } },
    ],
    maintain: [
        { emoji: '⚖️', text: { en: 'Keep the same meal times most days; it makes portions easier to control.', pt: 'Mantenha os mesmos horários de refeição na maioria dos dias; fica mais fácil controlar as porções.', ar: 'حافظ على مواعيد الوجبات نفسها معظم الأيام؛ يسهل ذلك التحكم بالحصص.' } },
        { emoji: '🏋️', text: { en: 'Eat carbs around training: before for energy, after to recover.', pt: 'Coma carboidrato perto do treino: antes para ter energia, depois para recuperar.', ar: 'تناول الكربوهيدرات حول التمرين: قبله للطاقة وبعده للتعافي.' } },
        { emoji: '🎉', text: { en: 'Enjoy a free meal now and then, then go back to normal at the next meal.', pt: 'Aproveite uma refeição livre de vez em quando e volte ao normal na refeição seguinte.', ar: 'استمتع بوجبة حرة أحيانا ثم عد إلى روتينك في الوجبة التالية.' } },
    ],
    gain: [
        { emoji: '🍽️', text: { en: 'Eat 4-5 times a day; add a snack between meals.', pt: 'Coma 4 a 5 vezes por dia; inclua um lanche entre as refeições.', ar: 'تناول ٤-٥ وجبات يوميا؛ أضف وجبة خفيفة بين الوجبات.' } },
        { emoji: '🥜', text: { en: 'Easy extra calories: nuts, peanut butter, olive oil, dates, milk.', pt: 'Calorias extras fáceis: castanhas, pasta de amendoim, azeite, tâmaras, leite.', ar: 'سعرات إضافية سهلة: مكسرات، زبدة فول سوداني، زيت زيتون، تمر، حليب.' } },
        { emoji: '🥤', text: { en: 'A shake after training: milk + banana + oats + whey ≈ 600 kcal and 45 g protein.', pt: 'Shake pós-treino: leite + banana + aveia + whey ≈ 600 kcal e 45 g de proteína.', ar: 'مشروب بعد التمرين: حليب + موز + شوفان + واي ≈ ٦٠٠ سعرة و٤٥ غ بروتين.' } },
    ],
};

/** Example days (portions from the food list) to show what a day can look like. */
export const EXAMPLE_DAYS: Record<Goal, { meal: Lang3; items: { id: string; g: number }[] }[]> = {
    lose: [
        { meal: { en: 'Breakfast', pt: 'Café da manhã', ar: 'الفطور' }, items: [{ id: 'egg', g: 100 }, { id: 'egg-white', g: 100 }, { id: 'wholemeal-bread', g: 30 }, { id: 'strawberries', g: 150 }] },
        { meal: { en: 'Lunch', pt: 'Almoço', ar: 'الغداء' }, items: [{ id: 'chicken-breast', g: 150 }, { id: 'white-rice', g: 120 }, { id: 'salad', g: 200 }, { id: 'olive-oil', g: 7 }] },
        { meal: { en: 'Snack', pt: 'Lanche', ar: 'وجبة خفيفة' }, items: [{ id: 'greek-yogurt', g: 170 }, { id: 'apple', g: 180 }] },
        { meal: { en: 'Dinner', pt: 'Jantar', ar: 'العشاء' }, items: [{ id: 'white-fish', g: 180 }, { id: 'sweet-potato', g: 150 }, { id: 'broccoli', g: 150 }] },
    ],
    maintain: [
        { meal: { en: 'Breakfast', pt: 'Café da manhã', ar: 'الفطور' }, items: [{ id: 'oats', g: 60 }, { id: 'milk-skim', g: 250 }, { id: 'banana', g: 120 }, { id: 'whey', g: 30 }] },
        { meal: { en: 'Lunch', pt: 'Almoço', ar: 'الغداء' }, items: [{ id: 'lean-beef', g: 150 }, { id: 'white-rice', g: 180 }, { id: 'salad', g: 200 }, { id: 'olive-oil', g: 13 }] },
        { meal: { en: 'Snack', pt: 'Lanche', ar: 'وجبة خفيفة' }, items: [{ id: 'hummus', g: 60 }, { id: 'arabic-bread', g: 60 }, { id: 'carrot', g: 80 }] },
        { meal: { en: 'Dinner', pt: 'Jantar', ar: 'العشاء' }, items: [{ id: 'salmon', g: 150 }, { id: 'potato', g: 200 }, { id: 'green-beans', g: 125 }] },
    ],
    gain: [
        { meal: { en: 'Breakfast', pt: 'Café da manhã', ar: 'الفطور' }, items: [{ id: 'egg', g: 150 }, { id: 'wholemeal-bread', g: 90 }, { id: 'avocado', g: 70 }, { id: 'orange-juice', g: 250 }] },
        { meal: { en: 'Lunch', pt: 'Almoço', ar: 'الغداء' }, items: [{ id: 'chicken-thigh', g: 200 }, { id: 'white-rice', g: 250 }, { id: 'mixed-veg', g: 150 }, { id: 'olive-oil', g: 13 }] },
        { meal: { en: 'After training', pt: 'Pós-treino', ar: 'بعد التمرين' }, items: [{ id: 'milk-whole', g: 300 }, { id: 'banana', g: 120 }, { id: 'oats', g: 40 }, { id: 'whey', g: 30 }] },
        { meal: { en: 'Dinner', pt: 'Jantar', ar: 'العشاء' }, items: [{ id: 'lean-beef', g: 180 }, { id: 'pasta', g: 250 }, { id: 'salad', g: 150 }] },
        { meal: { en: 'Snack', pt: 'Lanche', ar: 'وجبة خفيفة' }, items: [{ id: 'greek-yogurt', g: 170 }, { id: 'almonds', g: 30 }, { id: 'dates', g: 24 }] },
    ],
};

const ACTIVITY_FACTOR: Record<Activity, number> = { low: 1.375, moderate: 1.55, high: 1.725 };

/**
 * More precise targets when the body composition is known (InBody or skinfolds):
 * BMR from lean mass (Katch-McArdle, or the measured InBody BMR), times activity, then the goal
 * (-20% to lose fat, +10% to gain). Protein per kg of lean mass, fat 25% of calories, carbs the rest.
 */
export function suggestTargetsFromLean(leanKg: number, goal: Goal, activity: Activity, measuredBmr?: number | null) {
    const bmr = measuredBmr && measuredBmr > 500 ? measuredBmr : Math.round(370 + 21.6 * leanKg);
    const tdee = Math.round(bmr * ACTIVITY_FACTOR[activity]);
    const calories = Math.round((tdee * { lose: 0.8, maintain: 1, gain: 1.1 }[goal]) / 50) * 50;
    const protein = Math.round(leanKg * { lose: 2.6, maintain: 2.2, gain: 2.4 }[goal]);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
    return { bmr, tdee, calories, protein, carbs, fat };
}

/**
 * Targets from sex, age, height and weight (Mifflin-St Jeor, adults 18+), when the lean mass is not known.
 * BMR x activity, then the goal (-20% to lose fat, +10% to gain). Protein per kg of body weight.
 */
export function suggestTargetsMifflin(weightKg: number, heightCm: number, age: number, sex: 'male' | 'female', goal: Goal, activity: Activity) {
    const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161));
    const tdee = Math.round(bmr * ACTIVITY_FACTOR[activity]);
    const calories = Math.round((tdee * { lose: 0.8, maintain: 1, gain: 1.1 }[goal]) / 50) * 50;
    const protein = Math.round(weightKg * { lose: 2.2, maintain: 1.8, gain: 2.0 }[goal]);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
    return { bmr, tdee, calories, protein, carbs, fat };
}
