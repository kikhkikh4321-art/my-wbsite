import type {
  AlgerianDish,
  ConditionConsideration,
  DishCategory,
  LocalizedText,
  NullableNutrientProfile,
  NutritionDataOrigin,
  RegionalVariation,
} from '../types/nutrition.ts';

function lt(en: string, fr: string, ar: string): LocalizedText {
  return { en, fr, ar };
}

function buildConditionNotes(params: {
  diabetes: [ConditionConsideration['focusLevel'], LocalizedText, LocalizedText];
  hypertension: [ConditionConsideration['focusLevel'], LocalizedText, LocalizedText];
  cardiovascular: [ConditionConsideration['focusLevel'], LocalizedText, LocalizedText];
  obesity: [ConditionConsideration['focusLevel'], LocalizedText, LocalizedText];
  ckd: [ConditionConsideration['focusLevel'], LocalizedText, LocalizedText];
}): ConditionConsideration[] {
  return [
    {
      condition: 'diabetes',
      focusLevel: params.diabetes[0],
      note: params.diabetes[1],
      preparationTip: params.diabetes[2],
    },
    {
      condition: 'hypertension',
      focusLevel: params.hypertension[0],
      note: params.hypertension[1],
      preparationTip: params.hypertension[2],
    },
    {
      condition: 'cardiovascular',
      focusLevel: params.cardiovascular[0],
      note: params.cardiovascular[1],
      preparationTip: params.cardiovascular[2],
    },
    {
      condition: 'obesity',
      focusLevel: params.obesity[0],
      note: params.obesity[1],
      preparationTip: params.obesity[2],
    },
    {
      condition: 'ckd',
      focusLevel: params.ckd[0],
      note: params.ckd[1],
      preparationTip: params.ckd[2],
    },
  ];
}

function standardSavoryNotes(
  carbSummary: string,
  sodiumSummary: string,
  fatSummary: string,
  kcalNote: string,
  ckdNote: string
): ConditionConsideration[] {
  return buildConditionNotes({
    diabetes: [
      'moderate_attention',
      lt(
        carbSummary,
        `La charge glycémique dépend de la portion de féculents et de l'accompagnement en légumes.`,
        `تعتمد الاستجابة السكرية على حجم حصة النشويات وتوازنها مع الخضار والألياف.`
      ),
      lt(
        'Pair with non-starchy cooked vegetables and measure the grain or bread portion before plating.',
        'Associez le plat à une belle part de légumes cuits et mesurez la portion de féculents.',
        'قدّمه مع حصة كافية من الخضار وقِس كمية النشويات أو الخبز قبل التقديم.'
      ),
    ],
    hypertension: [
      'moderate_attention',
      lt(
        sodiumSummary,
        `Le sodium dépend fortement du salage du bouillon, des fromages ou condiments salés ajoutés.`,
        `يختلف محتوى الصوديوم بشكل كبير حسب كمية الملح أو التوابل والمخللات المضافة أثناء الطهي.`
      ),
      lt(
        'Use garlic, cumin, cinnamon, or fresh herbs instead of bouillon cubes and limit salted condiments.',
        'Remplacez les cubes industriels par ail, cumin, cannelle et herbes fraîches.',
        'اعتمد على الثوم والكمون والقرفة والأعشاب الطازجة بدل مكعبات المرق المملحة.'
      ),
    ],
    cardiovascular: [
      'awareness',
      lt(
        fatSummary,
        `Le profil lipidique varie selon le choix entre huile d'olive, viandes maigres, smen ou friture.`,
        `يتحدد المحتوى الدهني حسب نوع الدهون المستخدمة (زيت الزيتون أو اللحوم قليلة الدسم مقابل السمن أو القلي).`
      ),
      lt(
        'Favor extra virgin olive oil, trim visible meat fat, and prefer simmering or steaming over deep-frying.',
        'Privilégiez l’huile d’olive vierge, dégraissez la viande et préférez la cuisson vapeur ou mijotée.',
        'فضّل زيت الزيتون البكر وتقليل الدهون الظاهرة مع الاعتماد على التفوير أو الطهي الهادئ.'
      ),
    ],
    obesity: [
      'moderate_attention',
      lt(
        kcalNote,
        `La densité énergétique varie selon la quantité de matières grasses ajoutées et la taille réelle de l'assiette.`,
        `تتغير السعرات الإجمالية تبعاً لكمية الزيت أو السمن وحجم الحصة المتناولة.`
      ),
      lt(
        'Serve pre-portioned plates with generous vegetables and lean protein for satiety.',
        'Servez à l’assiette individuelle avec légumes abondants et source protéique.',
        'اعتمد صحناً فردياً محدداً غنياً بالخضار والبروتين لتعزيز الشبع.'
      ),
    ],
    ckd: [
      'moderate_attention',
      lt(
        ckdNote,
        `À adapter individuellement selon le bilan rénal (potassium, phosphore, sodium, apports protéiques).`,
        `يُقيَّم فردياً وفق مرحلة القصور الكلوي والتحاليل المخبرية للبوتاسيوم والفوسفور والصوديوم.`
      ),
      lt(
        'Consult renal dietitian targets for broth consumption, soaking legumes/tubers, and total protein portion.',
        'Adaptez la part de bouillon, le trempage des légumes/légumineuses et les protéines selon l’avis néphrologique.',
        'تُضبط كمية المرق ونقع الخضار أو البقوليات وحصة البروتين حسب توصية أخصائي الكلى.'
      ),
    ],
  });
}

function sweetPastryNotes(carbDesc: string, fatDesc: string): ConditionConsideration[] {
  return buildConditionNotes({
    diabetes: [
      'high_attention',
      lt(
        carbDesc,
        `Riche en glucides simples (miel, sirop, dattes) et farine/semoule raffinée ; élévation rapide de la glycémie possible selon la quantité.`,
        `غني بالسكريات البسيطة (عسل أو شربات أو تمر) والسميد أو الدقيق؛ يرفع السكر سريعاً حسب حجم القطعة.`
      ),
      lt(
        'Keep portions small, enjoy occasionally after a fiber- and protein-rich meal rather than on an empty stomach.',
        'Limitez la portion à une petite pièce occasionnelle, idéalement après un repas riche en fibres et protéines.',
        'اكتفِ بقطعة صغيرة في المناسبات ويفضل تناولها بعد وجبة غنية بالألياف والبروتين وليس على معدة فارغة.'
      ),
    ],
    hypertension: [
      'awareness',
      lt(
        'Usually low in sodium unless leavened doughs or salted butter are used.',
        'Généralement pauvre en sodium hors pâtes levées très salées ou beurre salé.',
        'منخفض الصوديوم عادةً ما لم يُستخدم فيه زبد مملح.'
      ),
      lt(
        'Prepare with unsalted fat and pair with unsweetened mint tea or herbal infusion.',
        'Préparez sans sel ajouté et accompagnez d’un thé sans sucre.',
        'يُحضّر بدون ملح مضاف ويُقدّم مع شاي أو منقوع بدون سكر.'
      ),
    ],
    cardiovascular: [
      'moderate_attention',
      lt(
        fatDesc,
        `L'impact cardiovasculaire dépend du type de graisse (huile d'olive/amandes vs smen, beurre ou huile de friture réutilisée) et des sucres ajoutés.`,
        `يعتمد الأثر القلبي على نوع الدهون (لوز وزيت زيتون مقابل سمن أو قلي عميق) ومقدار السكر المضاف.`
      ),
      lt(
        'Prefer oven-baked almond or walnut versions over deep-fried syrup-soaked pastries.',
        'Préférez les versions cuites au four à base d’amandes ou noix aux pâtisseries frites.',
        'يفضّل اختيار الأنواع المخبوزة في الفرن والغنية بالمكسرات بدل المقلية والمشبعة بالشربات.'
      ),
    ],
    obesity: [
      'high_attention',
      lt(
        'High caloric density (often 320–480 kcal per 100 g) in compact bite-sized pieces.',
        'Forte densité énergétique (souvent 320–480 kcal/100 g) sous un faible volume.',
        'كثافة سعرات مرتفعة (غالباً 320–480 سعرة/100 غ) في قطع صغيرة الحجم.'
      ),
      lt(
        'Pre-plate a single measured piece instead of eating directly from a shared platter.',
        'Servez une seule pièce mesurée à l’assiette plutôt que sur plateau commun.',
        'حدد قطعة واحدة في صحن منفصل بدل التناول المباشر من الصينية.'
      ),
    ],
    ckd: [
      'moderate_attention',
      lt(
        'Almond, date, and sesame fillings increase potassium and phosphorus density per bite; honey/sugar adds non-potassium calories.',
        'Les garnitures aux amandes, dattes ou sésame augmentent le potassium et le phosphore.',
        'تزيد حشوات اللوز والتمر والسمسم من محتوى البوتاسيوم والفوسفور نسبياً.'
      ),
      lt(
        'Factor nut and date pastries into daily potassium and phosphorus allowances with your dietitian.',
        'Intégrez les pâtisseries aux amandes/dattes dans votre bilan quotidien de potassium/phosphore.',
        'يجب احتساب حصص الحلويات المحتوية على اللوز والتمر ضمن الميزان اليومي للبوتاسيوم والفوسفور.'
      ),
    ],
  });
}

type DishInput = {
  id: string;
  name: LocalizedText;
  alternativeNames: string[];
  region: LocalizedText;
  originNote?: LocalizedText;
  regionalVariations?: RegionalVariation[];
  category: DishCategory;
  servingSizeG: number;
  servingLabel: LocalizedText;
  description: LocalizedText;
  keyIngredients: LocalizedText;
  cookingMethod: LocalizedText;
  per100g: NullableNutrientProfile;
  glycemicContext: LocalizedText;
  conditionNotes: ConditionConsideration[];
  dataSource: string;
  dataOrigin: NutritionDataOrigin;
  requiresResearch?: boolean;
};

function makeDish(input: DishInput): AlgerianDish {
  return {
    id: input.id,
    name: input.name,
    alternativeNames: input.alternativeNames,
    region: input.region,
    originNote: input.originNote,
    regionalVariations: input.regionalVariations,
    category: input.category,
    preparationState: 'cooked',
    servingSizeG: input.servingSizeG,
    servingLabel: input.servingLabel,
    description: input.description,
    keyIngredients: input.keyIngredients,
    cookingMethod: input.cookingMethod,
    per100g: input.per100g,
    glycemicContext: input.glycemicContext,
    conditionNotes: input.conditionNotes,
    dataSource: input.dataSource,
    dataOrigin: input.dataOrigin,
    approvalStatus: 'approved',
    requiresResearch: input.requiresResearch ?? input.dataOrigin === 'research_needed',
    isBaseline: false,
  };
}

export const ALGERIAN_ENCYCLOPEDIA_DISHES: AlgerianDish[] = [
  // ================= MAIN DISHES & VARIATIONS =================
  makeDish({
    id: 'trida-constantinoise',
    name: lt('Trida (Square Pasta in Broth)', 'Trida (Pâtes Carrées en Sauce)', 'التريدة (عجائن مربعة بالمرق)'),
    alternativeNames: ['Trida', 'Treda', 'Trida beida', 'تريدة قسنطينية', 'تريدة'],
    region: lt('Eastern Algeria (widely prepared)', 'Est Algérien (préparation répandue)', 'الشرق الجزائري (تحضير واسع الانتشار)'),
    originNote: lt(
      'Widely prepared across Constantine and neighboring eastern provinces; household sauces vary between white and red broth.',
      'Répandue dans l’Est algérien, sans recette unique : la sauce peut être blanche ou rouge.',
      'منتشر في شرق الجزائر مع اختلاف الوصفات بين المرق الأبيض والأحمر.'
    ),
    regionalVariations: [
      {
        region: lt('White broth variant', 'Variante sauce blanche', 'نسخة المرق الأبيض'),
        variationName: lt('Trida Beida (Cinnamon & Chicken)', 'Trida Beida (Cannelle & Poulet)', 'تريدة بيضاء بالدجاج والقرفة'),
        differences: lt('Simmered in onion, pepper, cinnamon, chicken, and chickpea broth.', 'Mijotée dans un bouillon blanc à la cannelle, poulet et pois chiches.', 'مرق أبيض بالبصل والقرفة والدجاج والحمص.'),
      },
      {
        region: lt('Red broth variant', 'Variante sauce rouge', 'نسخة المرق الأحمر'),
        variationName: lt('Trida Sauce Rouge (Lamb & Paprika)', 'Trida Sauce Rouge (Agneau & Paprika)', 'تريدة حمراء باللحم والفلفل'),
        differences: lt('Uses tomato paste, paprika, and lamb instead of poultry.', 'Utilise concentré de tomate, paprika et viande d’agneau.', 'تُحضّر بالطماطم المصبرة والفلفل الأحمر ولحم الغنم.'),
      },
    ],
    category: 'regional_dish',
    servingSizeG: 320,
    servingLabel: lt('1 plate (320 g cooked)', '1 assiette (320 g cuit)', 'صحن متوسط (320 غ)'),
    description: lt(
      'Small hand-cut dried durum wheat pasta squares steamed and finished in a savory chicken and chickpea broth.',
      'Petits carrés de pâte de blé dur artisanale cuits à la vapeur puis imprégnés de bouillon de volaille et pois chiches.',
      'مربعات عجين القمح الصلب المفوّرة والمشربة بمرق الدجاج والحمص.'
    ),
    keyIngredients: lt(
      'Durum semolina pasta squares, chicken, chickpeas, onion, butter/olive oil, cinnamon, black pepper',
      'Carrés de pâte de semoule, poulet, pois chiches, oignon, beurre/huile d’olive, cannelle, poivre',
      'عجين مربعات السميد، دجاج، حمص، بصل، زبدة أو زيت زيتون، قرفة، فلفل أسود'
    ),
    cookingMethod: lt('Steamed twice then absorbed into simmering broth', 'Double cuisson vapeur puis absorption du bouillon', 'تفوير على مرحلتين ثم تشريب في المرق الهادئ'),
    per100g: {
      energyKcal: 162,
      proteinG: 8.6,
      carbsG: 21.8,
      fiberG: 1.9,
      sugarG: 1.2,
      totalFatG: 4.4,
      saturatedFatG: 1.3,
      sodiumMg: 245,
      potassiumMg: 165,
      phosphorusMg: 98,
      calciumMg: 19,
      ironMg: 1.1,
      vitaminCMg: 0.8,
    },
    glycemicContext: lt(
      'Dense pasta squares absorb broth while maintaining al-dente durum structure; portion size drives glycemic load.',
      'La semoule de blé dur en pâte conserve une structure dense mais reste riche en glucides par portion.',
      'عجين القمح الصلب كثيف النشويات؛ حجم الحصة ومحتوى الحمص والبروتين يحددان العبء السكري.'
    ),
    conditionNotes: standardSavoryNotes(
      '100 g supplies ~21.8 g carbs (~70 g in a 320 g serving). Add cooked greens on the side.',
      'Moderate sodium (~245 mg/100 g); finishing with salted butter elevates total sodium.',
      'Total fat ~4.4 g/100 g; saturated fat rises when finished generously with butter or smen.',
      'Moderate-to-high energy (~518 kcal per 320 g plate) because pasta absorbs fats.',
      'Contains ~165 mg K and 98 mg P per 100 g; lower in potassium than tomato-rich dishes.'
    ),
    dataSource: 'Ingredient-calculated (USDA FDC pasta/chicken/chickpea references)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'tlitli-boufarik',
    name: lt('Tlitli (Toasted Durum Orzo in Broth)', 'Tlitli (Langues d’Oiseau en Sauce)', 'التليتلي (عجائن محمصة بالمرق)'),
    alternativeNames: ['Tlitli', 'Tlitli blanc', 'Tlitli rouge', 'تليتلي'],
    region: lt('Multi-regional (Central & Eastern Algeria)', 'Multirégional (Centre & Est)', 'متعدد المناطق (الوسط والشرق)'),
    originNote: lt('Prepared in both white cinnamon-chicken broth and red tomato-meat versions across households.', 'Préparé en sauce blanche ou rouge selon les régions et familles.', 'يُحضّر بنسختين بيضاء وحمراء عبر ولايات الوسط والشرق.'),
    category: 'regional_dish',
    servingSizeG: 320,
    servingLabel: lt('1 plate (320 g cooked)', '1 assiette (320 g cuit)', 'صحن متوسط (320 غ)'),
    description: lt(
      'Rice-shaped durum wheat pasta lightly toasted dry, steamed, and simmered in spiced poultry and chickpea sauce.',
      'Pâtes en grains de blé dur légèrement dorées, cuites à la vapeur puis mijotées au bouillon de volaille et pois chiches.',
      'عجائن القمح الصلب الشبيهة بحبات الأرز، تُحمص وتُفوّر ثم تُجمّر في مرق الدجاج والحمص.'
    ),
    keyIngredients: lt('Durum wheat tlitli pasta, chicken, chickpeas, onion, olive oil/butter, garlic, spices', 'Pâtes tlitli, poulet, pois chiches, oignon, huile d’olive/beurre, épices', 'تليتلي، دجاج، حمص، بصل، زيت زيتون أو زبدة، توابل'),
    cookingMethod: lt('Dry-toasted, steamed, and oven/pot simmered', 'Torréfaction légère, vapeur puis mijotage', 'تحميص خفيف، تفوير ثم تجمير في المرق'),
    per100g: {
      energyKcal: 158,
      proteinG: 8.4,
      carbsG: 21.5,
      fiberG: 1.8,
      sugarG: 1.1,
      totalFatG: 4.1,
      saturatedFatG: 1.1,
      sodiumMg: 235,
      potassiumMg: 162,
      phosphorusMg: 96,
      calciumMg: 18,
      ironMg: 1.1,
      vitaminCMg: 0.7,
    },
    glycemicContext: lt(
      'Moderate glycemic load when paired with adequate poultry protein and chickpeas.',
      'Charge glycémique modérée grâce au blé dur et à l’apport protéique.',
      'عبء سكري متوسط عند توازنه مع البروتين والحمص.'
    ),
    conditionNotes: standardSavoryNotes(
      '~21.5 g carbohydrate per 100 g; keep portion around 200–250 g cooked for tighter carb targets.',
      'Broth salt and butter adjustments determine final sodium.',
      'Use olive oil instead of smen during toasting and finishing.',
      '~506 kcal per 320 g serving; adding vegetables on the side reduces energy density.',
      'Moderate phosphorus and potassium; limit pooled broth if fluid or potassium restricted.'
    ),
    dataSource: 'Ingredient-calculated (USDA FDC cooked durum pasta, chicken, chickpeas)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'tajine-hloue',
    name: lt('Tajine El Hlou (Sweet Prune & Apricot Stew)', 'Tajine Lahlou / El Hlou (Fruits Secs)', 'طاجين الحلو (بالبرقوق والمشمش المجفف)'),
    alternativeNames: ['Tajine Lahlou', 'Lham Lahlou', 'Tajine El Hlou', 'طاجين الحلو', 'لحم لحلو'],
    region: lt('Pan-Algerian ceremonial dish', 'Plat festif pan-algérien', 'طبق تقليدي منتشر عبر التراب الوطني'),
    regionalVariations: [
      {
        region: lt('With meat', 'Avec viande d’agneau', 'باللحم'),
        variationName: lt('Lham Lahlou', 'Lham Lahlou', 'لحم لحلو'),
        differences: lt('Includes slow-simmered lamb cubes alongside dried fruits.', 'Intègre des morceaux d’agneau mijotés avec les fruits secs.', 'يُضاف إليه قطع لحم الغنم المطهو ببطء.'),
      },
      {
        region: lt('Meatless version', 'Version sans viande', 'نسخة بدون لحم'),
        variationName: lt('Tajine Hloue Sans Viande', 'Tajine Hloue sans viande', 'طاجين حلو بدون لحم'),
        differences: lt('Prepared strictly with prunes, dried apricots, raisins, apples, syrup, orange blossom water.', 'Uniquement pruneaux, abricots secs, raisins secs, sirop et eau de fleur d’oranger.', 'فواكه مجففة فقط مع الشربات وماء الزهر والقرفة.'),
      },
    ],
    category: 'tajine_stew',
    servingSizeG: 180,
    servingLabel: lt('1 small festive bowl (180 g)', '1 petit bol (180 g)', 'زلافة صغيرة (180 غ)'),
    description: lt(
      'Sweet-savory ceremonial stew of prunes, dried apricots, golden raisins, cinnamon stick, orange blossom water, and optional lamb.',
      'Mets sucré-salé aux pruneaux, abricots secs, raisins secs, cannelle, fleur d’oranger et optionnellement agneau.',
      'طبق تقليدي بالبرقوق والمشمش المجفف والزبيب والقرفة وماء الزهر (مع اللحم أو بدونه).'
    ),
    keyIngredients: lt('Prunes, dried apricots, raisins, sugar, butter/smen, cinnamon, orange blossom water, roasted almonds, optional lamb', 'Pruneaux, abricots secs, raisins secs, sucre, beurre/smen, cannelle, fleur d’oranger, amandes', 'برقوق مجفف، مشمش مجفف، زبيب، سكر، سمن أو زبدة، قرفة، ماء الزهر، لوز، لحم غنم اختياري'),
    cookingMethod: lt('Gentle syrup reduction and fruit poaching', 'Réduction douce en sirop aromatisé', 'طهي هادئ في شربات معطر بالقرفة وماء الزهر'),
    per100g: {
      energyKcal: 218,
      proteinG: 4.8,
      carbsG: 39.5,
      fiberG: 2.9,
      sugarG: 33.4,
      totalFatG: 4.9,
      saturatedFatG: 2.4,
      sodiumMg: 48,
      potassiumMg: 345,
      phosphorusMg: 58,
      calciumMg: 29,
      ironMg: 1.2,
      vitaminCMg: 1.1,
    },
    glycemicContext: lt(
      'High sugar density (33.4 g/100 g) from dried fruits and added sugar syrup; modest portion control is essential.',
      'Teneur élevée en sucres (33,4 g/100 g) due aux fruits secs et au sirop ; portion modérée recommandée.',
      'محتوى عالٍ من السكريات (33.4 غ/100 غ) بسبب الفواكه المجففة والسكر؛ الحصة الصغيرة ضرورية.'
    ),
    conditionNotes: buildConditionNotes({
      diabetes: [
        'high_attention',
        lt('180 g bowl provides ~71 g carbs and ~60 g sugars; dried fruit + syrup drives rapid postprandial glucose excursion.', 'Un bol de 180 g apporte ~71 g de glucides dont ~60 g de sucres.', 'الزلافة (180 غ) توفر نحو 71 غ كربوهيدرات منها 60 غ سكريات.'),
        lt('Take 2–3 pieces of fruit with minimal syrup after a savory protein/vegetable course.', 'Limitez à 2–3 fruits avec très peu de sirop en fin de repas.', 'اكتفِ بحبتين أو ثلاث بدون الإكثار من المرق السكري بعد وجبة متوازنة.'),
      ],
      hypertension: [
        'awareness',
        lt('Naturally low in sodium (~48 mg/100 g) and provides potassium from dried fruits.', 'Naturellement pauvre en sodium (~48 mg/100 g) et source de potassium.', 'قليل الصوديوم بطبيعته (~48 ملغ/100 غ) وغني بالبوتاسيوم.'),
        lt('Avoid salted butter; cinnamon and orange blossom supply flavor without sodium.', 'Utilisez du beurre doux ; la cannelle parfume sans sel.', 'استخدم زبداً غير مملح.'),
      ],
      cardiovascular: [
        'moderate_attention',
        lt('Contains added sugars and saturated fat when butter/smen or fatty lamb cuts are used.', 'Apporte des sucres ajoutés et des graisses saturées selon le smen et la viande.', 'يحتوي سكراً مضافاً ودهوناً مشبعة عند استخدام السمن أو اللحم الدسم.'),
        lt('Choose lean lamb or meatless style, moderate added sugar, and garnish with unsalted toasted almonds.', 'Préférez une coupe maigre ou sans viande et modérez le sucre.', 'اختر لحماً قليل الدسم أو النسخة النباتية مع تقليل السكر والزبدة.'),
      ],
      obesity: [
        'high_attention',
        lt('Energy-dense (~392 kcal in 180 g) from concentrated fruit sugars and syrup.', 'Densité calorique importante (~392 kcal pour 180 g).', 'كثافة طاقوية مرتفعة (~392 سعرة في 180 غ).'),
        lt('Treat as an occasional small side or dessert portion (60–90 g).', 'Considérez comme une petite portion occasionnelle (60–90 g).', 'عامِله كحصة جانبية صغيرة (60–90 غ) في المناسبات.'),
      ],
      ckd: [
        'high_attention',
        lt('Prunes, apricots, and raisins concentrate potassium (~345 mg/100 g), demanding caution in hyperkalemia-prone CKD.', 'Les fruits secs concentrent le potassium (~345 mg/100 g) ; vigilance en MRC avancée.', 'الفواكه المجففة تركز البوتاسيوم (~345 ملغ/100 غ)، ما يستوجب حذراً في القصور الكلوي المتقدم.'),
        lt('Restrict portion and avoid drinking the concentrated fruit poaching syrup if potassium is limited.', 'Évitez de consommer le sirop concentré en cas de restriction potassique.', 'تجنب شرب المرق السكري المركز والتزم بحصة صغيرة جداً عند تقييد البوتاسيوم.'),
      ],
    }),
    dataSource: 'Ingredient-calculated (USDA FDC prunes, apricots, lamb, sugar)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'mhamsa-bouillon',
    name: lt('Mhamsa (Rolled Pearl Pasta in Tomato Broth)', 'Mhamsa (Pâtes Perlées en Sauce Rouge)', 'المحمصّة (عجائن دائرية بالمرق)'),
    alternativeNames: ['Mhamsa', 'Mhamssa', 'M’hamsa', 'محمصة', 'محمصة بالخضار'],
    region: lt('Pan-Algerian traditional preparation', 'Préparation traditionnelle pan-algérienne', 'طبق تقليدي منتشر عبر كل الجزائر'),
    category: 'regional_dish',
    servingSizeG: 320,
    servingLabel: lt('1 bowl (320 g cooked)', '1 bol (320 g cuit)', 'زلافة متوسطة (320 غ)'),
    description: lt(
      'Hand-rolled coarse durum pasta pearls cooked directly in a tomato-chickpea-coriander broth (or milk-based version).',
      'Perles de semoule roulées à la main, mijotées dans un bouillon tomate-pois chiches-coriandre (ou au lait).',
      'حبيبات عجين سميد مفتولة ومطهوة في مرق الطماطم والحمص والكسبر (أو بالحليب).'
    ),
    keyIngredients: lt('Hand-rolled durum pasta pearls, tomato, chickpeas, onion, coriander, olive oil, ras el hanout, optional meat/milk', 'Mhamsa de semoule, tomate, pois chiches, oignon, coriandre, huile d’olive, épices', 'محمصة السميد، طماطم، حمص، بصل، كسبر، زيت زيتون، توابل'),
    cookingMethod: lt('Direct simmering in spiced broth', 'Mijotage direct dans le bouillon', 'طهي مباشر في المرق المتبل'),
    per100g: {
      energyKcal: 118,
      proteinG: 4.5,
      carbsG: 19.2,
      fiberG: 2.1,
      sugarG: 1.6,
      totalFatG: 2.4,
      saturatedFatG: 0.4,
      sodiumMg: 215,
      potassiumMg: 185,
      phosphorusMg: 72,
      calciumMg: 24,
      ironMg: 1.0,
      vitaminCMg: 3.2,
    },
    glycemicContext: lt(
      'Broth dilution lowers energy and carb density per 100 g compared to dry pasta; chickpeas add modest fiber.',
      'La cuisson en bouillon réduit la densité glucidique aux 100 g par rapport aux pâtes sèches.',
      'الطهي في المرق يقلل الكثافة الكربوهيدراتية لكل 100 غ مقارنة بالعجائن الجافة.'
    ),
    conditionNotes: standardSavoryNotes(
      '~19.2 g carbs per 100 g; keep chickpea and vegetable content generous to moderate glycemic spike.',
      'Moderate sodium (~215 mg/100 g); broth salt can be halved with fresh coriander and caraway.',
      'Low saturated fat (~0.4 g/100 g) when cooked with olive oil.',
      'Light-to-moderate energy density (~118 kcal/100 g), filling as a warm bowl.',
      'Tomato & chickpeas provide ~185 mg K per 100 g; portion broth carefully in advanced CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA FDC durum pasta, tomato, chickpeas, olive oil)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'chakhchoukha-dhfar',
    name: lt('Chakhchoukha Dhfar (Constantinoise)', 'Chakhchoukha Dfar / Constantinoise', 'شخشوخة الظفر (القسنطينية)'),
    alternativeNames: ['Chakhchoukha Dhfar', 'Chakhchoukha Constantinoise', 'Chakhchoukha Dfar', 'شخشوخة الظفر', 'شخشوخة قسنطينية'],
    region: lt('Constantine & Northeastern Algeria', 'Constantine & Nord-Est Algérien', 'قسنطينة والشرق الجزائري'),
    originNote: lt(
      'Distinct from Chakhchoukha Biskria: uses crisp baked semolina discs crumbled into fingernail-sized flakes ("dhfar") and steamed before absorbing meat broth.',
      'Distincte de la Chakhchoukha Biskria : utilise des feuilles de pâte cuites puis émiettées finement à la main avant d’être passées à la vapeur.',
      'تختلف عن شخشوخة بسكرة باستخدام رقاق مخبوز يُفتّت باليد إلى قطع صغيرة جداً ثم يُفوّر قبل تشريبه بالمرق.'
    ),
    category: 'regional_dish',
    servingSizeG: 340,
    servingLabel: lt('1 plate (340 g cooked)', '1 assiette (340 g cuit)', 'صحن (340 غ)'),
    description: lt(
      'Hand-pinched semolina flakes steamed and glazed with spiced lamb-chickpea-tomato broth and butter.',
      'Pâte de semoule cuite émiettée en petits éclats, cuite à la vapeur puis arrosée d’un bouillon riche d’agneau, pois chiches et beurre.',
      'عجين سميد مخبوز ومفتت باليد يُفوّر ثم يُسقى بمرق اللحم والحمص والطماطم والزبدة.'
    ),
    keyIngredients: lt('Hard durum semolina flakes, lamb, chickpeas, tomato paste, onion, butter/smen, black pepper, paprika', 'Pâte de semoule émiettée, agneau, pois chiches, concentré de tomate, oignon, beurre/smen', 'رقاق السميد المفتت، لحم غنم، حمص، طماطم مصبرة، بصل، زبدة أو سمن، توابل'),
    cookingMethod: lt('Griddle-baked sheets, steamed flakes, broth-absorbed', 'Cuisson sur tajine, émiettage, vapeur puis mijotage', 'طهي الرقاق على الطاجين ثم تفويره وتشريبه بالمرق'),
    per100g: {
      energyKcal: 184,
      proteinG: 8.8,
      carbsG: 22.4,
      fiberG: 2.0,
      sugarG: 1.5,
      totalFatG: 6.5,
      saturatedFatG: 2.7,
      sodiumMg: 265,
      potassiumMg: 192,
      phosphorusMg: 102,
      calciumMg: 21,
      ironMg: 1.4,
      vitaminCMg: 1.8,
    },
    glycemicContext: lt(
      'Dense re-steamed semolina flakes plus butter yield higher energy and moderate glycemic load.',
      'Les éclats de semoule beurrés apportent une charge glycémique et énergétique soutenue.',
      'رقاق السميد الكثيف مع الزبدة يعطي حملاً طاقوياً وسكرياً متوسطاً إلى مرتفع.'
    ),
    conditionNotes: standardSavoryNotes(
      '~76 g carbs per 340 g serving; combine with a green salad to slow glycemic absorption.',
      'Tomato paste and broth salt average ~265 mg Na/100 g (~900 mg per serving).',
      'Butter/smen + lamb elevates saturated fat (~2.7 g/100 g); trim lamb fat and halve finishing butter.',
      '~626 kcal per 340 g serving; control finishing butter quantity carefully.',
      'Contains ~192 mg K and 102 mg P per 100 g; lean meat portioning helps manage phosphorus.'
    ),
    dataSource: 'Calculated from ingredient weights (USDA semolina, lamb, chickpeas, butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'couscous-rouge-merguez',
    name: lt('Red Couscous with Lamb & Merguez (High Plateaus Style)', 'Couscous Sauce Rouge (Agneau & Merguez)', 'كسكس بالمرق الأحمر والمرقاز'),
    alternativeNames: ['Couscous rouge', 'Sekssou ahmar', 'Couscous merguez', 'كسكس أحمر', 'كسكس باللحم والمرقاز'],
    region: lt('High Plateaus, West & Central Variants', 'Hauts-Plateaux, Ouest & Centre', 'الهضاب العليا والغرب والوسط'),
    category: 'couscous',
    servingSizeG: 360,
    servingLabel: lt('1 large plate (360 g cooked)', '1 grande assiette (360 g cuit)', 'صحن كبير (360 غ)'),
    description: lt(
      'Steamed couscous served in spiced tomato-paprika red broth with lamb, carrots, turnips, potatoes, chickpeas, and optional grilled merguez.',
      'Couscous vapeur en sauce rouge tomate-paprika avec agneau, carottes, navets, pommes de terre, pois chiches et merguez.',
      'كسكس مفوّر يُقدّم بمرق أحمر متبل بالطماطم والفلفل الأحمر مع اللحم والخضار والحمص والمرقاز اختيارياً.'
    ),
    keyIngredients: lt('Steamed semolina, lamb, spiced merguez sausage, tomato paste, chickpeas, carrot, turnip, potato, paprika, caraway', 'Semoule vapeur, agneau, merguez, concentré de tomate, pois chiches, légumes, paprika', 'سميد مفوّر، لحم، مرقاز، طماطم مصبرة، حمص، جزر، لفت، بطاطا، فلفل عكري'),
    cookingMethod: lt('Steamed semolina over red spiced meat-vegetable stew', 'Vapeur sur ragoût rouge épicé', 'تفوير السميد فوق مرق أحمر متبل'),
    per100g: {
      energyKcal: 168,
      proteinG: 7.9,
      carbsG: 18.8,
      fiberG: 2.2,
      sugarG: 1.9,
      totalFatG: 6.7,
      saturatedFatG: 2.5,
      sodiumMg: 340,
      potassiumMg: 235,
      phosphorusMg: 92,
      calciumMg: 23,
      ironMg: 1.3,
      vitaminCMg: 4.5,
    },
    glycemicContext: lt(
      'Higher fat and protein from red meat/merguez slightly blunts glucose peak, though semolina + potato raises total carbohydrate.',
      'Les lipides de la viande ralentissent le pic glycémique mais semoule + pomme de terre augmentent la charge totale.',
      'وجود اللحم والدهون يبطئ امتصاص السكر قليلاً، لكن الجمع بين السميد والبطاطا يرفع مجمل الكربوهيدرات.'
    ),
    conditionNotes: standardSavoryNotes(
      '~68 g carbs per 360 g serving; skip potato or swap for extra zucchini to lower glycemic load.',
      'Merguez + tomato paste elevate sodium significantly (~340 mg/100 g, >1200 mg per serving).',
      'Higher saturated fat (~2.5 g/100 g) when merguez and fatty lamb are included; prefer lean cuts.',
      '~605 kcal per 360 g serving; removing merguez substantially lowers calories and saturated fat.',
      'High potassium (~235 mg/100 g) and higher sodium from sausage; caution in CKD & hypertension.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, lamb, sausage, vegetables)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'couscous-poisson',
    name: lt('Coastal Fish Couscous (Sekssou bel Hout)', 'Couscous au Poisson (Côtier)', 'كسكس بالسمك (الساحل الجزائري)'),
    alternativeNames: ['Couscous bel hout', 'Sekssou bel hout', 'Couscous poisson Annaba/Oran/Jijel', 'كسكس بالحوت', 'كسكس بالسمك'],
    region: lt('Coastal cities (Annaba, Jijel, Algiers, Oran)', 'Villes côtières (Annaba, Jijel, Alger, Oran)', 'المدن الساحلية (عنابة، جيجل، الجزائر، وهران)'),
    category: 'couscous',
    servingSizeG: 350,
    servingLabel: lt('1 plate (350 g cooked)', '1 assiette (350 g cuit)', 'صحن متوسط (350 غ)'),
    description: lt(
      'Steamed couscous served in aromatic cumin-garlic-tomato fish broth with white sea fish (dorade, merlan, or red mullet), pumpkin, and chickpeas.',
      'Couscous vapeur accompagné d’un bouillon tomaté au cumin et ail avec poisson blanc de mer, potiron et pois chiches.',
      'كسكس مفوّر مع مرق سمك البحر الأبيض (دوراد أو مرلان) بالطماطم والكمون والثوم والقرع والحمص.'
    ),
    keyIngredients: lt('Steamed durum semolina, sea bream/whiting, tomato, garlic, cumin, caraway, olive oil, pumpkin, chickpeas', 'Semoule vapeur, poisson marin, tomate, ail, cumin, carvi, huile d’olive, potiron, pois chiches', 'سميد مفوّر، سمك بحري، طماطم، ثوم، كمون، كروية، زيت زيتون، قرع، حمص'),
    cookingMethod: lt('Steamed semolina over rapid-simmered fish court-bouillon', 'Semoule vapeur sur bouillon court de poisson', 'تفوير السميد فوق مرق السمك القصير'),
    per100g: {
      energyKcal: 132,
      proteinG: 8.9,
      carbsG: 17.5,
      fiberG: 2.0,
      sugarG: 1.7,
      totalFatG: 2.8,
      saturatedFatG: 0.5,
      sodiumMg: 210,
      potassiumMg: 242,
      phosphorusMg: 112,
      calciumMg: 26,
      ironMg: 1.0,
      vitaminCMg: 4.1,
    },
    glycemicContext: lt(
      'Favorable cardiometabolic balance: lean marine protein, olive oil, and steamed durum semolina.',
      'Profil métabolique favorable associant protéines marines maigres, huile d’olive et fibres.',
      'توازن غذائي جيد يجمع بين بروتين السمك قليل الدسم وزيت الزيتون والكسكس.'
    ),
    conditionNotes: standardSavoryNotes(
      '~61 g carbs per 350 g serving; emphasize pumpkin/courgette over extra semolina.',
      'Moderate sodium (~210 mg/100 g) if salted lightly; aromatics (garlic/cumin) carry the flavor.',
      'Very low saturated fat (0.5 g/100 g) and beneficial marine omega-3 profile.',
      'Moderate calories (~462 kcal per 350 g plate) with strong protein satiety.',
      'Marine fish contributes phosphorus (~112 mg/100 g) and potassium (~242 mg/100 g); align portion with renal targets.'
    ),
    dataSource: 'Ingredient-calculated (USDA/CIQUAL sea fish, couscous, vegetables)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'dolma-batata-artichaut',
    name: lt('Dolma Batata & Qarnoun (Stuffed Potato & Artichoke)', 'Dolma Pomme de Terre & Artichaut', 'دولمة بطاطا وقرنون'),
    alternativeNames: ['Dolma batata', 'Dolma qarnoun', 'Dolma algéroise', 'دولمة بطاطا', 'دولمة قرنون'],
    region: lt('Algiers & Northern Urban Cuisine', 'Alger & Cuisine Citadine du Nord', 'الجزائر العاصمة والمدن الشمالية'),
    category: 'tajine_stew',
    servingSizeG: 280,
    servingLabel: lt('1 plate (280 g cooked)', '1 assiette (280 g)', 'صحن متوسط (280 غ)'),
    description: lt(
      'Hollowed potatoes and artichoke bottoms stuffed with spiced minced beef/lamb and rice, simmered in lemon-parsley chickpea sauce.',
      'Pommes de terre et fonds d’artichauts farcis de viande hachée et riz, mijotés en sauce blanche citron-persil et pois chiches.',
      'حبات بطاطا وقرنون محشوة باللحم المفروم والأرز، مطهوة في مرق أبيض بالليمون والمعدنوس والحمص.'
    ),
    keyIngredients: lt('Potato, artichoke hearts, minced beef, rice, parsley, lemon juice, chickpeas, cinnamon, black pepper', 'Pomme de terre, artichaut, viande hachée, riz, persil, citron, pois chiches, épices', 'بطاطا، قرنون، لحم مفروم، أرز، معدنوس، ليمون، حمص، قرفة'),
    cookingMethod: lt('Gentle simmering in white lemon-herb sauce', 'Mijotage doux en sauce blanche citronnée', 'طهي هادئ في مرق أبيض بالليمون'),
    per100g: {
      energyKcal: 124,
      proteinG: 7.2,
      carbsG: 12.1,
      fiberG: 2.6,
      sugarG: 1.0,
      totalFatG: 5.1,
      saturatedFatG: 1.8,
      sodiumMg: 215,
      potassiumMg: 288,
      phosphorusMg: 88,
      calciumMg: 24,
      ironMg: 1.1,
      vitaminCMg: 7.4,
    },
    glycemicContext: lt(
      'Artichoke inulin and chickpea fiber buffer potato starch; lower carbohydrate per 100 g than grain platters.',
      'Les fibres de l’artichaut et des pois chiches atténuent la charge glycémique de la pomme de terre.',
      'ألياف القرنون والحمص تخفف من سرعة امتصاص نشا البطاطا.'
    ),
    conditionNotes: standardSavoryNotes(
      'Moderate carbs (~34 g per 280 g serving); prioritize artichoke pieces over extra potato.',
      'Moderate sodium (~215 mg/100 g); lemon-parsley liaison adds brightness without excess salt.',
      'Use lean ground beef (<10% fat) to lower saturated fat.',
      'Moderate energy (~347 kcal per 280 g serving) and high satiety.',
      'Potato + artichoke elevate potassium (~288 mg/100 g); parboil potato halves before stuffing if low-K diet is needed.'
    ),
    dataSource: 'Ingredient-calculated (USDA boiled potato, artichoke, lean beef, chickpeas)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'mtewem-rouge',
    name: lt('Mtewem Rouge (Red Garlic-Cumin Meatballs)', 'Mtewem Sauce Rouge', 'مثوم بالمرق الأحمر'),
    alternativeNames: ['Mtewem ahmar', 'Mtewem rouge', 'M’tewem rouge', 'مثوم أحمر'],
    region: lt('Central & Western Variants', 'Variantes Centre & Ouest', 'وسط وغرب الجزائر'),
    category: 'tajine_stew',
    servingSizeG: 260,
    servingLabel: lt('1 bowl (260 g cooked)', '1 assiette (260 g)', 'صحن (260 غ)'),
    description: lt(
      'Rich garlic- and cumin-seasoned meatballs simmered with chickpeas in a paprika-tomato sauce.',
      'Boulettes de viande à l’ail et cumin mijotées avec pois chiches dans une sauce tomate au paprika.',
      'كرات اللحم بالثوم والكمون مطهوة مع الحمص في مرق الطماطم والفلفل الأحمر.'
    ),
    keyIngredients: lt('Minced lamb/beef, garlic, cumin, paprika, tomato paste, chickpeas, olive oil/smen', 'Viande hachée, ail, cumin, paprika, tomate, pois chiches, huile d’olive', 'لحم مفروم، ثوم، كمون، فلفل أحمر، طماطم مصبرة، حمص، زيت زيتون'),
    cookingMethod: lt('Simmering in reduced spiced tomato sauce', 'Mijotage en sauce tomate épicée réduite', 'طهي هادئ في مرق أحمر عاقد'),
    per100g: {
      energyKcal: 172,
      proteinG: 11.4,
      carbsG: 5.8,
      fiberG: 1.5,
      sugarG: 1.4,
      totalFatG: 11.5,
      saturatedFatG: 4.3,
      sodiumMg: 270,
      potassiumMg: 245,
      phosphorusMg: 124,
      calciumMg: 26,
      ironMg: 1.7,
      vitaminCMg: 3.4,
    },
    glycemicContext: lt(
      'Very low inherent carbohydrate (5.8 g/100 g); overall glycemic load depends entirely on accompanying bread.',
      'Très pauvre en glucides ; la réponse glycémique dépend surtout du pain d’accompagnement.',
      'قليل الكربوهيدرات بذاته؛ يعتمد الأثر السكري أساساً على كمية الخبز المرافق.'
    ),
    conditionNotes: standardSavoryNotes(
      'Low carb (~15 g per 260 g dish); watch accompanying baguette or kesra portion.',
      'Tomato paste and spiced sauce reach ~270 mg Na/100 g; skip extra salt when cumin/garlic are abundant.',
      'Higher saturated fat (4.3 g/100 g) from lamb/beef meatballs; use lean beef and olive oil.',
      'Calorically dense (~447 kcal before bread) due to meat lipids.',
      'High protein and phosphorus (~124 mg/100 g) + tomato potassium; moderate portion size in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA lean beef/lamb, chickpeas, tomato paste)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'chtitha-djedj',
    name: lt('Chtitha Djedj (Garlic-Paprika Chicken Stew)', 'Chtitha Djedj (Poulet à la Dersa)', 'شطيطحة دجاج'),
    alternativeNames: ['Chtitha djedj', 'Ch’titha djadj', 'شطيطحة جاج', 'شطيطحة دجاج'],
    region: lt('Algiers & Northern Regions', 'Alger & Nord', 'الجزائر العاصمة والشمال'),
    category: 'tajine_stew',
    servingSizeG: 250,
    servingLabel: lt('1 portion (250 g cooked)', '1 portion (250 g)', 'حصة (250 غ)'),
    description: lt(
      'Chicken pieces simmered with chickpeas in an aromatic garlic, caraway, paprika, and chili paste (dersa) sauce.',
      'Morceaux de poulet mijotés avec pois chiches dans une sauce relevée à la dersa (ail, carvi, paprika).',
      'قطع دجاج مطهوة مع الحمص في صلصة الدرسة بالثوم والكروية والفلفل الأحمر.'
    ),
    keyIngredients: lt('Chicken pieces, chickpeas, garlic, caraway, paprika, olive oil, tomato paste', 'Poulet, pois chiches, ail, carvi, paprika, huile d’olive, concentré de tomate', 'دجاج، حمص، ثوم، كروية، فلفل أحمر، زيت زيتون، طماطم مصبرة'),
    cookingMethod: lt('Slow simmering in thick garlic-spice sauce', 'Mijotage en sauce épaisse à l’ail', 'طهي هادئ في صلصة درسة عاقدة'),
    per100g: {
      energyKcal: 152,
      proteinG: 14.8,
      carbsG: 5.2,
      fiberG: 1.4,
      sugarG: 0.9,
      totalFatG: 7.9,
      saturatedFatG: 1.8,
      sodiumMg: 245,
      potassiumMg: 238,
      phosphorusMg: 138,
      calciumMg: 20,
      ironMg: 1.1,
      vitaminCMg: 2.1,
    },
    glycemicContext: lt(
      'High-protein, low-carbohydrate stew; glycemic impact is driven by the bread eaten alongside.',
      'Plat riche en protéines et pauvre en glucides ; l’index glycémique dépend du pain associé.',
      'طبق غني بالبروتين ومنخفض الكربوهيدرات؛ يحدد الخبز المرافق الاستجابة السكرية.'
    ),
    conditionNotes: standardSavoryNotes(
      'Only ~13 g carbs per 250 g portion; pair with a modest portion of whole barley bread.',
      'Dersa garlic/caraway allow minimal salt addition.',
      'Skinless chicken cooked in olive oil keeps saturated fat moderate (1.8 g/100 g).',
      'Satiating protein-rich main (~380 kcal per 250 g); keep bread modest.',
      'Higher phosphorus (138 mg/100 g) due to poultry + chickpeas; portion poultry in non-dialysis CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA chicken, chickpeas, olive oil)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'chtitha-batata',
    name: lt('Chtitha Batata (Simmered Garlic-Cumin Potatoes)', 'Chtitha Batata (Pommes de Terre à la Dersa)', 'شطيطحة بطاطا'),
    alternativeNames: ['Chtitha batata', 'Ch’titha batata', 'شطيطحة بطاطا'],
    region: lt('Algiers & Pan-Northern Home Cooking', 'Alger & Cuisine Familiale du Nord', 'الجزائر العاصمة والشمال'),
    category: 'tajine_stew',
    servingSizeG: 260,
    servingLabel: lt('1 bowl (260 g cooked)', '1 assiette (260 g)', 'صحن (260 غ)'),
    description: lt(
      'Thick potato rounds simmered gently in a red garlic, cumin, and caraway sauce until tender.',
      'Rondelles de pommes de terre mijotées en sauce rouge à l’ail, cumin et carvi.',
      'شرائح البطاطا المطهوة في صلصة الدرسة الحمراء بالثوم والكمون والكروية.'
    ),
    keyIngredients: lt('Potatoes, garlic, cumin, caraway, paprika, tomato paste, olive oil, optional chickpeas', 'Pommes de terre, ail, cumin, carvi, paprika, tomate, huile d’olive', 'بطاطا، ثوم، كمون، كروية، فلفل أحمر، طماطم، زيت زيتون'),
    cookingMethod: lt('Pot simmering in emulsified potato-starch sauce', 'Mijotage doux jusqu’à liaison de la sauce', 'طهي هادئ حتى تتخثر الصلصة'),
    per100g: {
      energyKcal: 108,
      proteinG: 2.2,
      carbsG: 16.4,
      fiberG: 2.1,
      sugarG: 1.1,
      totalFatG: 3.7,
      saturatedFatG: 0.5,
      sodiumMg: 220,
      potassiumMg: 365,
      phosphorusMg: 48,
      calciumMg: 16,
      ironMg: 0.7,
      vitaminCMg: 10.2,
    },
    glycemicContext: lt(
      'Simmered white potatoes have a higher glycemic index; pairing with salad, eggs, or fish helps blunt glucose spikes.',
      'Pommes de terre mijotées à IG modéré-élevé ; à associer avec œufs, poisson ou salade.',
      'البطاطا المطهوة ذات مؤشر سكري متوسط إلى مرتفع؛ يفضل مرافقتها بالبروتين والسلطة.'
    ),
    conditionNotes: standardSavoryNotes(
      '~43 g carbs per 260 g serving; avoid doubling carbs with heavy white bread.',
      'Moderate sodium (~220 mg/100 g); garlic and cumin provide strong flavor with light salt.',
      'Very low saturated fat (0.5 g/100 g) when cooked exclusively with olive oil.',
      'Lighter caloric density (~281 kcal/260 g), though bread dipping adds calories rapidly.',
      'Rich in potassium (~365 mg/100 g = ~949 mg/serving) — double-boil/soak diced potatoes if potassium-restricted.'
    ),
    dataSource: 'Ingredient-calculated (USDA boiled potatoes, olive oil, tomato paste)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'kebda-mchermla',
    name: lt('Kebda Mchermla (Lamb Liver with Vinegar-Cumin Sauce)', 'Kebda Mchermla (Foie en Sauce Cumin-Vinaigre)', 'كبدة مشرملة'),
    alternativeNames: ['Kebda mchermla', 'Kebda mcharmla', 'كبدة مشرملة'],
    region: lt('Pan-Algerian traditional preparation', 'Tradition culinaire algérienne étendue', 'طبق منتشر في عموم الجزائر'),
    category: 'tajine_stew',
    servingSizeG: 180,
    servingLabel: lt('1 portion (180 g cooked)', '1 portion (180 g)', 'حصة (180 غ)'),
    description: lt(
      'Sautéed lamb liver simmered briefly in crushed garlic, cumin, caraway, paprika, and a splash of white vinegar.',
      'Foie d’agneau saisi puis nappé d’une sauce parfumée à l’ail, cumin, carvi, paprika et vinaigre.',
      'كبدة غنم مقلية ومطهوة في درسة الثوم والكمون والكروية والفلفل الأحمر والخل.'
    ),
    keyIngredients: lt('Lamb liver, garlic, cumin, caraway, paprika, olive oil, vinegar', 'Foie d’agneau, ail, cumin, carvi, paprika, huile d’olive, vinaigre', 'كبدة غنم، ثوم، كمون، كروية، فلفل أحمر، زيت زيتون، خل'),
    cookingMethod: lt('Quick sautéing and short sauce reduction', 'Saisie rapide et courte réduction', 'تقلية سريعة وتجمير قصير'),
    per100g: {
      energyKcal: 196,
      proteinG: 20.5,
      carbsG: 3.1,
      fiberG: 0.4,
      sugarG: 0.4,
      totalFatG: 11.2,
      saturatedFatG: 2.8,
      sodiumMg: 260,
      potassiumMg: 295,
      phosphorusMg: 342,
      calciumMg: 14,
      ironMg: 7.8,
      vitaminCMg: 8.5,
    },
    glycemicContext: lt(
      'Negligible carbohydrates (3.1 g/100 g); exceptional heme-iron and vitamin A source.',
      'Quasi sans glucides ; source majeure de fer héminique et vitamine A.',
      'منخفض الكربوهيدرات جداً ومصدر غني بالحديد الهيمي وفيتامين أ.'
    ),
    conditionNotes: standardSavoryNotes(
      'Negligible carbs; blood glucose response comes solely from accompanying bread.',
      'Vinegar, cumin, and garlic reduce need for table salt.',
      'Organ meat is high in dietary cholesterol and purines; moderate frequency for dyslipidemia or gout.',
      'Nutrient-dense protein (~353 kcal/180 g) when cooked with measured olive oil.',
      'Very high phosphorus (~342 mg/100 g) and potassium (~295 mg/100 g) — requires strict portion control in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA cooked lamb liver, olive oil)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'sfiria-algeroise',
    name: lt('Sfiria (Bread-Cheese Croquettes in Chickpea Sauce)', 'Sfiria Algéroise', 'السفيرية العاصمية'),
    alternativeNames: ['Sfiria', 'Sfiriya', 'سفيرية'],
    region: lt('Algiers Urban Heritage', 'Patrimoine Culinaire Algérois', 'المطبخ العاصمي التقليدي'),
    category: 'tajine_stew',
    servingSizeG: 250,
    servingLabel: lt('1 plate (250 g)', '1 assiette (250 g)', 'صحن (250 غ)'),
    description: lt(
      'Pan-fried milk-soaked bread and cheese croquettes served in cinnamon-perfumed chicken and chickpea white sauce.',
      'Croquettes de pain trempé au lait et fromage, servies dans une sauce blanche à la cannelle, poulet et pois chiches.',
      'كويرات الخبز المنقوع بالحليب والجبن المقلية، تُقدّم في مرق أبيض بالقرفة والدجاج والحمص.'
    ),
    keyIngredients: lt('Dry bread, milk, egg, cheese, frying oil, chicken, chickpeas, cinnamon, parsley', 'Pain rassis, lait, œuf, fromage, huile de friture, poulet, pois chiches, cannelle', 'خبز يابس، حليب، بيض، جبن، زيت للقلي، دجاج، حمص، قرفة'),
    cookingMethod: lt('Shallow/deep frying croquettes + simmering white sauce', 'Friture des croquettes + sauce blanche mijotée', 'قلي الكويرات ثم التقديم في مرق أبيض مطهو'),
    per100g: {
      energyKcal: 188,
      proteinG: 8.1,
      carbsG: 15.6,
      fiberG: 1.4,
      sugarG: 1.3,
      totalFatG: 10.3,
      saturatedFatG: 3.1,
      sodiumMg: 345,
      potassiumMg: 148,
      phosphorusMg: 118,
      calciumMg: 76,
      ironMg: 0.9,
      vitaminCMg: 0.5,
    },
    glycemicContext: lt(
      'Refined bread croquettes carry moderate-to-high glycemic impact moderated somewhat by cheese fat and chicken protein.',
      'Les croquettes de pain raffiné apportent des glucides rapides modérés par les protéines et lipides.',
      'الخبز المكرر مع الجبن يعطي حملاً سكرياً متوسطاً ومحتوى دهنياً مرتفعاً.'
    ),
    conditionNotes: standardSavoryNotes(
      '~39 g carbs per 250 g serving; favor baking the bread croquettes instead of frying when possible.',
      'Bread + cheese + sauce average ~345 mg Na/100 g.',
      'Frying oil + cheese elevate total and saturated fat; oven-bake croquettes brushed with olive oil.',
      'High caloric density (~470 kcal/250 g) due to fried bread absorption.',
      'Cheese and poultry raise phosphorus (~118 mg/100 g); watch phosphate additives in processed cheese.'
    ),
    dataSource: 'Estimated from composite recipe weights',
    dataOrigin: 'estimated',
  }),

  makeDish({
    id: 'tajine-el-bey',
    name: lt('Tajine El Bey (Three-Layer Meat, Spinach & Cheese Terrine)', 'Tajine El Bey', 'طاجين الباي'),
    alternativeNames: ['Tajine El Bey', 'Tajine el-Bey', 'طاجين الباي'],
    region: lt('Constantine & Eastern Urban Tradition', 'Constantine & Tradition Citadine de l’Est', 'قسنطينة والشرق الجزائري'),
    category: 'tajine_stew',
    servingSizeG: 200,
    servingLabel: lt('1 square slice (200 g baked)', '1 part (200 g)', 'قطعة متوسطة (200 غ)'),
    description: lt(
      'Baked multi-layered savory terrine combining spiced minced beef, sautéed spinach bound with egg, and melted cheese crust.',
      'Terrine salée cuite au four superposant viande hachée épicée, épinards liés à l’œuf et couche de fromage gratiné.',
      'طبقات مخبوزة في الفرن من اللحم المفروم المتبل والسبانخ بالبيض وطبقة الجبن.'
    ),
    keyIngredients: lt('Minced beef, spinach, eggs, grated/cream cheese, onion, olive oil, nutmeg, black pepper', 'Viande hachée, épinards, œufs, fromage, oignon, huile d’olive, épices', 'لحم مفروم، سبانخ، بيض، جبن، بصل، زيت زيتون، توابل'),
    cookingMethod: lt('Layering and oven baking', 'Montage en couches et cuisson au four', 'ترتيب الطبقات والخبز في الفرن'),
    per100g: {
      energyKcal: 174,
      proteinG: 14.2,
      carbsG: 2.8,
      fiberG: 1.0,
      sugarG: 0.7,
      totalFatG: 11.9,
      saturatedFatG: 5.1,
      sodiumMg: 365,
      potassiumMg: 262,
      phosphorusMg: 168,
      calciumMg: 124,
      ironMg: 2.1,
      vitaminCMg: 4.5,
    },
    glycemicContext: lt(
      'Very low carbohydrate (2.8 g/100 g); minimal direct glucose rise when eaten with salad.',
      'Très faible en glucides (2,8 g/100 g) ; impact glycémique minime avec une salade.',
      'قليل جداً بالكربوهيدرات (2.8 غ/100 غ) مع أثر سكري ضئيل.'
    ),
    conditionNotes: standardSavoryNotes(
      'Very low carb (~5.6 g per 200 g slice); suitable alongside non-starchy salads.',
      'Cheese layer increases sodium (~365 mg/100 g); skip added salt in spinach and beef layers.',
      'Cheese + minced meat raise saturated fat (5.1 g/100 g); opt for extra-lean beef and reduced-fat natural cheese.',
      'Moderate-high calories (~348 kcal/200 g slice); cut modest squares.',
      'High phosphorus (~168 mg/100 g) and spinach potassium (~262 mg/100 g) — limit portion in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA beef, spinach, egg, cheese)',
    dataOrigin: 'ingredient_calculated',
  }),

  // ================= REGIONAL SPECIALTIES =================
  makeDish({
    id: 'dobara-biskria',
    name: lt('Dobara Biskria (Spiced Chickpea & Broad Bean Bowl)', 'Dobara Biskria (Pois Chiches & Fèves)', 'دوبارة بسكرية'),
    alternativeNames: ['Dobara', 'Doubara Biskria', 'Dobara fol & hommos', 'دوبارة بسكرية', 'دوبارة'],
    region: lt('Biskra & Ziban Oases', 'Biskra & Oasis des Ziban', 'بسكرة والزيبان'),
    category: 'legume_dish',
    servingSizeG: 300,
    servingLabel: lt('1 bowl (300 g cooked)', '1 bol (300 g)', 'صحن متوسط (300 غ)'),
    description: lt(
      'Warm Biskra staple combining tender simmered chickpeas and broad beans dressed with fresh tomato, crushed garlic, cumin, harissa, coriander, and olive oil.',
      'Spécialité de Biskra mêlant pois chiches et fèves mijotés, servis avec tomate fraîche, ail, cumin, harissa, coriandre et huile d’olive.',
      'طبق بسكري تقليدي يجمع الحمص والفول المسلوق مع صلصة الطماطم والثوم والكمون والهريسة والكسبر وزيت الزيتون.'
    ),
    keyIngredients: lt('Boiled chickpeas, boiled broad beans, tomato, garlic, cumin, coriander, harissa, extra virgin olive oil, lemon', 'Pois chiches cuits, fèves cuites, tomate, ail, cumin, coriandre, harissa, huile d’olive, citron', 'حمص مطبوخ، فول مطبوخ، طماطم، ثوم، كمون، كسبر، هريسة، زيت زيتون، ليمون'),
    cookingMethod: lt('Long legume simmering finished raw with cold-pressed olive oil and fresh aromatics', 'Mijotage des légumineuses et assaisonnement final à froid à l’huile d’olive', 'سلق البقوليات ثم تتبيلها بالصلصة الطازجة وزيت الزيتون'),
    per100g: {
      energyKcal: 134,
      proteinG: 6.4,
      carbsG: 15.8,
      fiberG: 5.1,
      sugarG: 1.7,
      totalFatG: 5.0,
      saturatedFatG: 0.7,
      sodiumMg: 210,
      potassiumMg: 265,
      phosphorusMg: 102,
      calciumMg: 34,
      ironMg: 1.9,
      vitaminCMg: 5.2,
    },
    glycemicContext: lt(
      'Rich in soluble/insoluble legume fiber (5.1 g/100 g) and olive oil, promoting gradual post-meal glycemic response.',
      'Riche en fibres de légumineuses (5,1 g/100 g) et huile d’olive, favorisant une glycémie progressive.',
      'غنية بألياف البقوليات (5.1 غ/100 غ) وزيت الزيتون، ما يعطي استجابة سكرية تدريجية.'
    ),
    conditionNotes: standardSavoryNotes(
      'Slow-release legume carbohydrates (~47 g carbs with 15 g fiber per 300 g bowl).',
      'Watch salted preserved olives or commercial harissa; fresh chili and cumin reduce sodium.',
      'Heart-healthy lipid profile rich in monounsaturated olive oil (only 0.7 g sat fat/100 g) and zero cholesterol.',
      'Strong satiety (~402 kcal per 300 g bowl) from fiber and plant protein; measure olive oil spoonfuls.',
      'Significant potassium (~265 mg/100 g) and phosphorus (~102 mg/100 g); soak legumes well and discard soaking water.'
    ),
    dataSource: 'Ingredient-calculated (USDA boiled chickpeas, broad beans, tomato, EVOO)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'zviti-bousaadi',
    name: lt('Zviti Bou-Saâdi (Mortar-Crushed Kesra & Peppers)', 'Zviti Bou-Saâdi (Pilonné au Mehraz)', 'زفيطي بوسعادي'),
    alternativeNames: ['Zviti', 'Zfiti', 'Zviti Bousaadi', 'زفيطي', 'الزفيطي البوسعادي'],
    region: lt('Bou Saâda & Hodna Steppe', 'Bou Saâda & Hodna', 'بوسعادة ومنطقة الحضنة'),
    originNote: lt('Traditional Hodna wooden mortar dish; exact micronutrient lab composition is not yet published in international food tables.', 'Spécialité traditionnelle pilonnée au mehraz ; analyse minérale de laboratoire non publiée à ce jour.', 'طبق تقليدي بالمهراس الخشبي؛ القيم الدقيقة لبعض المعادن غير منشورة مخبرياً بعد.'),
    category: 'regional_dish',
    servingSizeG: 260,
    servingLabel: lt('1 traditional mortar share (260 g)', '1 portion (260 g)', 'حصة تقليدية (260 غ)'),
    description: lt(
      'Unleavened semolina flatbread pounded in a wooden mortar (mehraz) with fire-roasted hot green peppers, tomatoes, garlic, coriander, and olive oil.',
      'Galette de semoule pilée dans un mortier en bois avec piments verts grillés, tomates, ail, coriandre et huile d’olive.',
      'كسرة سميد بدون خميرة تُدقّ في المهراس الخشبي مع الفلفل الحار المشوي والطماطم والثوم والكسبر وزيت الزيتون.'
    ),
    keyIngredients: lt('Unleavened kesra bread, roasted hot peppers, tomatoes, garlic, fresh coriander, olive oil, optional klila/gueddid', 'Kesra rakhsis, piments verts grillés, tomates, ail, coriandre, huile d’olive', 'كسرة رخصيس، فلفل حار مشوي، طماطم، ثوم، كسبر، زيت زيتون'),
    cookingMethod: lt('Griddle baking + wood-mortar pounding', 'Cuisson sur tajine + pilage au mortier en bois', 'خبز الكسرة على الطاجين ثم الدق في المهراس'),
    per100g: {
      energyKcal: 175,
      proteinG: 4.5,
      carbsG: 27.0,
      fiberG: 2.8,
      sugarG: 2.1,
      totalFatG: 5.4,
      saturatedFatG: 0.8,
      sodiumMg: 290,
      potassiumMg: null,
      phosphorusMg: null,
      calciumMg: null,
      ironMg: null,
      vitaminCMg: null,
    },
    glycemicContext: lt(
      'Unleavened semolina base provides compact carbohydrate (~70 g per 260 g serving); olive oil and peppers temper absorption slightly.',
      'Base de semoule dense en glucides (~70 g pour 260 g) ; piments et huile d’olive accompagnent l’ensemble.',
      'قاعدة الكسرة غنية بالكربوهيدرات (~70 غ في 260 غ)؛ الفلفل وزيت الزيتون يخففان السرعة نسبياً.'
    ),
    conditionNotes: standardSavoryNotes(
      'Estimated ~70 g carbs per 260 g portion; monitor portion carefully alongside tea or milk.',
      'Sodium rises sharply if salted dried cheese (klila) or gueddid is pounded inside.',
      'Naturally rich in olive oil monounsaturated fats when prepared without butter or gueddid fat.',
      'Compact energy (~455 kcal/260 g estimated); share portions intentionally.',
      'Potassium, phosphorus, calcium, and iron are marked Unavailable pending laboratory profiling; addition of klila increases P/Na.'
    ),
    dataSource: 'Estimated macronutrients; micronutrients marked Unavailable (Research Needed)',
    dataOrigin: 'research_needed',
    requiresResearch: true,
  }),

  makeDish({
    id: 'tikourbabine-kabyle',
    name: lt('Tikourbabine / Asban (Kabyle Herb Semolina Dumplings)', 'Tikourbabine (Boulettes de Semoule Kabyles)', 'تيكربابين / العصبان القبائلي'),
    alternativeNames: ['Tikourbabine', 'Tikerbabine', 'Asban Kabyle', 'تيكربابين', 'عصبان قبائلي'],
    region: lt('Kabylia (Tizi Ouzou, Béjaïa, Bouira)', 'Kabylie', 'منطقة القبائل'),
    category: 'regional_dish',
    servingSizeG: 320,
    servingLabel: lt('1 bowl (320 g cooked dumplings & broth)', '1 bol (320 g)', 'صحن (320 غ)'),
    description: lt(
      'Coarse durum semolina dumplings mixed with fresh mint, coriander, onion, and olive oil, poached directly in a vegetable and chickpea tomato broth.',
      'Boulettes de grosse semoule aux herbes fraîches (menthe, coriandre), oignon et huile d’olive, pochées dans un bouillon tomate-légumes-pois chiches.',
      'كرات السميد الخشن الممزوجة بالنعناع والكسبر والبصل وزيت الزيتون، مطهوة في مرق الطماطم والخضار والحمص.'
    ),
    keyIngredients: lt('Coarse durum semolina, olive oil, fresh mint, coriander, parsley, tomato, zucchini, chickpeas, onion', 'Grosse semoule, huile d’olive, menthe, coriandre, tomate, courgette, pois chiches', 'سميد خشن، زيت زيتون، نعناع، كسبر، طماطم، كوسة، حمص، بصل'),
    cookingMethod: lt('Gentle poaching in spiced tomato-vegetable broth', 'Pochage doux dans le bouillon de légumes', 'طهي هادئ لكرات السميد داخل المرق'),
    per100g: {
      energyKcal: 138,
      proteinG: 4.1,
      carbsG: 20.8,
      fiberG: 2.5,
      sugarG: 1.9,
      totalFatG: 4.1,
      saturatedFatG: 0.6,
      sodiumMg: 215,
      potassiumMg: 212,
      phosphorusMg: 74,
      calciumMg: 25,
      ironMg: 1.0,
      vitaminCMg: 4.8,
    },
    glycemicContext: lt(
      'Coarse semolina with abundant aromatic greens, olive oil, and chickpeas gives a moderate glycemic load.',
      'La grosse semoule associée aux herbes, pois chiches et huile d’olive offre une charge glycémique modérée.',
      'السميد الخشن مع الأعشاب والحمص وزيت الزيتون يعطي عبئاً سكرياً معتدلاً.'
    ),
    conditionNotes: standardSavoryNotes(
      '~66 g carbs per 320 g bowl; add extra zucchini/turnips in the broth and pair with protein if needed.',
      'Moderate sodium (~215 mg/100 g); herbs and mint naturally enhance palatability with low salt.',
      'Heart-favorable olive oil base (0.6 g saturated fat/100 g) and plant-forward composition.',
      'Moderate calories (~442 kcal/320 g); broth hydration increases stomach fullness.',
      'Moderate potassium (~212 mg/100 g) and low-moderate phosphorus; check broth portion in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA coarse semolina, olive oil, tomato, chickpeas)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'aich-el-har-aures',
    name: lt('Aïch El Har / Abazin (Aurès Spiced Grain Broth)', 'Aïch El Har / Abazin des Aurès', 'عيش حار / أبازين (الأوراس)'),
    alternativeNames: ['Aich El Har', 'Abazin', 'Berbouche Aures', 'عيش حار', 'أبازين الأوراس'],
    region: lt('Aurès Mountains (Batna, Khenchela, Biskra highlands)', 'Massif des Aurès', 'منطقة الأوراس'),
    originNote: lt('Traditional mountain winter dish often prepared with sun-dried meat (gueddid) and mountain herbs; lab composition pending.', 'Plat hivernal traditionnel des Aurès ; données nutritionnelles de laboratoire en attente de publication.', 'طبق أوراسي شتوي تقليدي؛ البيانات المخبرية غير متوفرة حالياً.'),
    category: 'regional_dish',
    servingSizeG: 340,
    servingLabel: lt('1 deep bowl (340 g)', '1 bol profond (340 g)', 'صحن عميق (340 غ)'),
    description: lt(
      'Warm spiced Aurès broth thickened with hand-rolled coarse wheat/barley grains, wild mountain herbs, chilies, chickpeas, and dried meat or fat.',
      'Soupe épaisse épicée des Aurès aux grains roulés de blé/orge, herbes de montagne, piments, pois chiches et viande séchée.',
      'مرق أوراسي حار ومتبل بحبيبات القمح أو الشعير المفتولة والأعشاب الجبلية والفلفل الحار والحمص.'
    ),
    keyIngredients: lt('Hand-rolled coarse wheat/barley, chickpeas, fava beans, tomato, hot chili, mountain thyme/pennyroyal, gueddid (optional)', 'Grains roulés blé/orge, pois chiches, fèves, piment, herbes de montagne, gueddid', 'حبوب قمح أو شعير مفتولة، حمص، فول، فلفل حار، أعشاب جبلية، قديد اختياري'),
    cookingMethod: lt('Long slow simmering in clay or heavy pot', 'Mijotage prolongé en marmite', 'طهي طويل هادئ في القدر'),
    per100g: {
      energyKcal: 128,
      proteinG: 5.5,
      carbsG: 18.2,
      fiberG: 3.1,
      sugarG: 1.5,
      totalFatG: 3.4,
      saturatedFatG: null,
      sodiumMg: null,
      potassiumMg: null,
      phosphorusMg: null,
      calciumMg: null,
      ironMg: null,
      vitaminCMg: null,
    },
    glycemicContext: lt(
      'Coarse whole/semi-whole grains plus chickpeas and broad beans yield a slow-release glycemic pattern.',
      'Grains entiers/semi-complets et légumineuses offrant une diffusion glycémique progressive.',
      'الحبوب الخشنة مع الحمص والفول تعطي امتصاصاً سكرياً أبطأ.'
    ),
    conditionNotes: standardSavoryNotes(
      'Estimated ~62 g carbs per 340 g bowl with ~10 g dietary fiber.',
      'Sodium depends heavily on whether salted sun-dried gueddid/khlii is included — Unavailable without lab assay.',
      'Saturated fat depends on meat fat/khlii vs olive oil preparation.',
      'Estimated ~435 kcal per 340 g hearty winter serving.',
      'Mineral values require laboratory validation; gueddid markedly raises sodium and phosphorus.'
    ),
    dataSource: 'Estimated macronutrients; mineral/fat profile marked Unavailable (Research Needed)',
    dataOrigin: 'research_needed',
    requiresResearch: true,
  }),

  makeDish({
    id: 'couscous-mzab',
    name: lt('M’zab Couscous with Barley & Dates Tradition', 'Couscous du M’zab (Orge & Dattes)', 'كسكس مزاب (بالشعير والتمر)'),
    alternativeNames: ['Couscous Mzab', 'Couscous Ghardaia', 'كسكس غرداية', 'كسكس وادي ميزاب'],
    region: lt("M'zab Valley (Ghardaïa)", "Vallée du M'zab (Ghardaïa)", 'وادي ميزاب (غرداية)'),
    category: 'couscous',
    servingSizeG: 340,
    servingLabel: lt('1 plate (340 g cooked)', '1 assiette (340 g)', 'صحن (340 غ)'),
    description: lt(
      'Oasis couscous often incorporating barley or wheat semolina paired with desert vegetables, chickpeas, and sweet-savory dates or camel/lamb broth.',
      'Couscous oasien à la semoule de blé ou d’orge avec légumes, pois chiches et dattes ou bouillon parfumé.',
      'كسكس واحات ميزاب بالقمح أو الشعير مع الخضار والحمص والتمر أو مرق اللحم.'
    ),
    keyIngredients: lt('Barley/durum semolina, carrots, pumpkin, chickpeas, dates (regional option), spices, olive oil', 'Semoule d’orge/blé, carottes, potiron, pois chiches, dattes, épices', 'سميد شعير أو قمح، جزر، قرع، حمص، تمر، توابل، زيت زيتون'),
    cookingMethod: lt('Traditional steam cooking in two stages', 'Double cuisson vapeur traditionnelle', 'تفوير تقليدي على مرحلتين'),
    per100g: {
      energyKcal: 136,
      proteinG: 4.9,
      carbsG: 23.4,
      fiberG: 3.4,
      sugarG: 3.9,
      totalFatG: 2.3,
      saturatedFatG: 0.4,
      sodiumMg: 165,
      potassiumMg: 218,
      phosphorusMg: 78,
      calciumMg: 26,
      ironMg: 1.1,
      vitaminCMg: 2.8,
    },
    glycemicContext: lt(
      'Barley beta-glucan fiber supports steadier glycemia unless high quantities of dates are mixed in.',
      'Les fibres d’orge modèrent l’index glycémique sauf ajout important de dattes.',
      'ألياف الشعير تساعد على استقرار السكر إذا لم تُكثر كمية التمر المضافة.'
    ),
    conditionNotes: standardSavoryNotes(
      '~79 g carbs per 340 g plate when dates are present; keep added dates modest for diabetes targets.',
      'Naturally lower sodium (~165 mg/100 g) in lightly salted vegetable/oasis versions.',
      'Low saturated fat (0.4 g/100 g) when prepared with olive oil and vegetables.',
      '~462 kcal per 340 g plate; mindful portioning recommended.',
      'Dates and vegetables contribute potassium (~218 mg/100 g); adjust date quantity in CKD.'
    ),
    dataSource: 'Estimated composite from USDA barley, couscous, vegetables, dates',
    dataOrigin: 'estimated',
  }),

  makeDish({
    id: 'taguella-hoggar',
    name: lt('Taguella (Tuareg Ash-Baked Bread & Sauce)', 'Taguella du Hoggar (Pain Cuit sous la Cendre)', 'تاڨلة (خبز الرمل والرماد بالصلصة)'),
    alternativeNames: ['Taguella', 'Taghella', 'Taggella', 'تاڨلة', 'تاقلة التارقية'],
    region: lt('Hoggar & Tassili N’Ajjer (Tamanrasset, Djanet)', 'Hoggar & Tassili (Tamanrasset, Djanet)', 'الهقار والطاسيلي (تمنراست، جانت)'),
    originNote: lt('Traditional Saharan bread baked beneath sand and embers; precise lab mineral figures are not yet available.', 'Pain traditionnel touareg cuit sous le sable et les braises ; valeurs minérales détaillées non publiées.', 'خبز صحراوي تقليدي يُخبز تحت الرمل والجمر؛ البيانات المخبرية الكاملة غير منشورة بعد.'),
    category: 'regional_dish',
    servingSizeG: 280,
    servingLabel: lt('1 shared bowl portion (280 g)', '1 portion (280 g)', 'حصة (280 غ)'),
    description: lt(
      'Thick unleavened wheat disc baked in clean hot desert sand and embers, crumbled and drenched in spiced tomato-onion-meat or wild-herb sauce.',
      'Disque épais de pâte de blé cuit sous les braises et le sable chaud, émietté et nappé d’une sauce tomate-oignon-viande.',
      'قرص سميك من دقيق القمح يُخبز تحت الرمل الحار والجمر، ثم يُفتّت ويُسقى بصلصة الطماطم والبصل والتوابل أو اللحم.'
    ),
    keyIngredients: lt('Wheat flour, water, salt, tomato, onion, spices, mutton/camel meat or wild desert herbs', 'Farine de blé, eau, sel, tomate, oignon, viande ou herbes désertiques', 'دقيق قمح، ماء، ملح، طماطم، بصل، لحم أو أعشاب صحراوية'),
    cookingMethod: lt('Baked under hot sand & embers + crumbled into simmered sauce', 'Cuisson sous braises/sable + sauce mijotée', 'خبز تحت الرمل والجمر مع مرق مطهو'),
    per100g: {
      energyKcal: 178,
      proteinG: 5.8,
      carbsG: 30.2,
      fiberG: 2.2,
      sugarG: 1.6,
      totalFatG: 3.6,
      saturatedFatG: null,
      sodiumMg: null,
      potassiumMg: null,
      phosphorusMg: null,
      calciumMg: null,
      ironMg: null,
      vitaminCMg: null,
    },
    glycemicContext: lt(
      'Compact wheat bread base supplies substantial carbohydrate (~85 g per 280 g portion).',
      'Base de pain compact riche en glucides (~85 g pour 280 g).',
      'قاعدة الخبز الكثيفة توفر نسبة عالية من الكربوهيدرات (~85 غ في 280 غ).'
    ),
    conditionNotes: standardSavoryNotes(
      'High carbohydrate density (~30.2 g/100 g); limit portion and increase accompanying sauce vegetables.',
      'Sodium varies by dough salting and meat sauce; marked Unavailable pending lab data.',
      'Lean if cooked with little added fat, higher if mutton fat is added.',
      'Substantial energy (~498 kcal estimated per 280 g serving).',
      'Minerals are marked Unavailable until laboratory profiling of desert grain and sauce preparations exists.'
    ),
    dataSource: 'Estimated macronutrients; micronutrients Unavailable (Research Needed)',
    dataOrigin: 'research_needed',
    requiresResearch: true,
  }),

  makeDish({
    id: 'mardoud-saharien',
    name: lt('Mardoud Saharien (Oasis Rolled Grain Stew)', 'Mardoud Saharien', 'المردود الصحراوي'),
    alternativeNames: ['Mardoud', 'Merdoud', 'مردود صحراوي', 'مردود'],
    region: lt('Southern Oases (Adrar, Béchar, Timimoun, Ouargla)', 'Oasis du Sud (Adrar, Béchar, Ouargla)', 'واحات الجنوب (أدرار، بشار، ورقلة)'),
    originNote: lt('Household oasis formulations use sun-dried spices, vegetables, and homemade rolled grains; exact micronutrient testing needed.', 'Recettes oasiennes variées à base de grains roulés maison et légumes séchés ; analyses en laboratoire requises.', 'وصفات واحات الجنوب المتنوعة؛ تتطلب تحاليل مخبرية دقيقة للمعادن.'),
    category: 'regional_dish',
    servingSizeG: 320,
    servingLabel: lt('1 bowl (320 g cooked)', '1 bol (320 g)', 'صحن (320 غ)'),
    description: lt(
      'Coarse hand-rolled wheat pasta simmered slowly in fragrant oasis broth with fava beans, chickpeas, squash, dried tomatoes, and desert spice blends.',
      'Gros grains de blé roulés mijotés dans un bouillon oasien aux fèves, pois chiches, courge et épices du Sud.',
      'حبوب قمح مفتولة خشنة مطهوة في مرق الواحات مع الفول والحمص والقرع والطماطم المجففة والتوابل.'
    ),
    keyIngredients: lt('Hand-rolled wheat grains, fava beans, chickpeas, pumpkin, dried tomato, garlic, desert spices, optional meat', 'Grains roulés, fèves, pois chiches, courge, tomate séchée, épices oasiennes', 'مردود القمح، فول، حمص، قرع، طماطم مجففة، ثوم، توابل صحراوية'),
    cookingMethod: lt('Simmering rolled grains directly in vegetable-legume broth', 'Mijotage direct des grains dans le bouillon', 'طهي المردود مباشرة في مرق الخضار والبقوليات'),
    per100g: {
      energyKcal: 124,
      proteinG: 5.1,
      carbsG: 19.6,
      fiberG: 2.9,
      sugarG: 1.8,
      totalFatG: 2.5,
      saturatedFatG: null,
      sodiumMg: null,
      potassiumMg: null,
      phosphorusMg: null,
      calciumMg: null,
      ironMg: null,
      vitaminCMg: null,
    },
    glycemicContext: lt(
      'Legumes and coarse wheat slow digestion compared to refined pasta.',
      'Légumineuses et grains roulés favorisent une absorption plus lente.',
      'البقوليات والقمح الخشن تبطئ الامتصاص مقارنة بالعجائن المكررة.'
    ),
    conditionNotes: standardSavoryNotes(
      '~63 g carbs per 320 g bowl; keep bean and vegetable ratio high.',
      'Exact sodium depends on sun-dried condiments or gueddid; Unavailable without assay.',
      'Generally low fat unless enriched with animal fat.',
      'Moderate energy density (~397 kcal estimated per 320 g bowl).',
      'Micronutrients require regional laboratory composition analysis (Unavailable).'
    ),
    dataSource: 'Estimated macronutrients; micronutrients Unavailable (Research Needed)',
    dataOrigin: 'research_needed',
    requiresResearch: true,
  }),

  makeDish({
    id: 'mesfouf-petits-pois',
    name: lt('Mesfouf (Steamed Couscous with Peas & Broad Beans)', 'Mesfouf aux Petits Pois et Fèves', 'مسفوف بالجلبانة والفول'),
    alternativeNames: ['Mesfouf', 'Mesfouf jelbana', 'Mesfouf raisins', 'مسفوف', 'مسفوف بالجلبانة'],
    region: lt('Pan-Algerian spring & Ramadan favorite', 'Plat printanier pan-algérien', 'طبق ربيعي ورمضاني منتشر عبر الجزائر'),
    regionalVariations: [
      {
        region: lt('Savory Spring Version', 'Version salée printanière', 'النسخة المالحة'),
        variationName: lt('Mesfouf Jelbana & Foul', 'Mesfouf Petits Pois & Fèves', 'مسفوف بالجلبانة والفول'),
        differences: lt('Steamed fine couscous tossed with olive oil, green peas, and broad beans, served with lben.', 'Couscous fin vapeur à l’huile d’olive, petits pois et fèves, servi avec lben.', 'كسكس رقيق بزيت الزيتون مع الجلبانة والفول واللبن.'),
      },
      {
        region: lt('Sweet Suhoor Version', 'Version sucrée (Sahour)', 'النسخة الحلوة'),
        variationName: lt('Mesfouf aux Raisins Secs', 'Mesfouf Raisins Secs & Sucre', 'مسفوف بالزبيب'),
        differences: lt('Tossed with steamed raisins, butter, cinnamon, and sugar.', 'Préparé avec raisins secs, beurre, cannelle et sucre.', 'كسكس بالزبيب والزبدة والقرفة والسكر.'),
      },
    ],
    category: 'couscous',
    servingSizeG: 240,
    servingLabel: lt('1 bowl (240 g cooked)', '1 bol (240 g)', 'صحن (240 غ)'),
    description: lt(
      'Light fine couscous steamed without broth, tossed with extra virgin olive oil, tender green peas, and broad beans — traditionally paired with fermented milk (lben).',
      'Couscous fin cuit à la vapeur sans bouillon, huilé à l’huile d’olive avec petits pois et fèves tendres, servi avec du lben.',
      'كسكس رقيق مفوّر بدون مرق، يُدهن بزيت الزيتون ويُخلط بالجلبانة والفول الطري ويُقدّم مع اللبن.'
    ),
    keyIngredients: lt('Fine durum couscous, green peas, broad beans, extra virgin olive oil, pinch of salt', 'Couscous fin, petits pois, fèves, huile d’olive vierge, sel', 'كسكس رقيق، جلبانة، فول أخضر، زيت زيتون بكر، رشة ملح'),
    cookingMethod: lt('Steaming couscous, peas, and beans together', 'Cuisson vapeur conjointe semoule et légumes', 'تفوير الكسكس مع الجلبانة والفول معاً'),
    per100g: {
      energyKcal: 146,
      proteinG: 4.8,
      carbsG: 23.6,
      fiberG: 3.1,
      sugarG: 1.8,
      totalFatG: 3.4,
      saturatedFatG: 0.5,
      sodiumMg: 125,
      potassiumMg: 148,
      phosphorusMg: 62,
      calciumMg: 19,
      ironMg: 1.0,
      vitaminCMg: 6.2,
    },
    glycemicContext: lt(
      'Peas and broad beans double the fiber compared to plain couscous; pairing with lben further moderates glycemic excursion.',
      'Petits pois et fèves doublent l’apport en fibres ; l’association au lben modère la réponse glycémique.',
      'تضاعف الجلبانة والفول الألياف مقارنة بالكسكس السادة، ومرافقة اللبن تخفف ارتفاع السكر.'
    ),
    conditionNotes: standardSavoryNotes(
      '~57 g carbs per 240 g savory bowl (sweet raisin versions are higher in sugar). Choose the savory legume version for glycemic stability.',
      'Low sodium (~125 mg/100 g) because no salted broth is ladled over.',
      'Very low saturated fat (0.5 g/100 g) when finished exclusively with olive oil.',
      '~350 kcal per 240 g bowl; avoid excess butter/sugar in sweet variations.',
      'Moderate potassium (~148 mg/100 g) and low phosphorus (~62 mg/100 g) compared to meat dishes.'
    ),
    dataSource: 'Ingredient-calculated (USDA steamed couscous, green peas, fava beans, EVOO)',
    dataOrigin: 'ingredient_calculated',
  }),

  // ================= BREADS AND DOUGHS =================
  makeDish({
    id: 'kesra-rakhsis',
    name: lt('Kesra Rakhsis (Unleavened Semolina Flatbread)', 'Kesra Rakhsis (Galette de Semoule)', 'كسرة رخصيس (فطير السميد)'),
    alternativeNames: ['Kesra', 'Kesra rakhsis', 'Rakhsis', 'Aghroum aquran', 'كسرة رخصيس', 'فطير'],
    region: lt('Pan-Algerian (rural & urban)', 'Pan-Algérienne', 'منتشرة عبر كافة مناطق الجزائر'),
    category: 'bread_dough',
    servingSizeG: 90,
    servingLabel: lt('1 quarter-disc wedge (90 g)', '1 quart de galette (90 g)', 'ربع قرص (90 غ)'),
    description: lt(
      'Crisp unleavened griddle flatbread made from medium durum semolina, olive oil, water, and a pinch of salt, baked on a grooved clay or cast-iron tajine.',
      'Galette non levée croustillante de semoule moyenne, huile d’olive, eau et sel, cuite sur tajine en terre ou fonte.',
      'خبز تقليدي بدون خميرة من السميد المتوسط وزيت الزيتون والماء والملح يُطهى على الطاجين.'
    ),
    keyIngredients: lt('Medium durum semolina, olive oil (~8–10%), water, salt, optional nigella/sesame seeds', 'Semoule de blé dur, huile d’olive, eau, sel, graines de nigelle optionnelles', 'سميد قمح صلب، زيت زيتون، ماء، ملح، سانوج اختياري'),
    cookingMethod: lt('Dry griddle baking on grooved clay/iron tajine', 'Cuisson à sec sur tajine rainuré', 'طهي جاف على طاجين الفخار أو الحديد'),
    per100g: {
      energyKcal: 304,
      proteinG: 8.6,
      carbsG: 49.8,
      fiberG: 2.8,
      sugarG: 1.5,
      totalFatG: 7.6,
      saturatedFatG: 1.1,
      sodiumMg: 360,
      potassiumMg: 128,
      phosphorusMg: 94,
      calciumMg: 14,
      ironMg: 0.9,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Dense, low-moisture bread (~49.8 g carbs/100 g); olive oil modestly slows starch breakdown compared to fat-free baguette.',
      'Pain dense peu hydraté (49,8 g glucides/100 g) ; l’huile d’olive ralentit légèrement la digestion.',
      'خبز قليل الرطوبة وكثيف الكربوهيدرات (49.8 غ/100 غ)؛ زيت الزيتون يبطئ الهضم قليلاً.'
    ),
    conditionNotes: standardSavoryNotes(
      'One 90 g wedge provides ~45 g carbs — weigh or measure wedges carefully alongside stews.',
      'Household salt varies (~360 mg Na/100 g standard); halving dough salt cuts sodium substantially.',
      'Rich in monounsaturated olive oil when prepared authentically without hydrogenated margarine/shortening.',
      'Calorie-dense (~274 kcal per 90 g wedge); easy to overconsume when dipping sauces.',
      'Moderate phosphorus (94 mg/100 g) from durum semolina.'
    ),
    dataSource: 'Ingredient-calculated (USDA durum semolina + EVOO + water moisture yield)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'matlouh-pain-tajine',
    name: lt('Matlouh / Matlou3 (Leavened Pan-Griddled Bread)', 'Matlouh / Matlou3 (Pain au Tajine)', 'المطلوع (خبز الطاجين المخمر)'),
    alternativeNames: ['Matlouh', 'Matlou3', 'Matloua', 'Khobz tajine', 'مطلوع', 'خبز الطاجين'],
    region: lt('Pan-Algerian staple bread', 'Pain traditionnel pan-algérien', 'خبز يومي منتشر في كامل الجزائر'),
    category: 'bread_dough',
    servingSizeG: 100,
    servingLabel: lt('1 thick quarter-loaf (100 g)', '1 quart de pain (100 g)', 'ربع خبزة مطلوع (100 غ)'),
    description: lt(
      'Soft, spongy yeast-leavened semolina loaf cooked on both sides on a hot earthenware or cast-iron tajine.',
      'Pain moelleux levé à la semoule de blé dur, cuit des deux côtés sur tajine chaud.',
      'خبز سميد طري مخمر بالخميرة يُطهى على الوجهين فوق الطاجين.'
    ),
    keyIngredients: lt('Fine durum semolina, baker’s yeast, water, salt, optional nigella/fennel seeds', 'Semoule fine de blé dur, levure boulangère, eau, sel, graines de nigelle', 'سميد رقيق، خميرة الخبز، ماء، ملح، سانوج اختياري'),
    cookingMethod: lt('Yeast fermentation + dry griddle baking', 'Fermentation levure + cuisson sur tajine', 'تخمير وطهي جاف على الطاجين'),
    per100g: {
      energyKcal: 248,
      proteinG: 8.2,
      carbsG: 48.6,
      fiberG: 2.7,
      sugarG: 1.5,
      totalFatG: 1.4,
      saturatedFatG: 0.2,
      sodiumMg: 390,
      potassiumMg: 122,
      phosphorusMg: 92,
      calciumMg: 15,
      ironMg: 0.9,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Lighter crumb and ~49 g carbs per 100 g; minimal added fat means faster digestion unless eaten with olive oil/stew protein.',
      'Mie aérée pauvre en lipides (~49 g glucides/100 g) ; à associer avec fibres et protéines.',
      'لبّ إسفنجي قليل الدهون (~49 غ كربوهيدرات/100 غ)؛ يُفضّل تناوله مع الخضار والبروتين.'
    ),
    conditionNotes: standardSavoryNotes(
      '~49 g carbs per 100 g piece; blending 30–50% barley or whole wheat flour lowers glycemic load.',
      'Salt in bread dough averages ~390 mg Na/100 g; reduce salt slightly if eaten daily alongside stews.',
      'Naturally very low fat (1.4 g/100 g) and saturated fat (0.2 g/100 g).',
      'Lower calories per gram than kesra rakhsis (248 vs 304 kcal/100 g) due to higher water retention.',
      'Low potassium (~122 mg/100 g); watch total sodium across multiple daily bread servings.'
    ),
    dataSource: 'Ingredient-calculated (USDA durum semolina + hydration yield)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'khobz-eddar',
    name: lt('Khobz Eddar (Oven-Baked Spiced Semolina Loaf)', 'Khobz Eddar (Pain Maison au Four)', 'خبز الدار (خبز الكوشة بالسميد)'),
    alternativeNames: ['Khobz Eddar', 'Khobz el dar', 'Khobz koucha', 'خبز الدار', 'خبز الكوشة'],
    region: lt('Pan-Algerian Festive & Home Bread', 'Pain familial et festif pan-algérien', 'خبز منزلي تقليدي في كل الجزائر'),
    category: 'bread_dough',
    servingSizeG: 85,
    servingLabel: lt('1 slice/square (85 g)', '1 part carrée (85 g)', 'قطعة (85 غ)'),
    description: lt(
      'Enriched oven-baked semolina bread scented with orange blossom water, nigella seeds, sesame seeds, egg, and olive oil/butter.',
      'Pain de semoule cuit au four, enrichi à l’huile/beurre, œuf, eau de fleur d’oranger, graines de nigelle et sésame.',
      'خبز سميد مخبوز في الفرن غني بالزيت أو الزبدة والبيض وماء الزهر وحب السانوج والجلجلان.'
    ),
    keyIngredients: lt('Durum semolina, egg, olive oil/butter, milk/water, yeast, nigella & sesame seeds, salt', 'Semoule, œuf, huile/beurre, lait, levure, nigelle, sésame, sel', 'سميد، بيض، زيت أو زبدة، حليب، خميرة، سانوج، جلجلان، ملح'),
    cookingMethod: lt('Fermentation and oven baking', 'Pousse en moule et cuisson au four', 'تخمير وخبز في الفرن'),
    per100g: {
      energyKcal: 288,
      proteinG: 8.9,
      carbsG: 43.4,
      fiberG: 2.3,
      sugarG: 3.1,
      totalFatG: 8.4,
      saturatedFatG: 2.4,
      sodiumMg: 380,
      potassiumMg: 134,
      phosphorusMg: 108,
      calciumMg: 42,
      ironMg: 1.1,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Enriched crumb with fat and egg moderates peak slightly relative to plain white bread.',
      'La présence d’œuf et de lipides modère légèrement la réponse glycémique.',
      'وجود البيض والدهون يخفف ارتفاع السكر قليلاً مقارنة بالخبز الأبيض العادي.'
    ),
    conditionNotes: standardSavoryNotes(
      '~37 g carbs per 85 g slice; festive recipes with added sugar increase glycemic load.',
      '~380 mg sodium/100 g from dough salt + milk/egg.',
      'Saturated fat varies (2.4 g/100 g) depending on butter/smen vs olive oil.',
      'Calorically richer (~245 kcal per 85 g slice) than matlouh.',
      'Contains egg, milk, and sesame (~108 mg P/100 g); account for phosphorus if served with high-protein stews.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, egg, milk, oil/butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'mhadjeb-traditionnels',
    name: lt('Mhadjeb / Mahdjouba (Tomato-Onion Stuffed Crêpes)', 'Mhadjeb / Mahdjouba', 'المحاجب'),
    alternativeNames: ['Mhadjeb', 'Mahdjouba', 'Mhadjeb haring', 'محاجب', 'محجوبة'],
    region: lt('Pan-Algerian Street & Home Staple', 'Spécialité populaire pan-algérienne', 'طبق شعبي واسع الانتشار في الجزائر'),
    category: 'bread_dough',
    servingSizeG: 165,
    servingLabel: lt('1 large folded square (165 g)', '1 grand carré plié (165 g)', 'حبة محاجب كبيرة (165 غ)'),
    description: lt(
      'Paper-thin stretched semolina dough folded like an envelope around a spiced onion-tomato-pepper chakchouka filling and griddle-cooked with oil.',
      'Pâte de semoule étirée très finement, garnie d’une farce oignon-tomate-piment et cuite à la poêle huilée.',
      'رقائق عجين سميد رقيقة محشوة بتكتوكة البصل والطماطم والفلفل الحار ومطهوة على الطاجين بالزيت.'
    ),
    keyIngredients: lt('Fine semolina, wheat flour, onion, tomato, chili pepper, vegetable/olive oil, salt', 'Semoule fine, farine, oignon, tomate, piment, huile, sel', 'سميد رقيق، فرينة، بصل، طماطم، فلفل حار، زيت، ملح'),
    cookingMethod: lt('Stretched dough griddled in oiled pan', 'Feuilles étirées et cuites sur plaque huilée', 'عجين مورق مطهو على الصاج بالزيت'),
    per100g: {
      energyKcal: 238,
      proteinG: 5.2,
      carbsG: 31.4,
      fiberG: 2.3,
      sugarG: 2.8,
      totalFatG: 9.8,
      saturatedFatG: 1.5,
      sodiumMg: 340,
      potassiumMg: 168,
      phosphorusMg: 68,
      calciumMg: 21,
      ironMg: 0.9,
      vitaminCMg: 5.1,
    },
    glycemicContext: lt(
      'Refined semolina wrapper plus cooking oil (~52 g carbs per single mhadjeb); limit to 1 piece paired with soup or salad.',
      'Pâte de semoule et huile (~52 g glucides par pièce) ; limiter à 1 unité accompagnée de salade ou soupe.',
      'عجين السميد والزيت (~52 غ كربوهيدرات للحبة)؛ يُكتفى بحبة واحدة مع سلطة أو شربة خفيفة.'
    ),
    conditionNotes: standardSavoryNotes(
      'One piece (165 g) supplies ~52 g carbs; avoid eating 2–3 pieces in one sitting.',
      'Filling + dough average ~340 mg Na/100 g (~560 mg Na per piece).',
      'Pan oil adds ~9.8 g fat/100 g; wipe griddle lightly with olive oil instead of deep oil layers.',
      '~393 kcal per single 165 g mhadjeb; street portions can be even larger/oilier.',
      'Moderate potassium (~168 mg/100 g) from onion and tomato sauce.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, tomato, onion, vegetable oil)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'msemmen-feuilletes',
    name: lt('Msemmen / M’semmen (Folded Flaky Griddle Flatbread)', 'Msemmen Feuilleté', 'المسمن / المعارك'),
    alternativeNames: ['Msemmen', 'Msemen', 'Maarek', 'Rghaif', 'مسمن', 'معارك'],
    region: lt('Pan-Algerian Breakfast & Tea Accompaniment', 'Spécialité pan-algérienne', 'منتشرة عبر جميع مناطق الجزائر'),
    category: 'bread_dough',
    servingSizeG: 110,
    servingLabel: lt('1 square (110 g cooked)', '1 carré (110 g)', 'حبة مسمن (110 غ)'),
    description: lt(
      'Layered square semolina-wheat griddle bread folded with oil/butter and dry semolina dusting until crisp outside and flaky inside.',
      'Crêpe feuilletée carrée à la semoule et farine, pliée avec huile/beurre et cuite sur plaque.',
      'عجينة مورقة بالسميد والفرينة تُطوى بالزيت أو الزبدة وتُطهى على الطاجين.'
    ),
    keyIngredients: lt('Fine semolina, wheat flour, oil/butter blend, water, salt', 'Semoule fine, farine, huile/beurre, eau, sel', 'سميد رقيق، فرينة، زيت أو زبدة، ماء، ملح'),
    cookingMethod: lt('Folding + dry/lightly oiled griddle browning', 'Pliage feuilleté et cuisson sur plaque', 'توريق وطهي على الصاج'),
    per100g: {
      energyKcal: 336,
      proteinG: 7.4,
      carbsG: 46.5,
      fiberG: 1.9,
      sugarG: 1.0,
      totalFatG: 13.1,
      saturatedFatG: 3.8,
      sodiumMg: 330,
      potassiumMg: 105,
      phosphorusMg: 78,
      calciumMg: 14,
      ironMg: 0.9,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Calorie-dense laminated wheat/semolina dough (~51 g carbs per 110 g square); often eaten with honey/jam which further elevates sugar.',
      'Pâte feuilletée riche en énergie et glucides, souvent majorée par le miel ou la confiture.',
      'عجينة عالية السعرات والكربوهيدرات، ويزداد تأثيرها السكري عند تناولها بالعسل أو المربى.'
    ),
    conditionNotes: standardSavoryNotes(
      '~51 g carbs per 110 g piece; avoid adding honey or jam and pair with unsweetened mint tea or boiled egg.',
      '~363 mg Na per 110 g piece; watch salted butter use.',
      'Oil + butter lamination yields ~13 g fat/100 g; olive oil substitution cuts saturated fat significantly.',
      'High energy (~370 kcal per single piece); limit portion frequency.',
      'Low potassium (~105 mg/100 g); watch sodium and overall fat balance.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, wheat flour, oil/butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'bradj-mbardja',
    name: lt('Bradj / Mbardja (Date-Stuffed Semolina Diamonds)', 'Bradj / Mbardja (Losanges aux Dattes)', 'البراج / المبرجة'),
    alternativeNames: ['Bradj', 'Mbardja', 'Mbradja', 'براج', 'مبرجة'],
    region: lt('Eastern & Central Algeria (Spring staple)', 'Est & Centre Algérien (Tradition printanière)', 'الشرق والوسط الجزائري'),
    category: 'bread_dough',
    servingSizeG: 75,
    servingLabel: lt('1 diamond piece (75 g)', '1 losange (75 g)', 'حبة براج (75 غ)'),
    description: lt(
      'Two layers of crumbly semolina-butter dough sandwiching spiced ghars date paste, cut into diamonds and baked on a dry griddle.',
      'Deux couches de pâte sablée semoule-beurre fourrées de pâte de dattes ghars parfumée, cuites à sec sur tajine.',
      'طبقتان من عجين السميد المبسبس بالزبدة تحشيان بعجينة التمر الغرس، تُقطّع معينات وتُطهى على الطاجين.'
    ),
    keyIngredients: lt('Medium durum semolina, butter/smen, ghars date paste, clove/cinnamon, olive oil/water, pinch of salt', 'Semoule moyenne, beurre/smen, pâte de dattes ghars, cannelle, sel', 'سميد متوسط، زبدة أو سمن، غرس التمر، قرفة، رشة ملح'),
    cookingMethod: lt('Dry griddle baking without frying', 'Cuisson à sec sur tajine', 'طهي جاف على الطاجين بدون قلي'),
    per100g: {
      energyKcal: 368,
      proteinG: 5.5,
      carbsG: 54.2,
      fiberG: 3.4,
      sugarG: 23.8,
      totalFatG: 14.1,
      saturatedFatG: 7.4,
      sodiumMg: 140,
      potassiumMg: 278,
      phosphorusMg: 72,
      calciumMg: 26,
      ironMg: 1.1,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'Concentrated carbohydrate + date sugar (54.2 g carbs/100 g) buffered partially by fat and date fiber.',
      'Riche en glucides et sucres de dattes (23,8 g/100 g), à consommer en petite pièce.',
      'غنية بالكربوهيدرات وسكر التمر (23.8 غ/100 غ) مع نسبة دهون معتبرة.'
    ),
    conditionNotes: sweetPastryNotes(
      'One 75 g diamond contains ~41 g carbs (~18 g natural sugars from ghars dates).',
      'Traditional butter/smen pastry produces ~7.4 g saturated fat/100 g; half-olive-oil blends lower saturated fat.'
    ),
    dataSource: 'Ingredient-calculated (USDA durum semolina, dates, butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'kesra-chair-orge',
    name: lt('Kesra Chaïr (Traditional Barley Flatbread)', 'Kesra Chaïr (Galette d’Orge)', 'كسرة الشعير / أغروم ن تيمزين'),
    alternativeNames: ['Kesra chair', 'Khobz chair', 'Aghroum n temzine', 'خبز الشعير', 'كسرة الشعير'],
    region: lt('Kabylia, Aurès, Rural Mountains & Highlands', 'Kabylie, Aurès & Régions Rurales', 'القبائل، الأوراس والمناطق الريفية'),
    category: 'bread_dough',
    servingSizeG: 90,
    servingLabel: lt('1 wedge (90 g)', '1 part (90 g)', 'ربع قرص (90 غ)'),
    description: lt(
      'Hearty whole-barley flour griddle bread kneaded with olive oil and water — richer in soluble beta-glucan fiber than refined wheat loaves.',
      'Galette rustique à la farine d’orge complète et huile d’olive, nettement plus riche en bêta-glucanes que les pains raffinés.',
      'كسرة تقليدية من دقيق الشعير الكامل وزيت الزيتون، أغنى بألياف البيتا جلوكان من الخبز الأبيض.'
    ),
    keyIngredients: lt('Whole barley flour, extra virgin olive oil, warm water, pinch of salt', 'Farine d’orge complète, huile d’olive vierge, eau tiède, sel', 'دقيق الشعير الكامل، زيت زيتون بكر، ماء دافئ، ملح'),
    cookingMethod: lt('Griddle baking on clay or iron tajine', 'Cuisson sur tajine en terre ou fonte', 'طهي على الطاجين'),
    per100g: {
      energyKcal: 262,
      proteinG: 7.4,
      carbsG: 46.8,
      fiberG: 6.4,
      sugarG: 0.7,
      totalFatG: 5.2,
      saturatedFatG: 0.8,
      sodiumMg: 295,
      potassiumMg: 192,
      phosphorusMg: 162,
      calciumMg: 21,
      ironMg: 1.8,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'High soluble fiber (6.4 g/100 g, beta-glucans) gives noticeably gentler glycemic curve than white baguette.',
      'Sa richesse en fibres solubles (6,4 g/100 g) atténue la montée glycémique par rapport au pain blanc.',
      'الألياف القابلة للذوبان العالية (6.4 غ/100 غ) تخفف من ارتفاع السكر مقارنة بالخبز الأبيض.'
    ),
    conditionNotes: standardSavoryNotes(
      'Preferred bread alternative when portioned (1 wedge ≈ 42 g carbs with nearly 6 g fiber).',
      'Typically prepared with modest salt (~295 mg Na/100 g) and no industrial bread improvers.',
      'Beta-glucan fiber + olive oil support LDL cholesterol management.',
      'Greater chewing & satiety per calorie (~236 kcal per 90 g wedge).',
      'Whole barley has higher phosphorus (~162 mg/100 g) and potassium (~192 mg/100 g) than refined flour — monitor in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA whole barley flour + EVOO)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'baghrir-algerien',
    name: lt('Baghrir / Ghrayef (Thousand-Hole Semolina Pancakes)', 'Baghrir / Ghrayef (Crêpes Mille-Trous)', 'البغرير / الغرايف'),
    alternativeNames: ['Baghrir', 'Ghrayef', 'Ghorayef', 'بغرير', 'غرايف'],
    region: lt('Pan-Algerian traditional breakfast/tea pastry', 'Spécialité pan-algérienne', 'منتشرة في كل أنحاء الجزائر'),
    category: 'bread_dough',
    servingSizeG: 120,
    servingLabel: lt('2 pancakes plain (120 g)', '2 pièces nature (120 g)', 'حبتان بدون إضافات (120 غ)'),
    description: lt(
      'Spongy honeycomb pancakes made from blended fine durum semolina, yeast, and water, cooked on one side only without oil (nutrients listed plain before honey/butter drizzle).',
      'Crêpes alvéolées de semoule fine et levure cuites sans huile d’un seul côté (valeurs nature avant ajout de miel/beurre).',
      'فطائر إسفنجية مثقبة من السميد الرقيق والخميرة تُطهى على وجه واحد بدون زيت (القيم بدون إضافة العسل والزبدة).'
    ),
    keyIngredients: lt('Fine durum semolina, small amount of flour, baker’s yeast, baking powder, water, pinch of salt', 'Semoule fine, levure, levure chimique, eau, sel', 'سميد رقيق، خميرة، ماء، رشة ملح'),
    cookingMethod: lt('Dry non-stick / clay griddle cooking on one side', 'Cuisson à sec sur une seule face', 'طهي جاف على وجه واحد'),
    per100g: {
      energyKcal: 178,
      proteinG: 5.6,
      carbsG: 36.4,
      fiberG: 1.8,
      sugarG: 1.1,
      totalFatG: 0.7,
      saturatedFatG: 0.1,
      sodiumMg: 280,
      potassiumMg: 92,
      phosphorusMg: 68,
      calciumMg: 28,
      ironMg: 0.7,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Plain baghrir is fat-free (~0.7 g fat) and rapidly digested; honey-butter topping markedly spikes postprandial glucose.',
      'Nature, il est quasi sans lipides et digéré rapidement ; le nappage miel-beurre accroît fortement la charge glycémique.',
      'البغرير السادة شبه خالٍ من الدهون وسريع الهضم، وإضافة العسل والزبدة تضاعف العبء السكري والسعري.'
    ),
    conditionNotes: standardSavoryNotes(
      'Two plain pancakes (120 g) provide ~44 g carbs; skip honey syrup and top lightly with olive oil or eat with plain yogurt/nuts.',
      'Baking powder + salt add ~280 mg Na/100 g.',
      'Virtually fat-free plain (0.1 g saturated fat); avoid melted butter topping.',
      'Plain calories are modest (~214 kcal per 2 pieces), but 2 tbsp honey-butter drizzle nearly doubles calories.',
      'Relatively low in potassium (92 mg/100 g) and phosphorus (68 mg/100 g) when served plain.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina + hydration yield, plain unsauced)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'sfenj-traditionnel',
    name: lt('Sfenj / Khfaf (Deep-Fried Leavened Ring Fritters)', 'Sfenj / Khfaf (Beignets Algériens)', 'السفنج / الخفاف'),
    alternativeNames: ['Sfenj', 'Khfaf', 'Khfaf algerien', 'سفنج', 'خفاف'],
    region: lt('Pan-Algerian morning street food', 'Spécialité matinale pan-algérienne', 'معجنات صباحية منتشرة في كل الجزائر'),
    category: 'bread_dough',
    servingSizeG: 80,
    servingLabel: lt('1 large ring fritter (80 g)', '1 beignet (80 g)', 'حبة سفنج (80 غ)'),
    description: lt(
      'Airy stretched fermented wheat/semolina dough rings deep-fried until crisp and golden.',
      'Anneaux de pâte très hydratée et fermentée, frits jusqu’à obtenir une croûte dorée et alvéolée.',
      'حلقات عجين مخمرة عالية الرطوبة ومقلية بالزيت حتى تصبح مقرمشة وذهبية.'
    ),
    keyIngredients: lt('Wheat flour, fine semolina, yeast, water, salt, deep-frying vegetable oil', 'Farine, semoule fine, levure, eau, sel, huile de friture', 'فرينة، سميد رقيق، خميرة، ماء، ملح، زيت القلي'),
    cookingMethod: lt('High-temperature deep oil frying', 'Friture profonde en bain d’huile', 'قلي عميق في الزيت الساخن'),
    per100g: {
      energyKcal: 342,
      proteinG: 6.8,
      carbsG: 43.2,
      fiberG: 1.6,
      sugarG: 1.0,
      totalFatG: 15.8,
      saturatedFatG: 2.3,
      sodiumMg: 360,
      potassiumMg: 84,
      phosphorusMg: 64,
      calciumMg: 12,
      ironMg: 0.8,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Refined flour + frying oil + common sugar dusting create a high-calorie, low-fiber morning item.',
      'Farine raffinée et huile de friture en font un mets très calorique et pauvre en fibres.',
      'الدقيق المكرر وزيت القلي يجعلانه عالي السعرات وقليل الألياف.'
    ),
    conditionNotes: standardSavoryNotes(
      '~35 g carbs per 80 g fritter; skip granulated sugar coating and treat as an occasional treat.',
      'Dough salt averages ~360 mg Na/100 g.',
      'Deep-frying absorbs ~15.8 g fat/100 g; oil quality and reuse temperature strongly influence cardiovascular impact.',
      'High caloric density (~274 kcal per 80 g fritter) with low satiety value.',
      'Low potassium/phosphorus, though refined fried foods add little nutritional density.'
    ),
    dataSource: 'Ingredient-calculated (USDA fried yeast dough / wheat flour & oil uptake)',
    dataOrigin: 'ingredient_calculated',
  }),

  // ================= SOUPS =================
  makeDish({
    id: 'chorba-beida',
    name: lt('Chorba Beida (White Chicken & Vermicelli Soup)', 'Chorba Beida (Soupe Blanche au Poulet)', 'شربة بيضاء بالدجاج والفرميسال'),
    alternativeNames: ['Chorba beida', 'Shorba baida', 'Chorba biya', 'شربة بيضاء', 'شربة الدجاج والفرميسال'],
    region: lt('Algiers & Northern Urban Cuisine', 'Alger & Nord Algérien', 'الجزائر العاصمة والمدن الشمالية'),
    category: 'soup',
    servingSizeG: 300,
    servingLabel: lt('1 soup bowl (300 g)', '1 bol (300 g)', 'زلافة شربة (300 غ)'),
    description: lt(
      'Light clear chicken and chickpea soup delicately spiced with cinnamon, black pepper, and onion, thickened with fine vermicelli and finished with lemon-parsley.',
      'Bouillon clair de poulet et pois chiches parfumé à la cannelle et au poivre, lié aux vermicelles, citron et persil.',
      'حساء خفيف بالدجاج والحمص والفرميسال معطر بالقرفة والفلفل الأسود ويُختم بالليمون والمعدنوس.'
    ),
    keyIngredients: lt('Chicken breast/thigh, vermicelli, chickpeas, onion, parsley, lemon juice, egg yolk (optional liaison), cinnamon, olive oil/butter', 'Poulet, vermicelles, pois chiches, oignon, persil, citron, cannelle, huile d’olive', 'دجاج، فرميسال، حمص، بصل، معدنوس، ليمون، قرفة، زيت زيتون'),
    cookingMethod: lt('Gentle broth simmering', 'Mijotage doux en bouillon clair', 'طهي هادئ في مرق خفيف'),
    per100g: {
      energyKcal: 68,
      proteinG: 5.1,
      carbsG: 7.4,
      fiberG: 0.9,
      sugarG: 0.7,
      totalFatG: 1.9,
      saturatedFatG: 0.5,
      sodiumMg: 215,
      potassiumMg: 108,
      phosphorusMg: 54,
      calciumMg: 14,
      ironMg: 0.6,
      vitaminCMg: 2.2,
    },
    glycemicContext: lt(
      'Low caloric and carbohydrate load (~22 g carbs per 300 g bowl) with comforting hydration.',
      'Faible charge calorique et glucidique (~22 g glucides par bol) avec bonne hydratation.',
      'حمل سكري وسعري خفيف (~22 غ كربوهيدرات في 300 غ) مع ترطيب جيد.'
    ),
    conditionNotes: standardSavoryNotes(
      'Gentle glycemic profile (~22 g carbs/bowl); swap refined vermicelli for whole grain or extra vegetables if desired.',
      'Salt carefully; fresh lemon and parsley brighten flavor at half the usual salt.',
      'Very low saturated fat (0.5 g/100 g) when prepared with skinless chicken and olive oil.',
      'Low energy density (68 kcal/100 g = 204 kcal/bowl); excellent starter.',
      'Lower potassium (108 mg/100 g) and phosphorus (54 mg/100 g) than tomato-based chorba frik.'
    ),
    dataSource: 'Ingredient-calculated (USDA chicken broth, chicken, pasta, chickpeas)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'djari-constantinois',
    name: lt('Djari Constantinois (Frik & Lamb Tomato-Mint Soup)', 'Djari Constantinois', 'الجاري القسنطيني'),
    alternativeNames: ['Djari', 'Jari', 'Chorba Djari', 'جاري قسنطيني', 'جاري'],
    region: lt('Constantine & Eastern Algeria', 'Constantine & Est Algérien', 'قسنطينة والشرق الجزائري'),
    category: 'soup',
    servingSizeG: 300,
    servingLabel: lt('1 bowl (300 g)', '1 bol (300 g)', 'زلافة (300 غ)'),
    description: lt(
      'Eastern Algerian counterpart to chorba frik: fragrant tomato-celery-coriander lamb soup thickened with roasted crushed green wheat (frik) and dried mint.',
      'Version de l’Est de la soupe au frik, avec agneau, céleri, coriandre, concentré de tomate et menthe séchée.',
      'شربة الشرق الجزائري بالفريك ولحم الغنم والكرفس والكسبر والطماطم والنعناع اليابس.'
    ),
    keyIngredients: lt('Cracked green frik wheat, lamb/beef, chickpeas, tomato paste, celery, coriander, dried mint, onion, olive oil/smen', 'Frik, agneau, pois chiches, concentré de tomate, céleri, coriandre, menthe séchée', 'فريك، لحم غنم، حمص، طماطم مصبرة، كرفس، كسبر، نعناع يابس'),
    cookingMethod: lt('Slow simmering with crushed frik wheat', 'Mijotage lent avec blé vert concassé', 'طهي هادئ مع الفريك'),
    per100g: {
      energyKcal: 86,
      proteinG: 5.4,
      carbsG: 9.8,
      fiberG: 1.9,
      sugarG: 1.3,
      totalFatG: 2.7,
      saturatedFatG: 1.0,
      sodiumMg: 245,
      potassiumMg: 192,
      phosphorusMg: 76,
      calciumMg: 21,
      ironMg: 1.1,
      vitaminCMg: 3.1,
    },
    glycemicContext: lt(
      'Whole-grain frik provides higher fiber (~5.7 g per bowl) and lower glycemic excursion than white vermicelli.',
      'Le frik complet apporte davantage de fibres et modère l’index glycémique par rapport aux vermicelles.',
      'الفريك الكامل أغنى بالألياف وأبطأ امتصاصاً مقارنة بالفرميسال الأبيض.'
    ),
    conditionNotes: standardSavoryNotes(
      '~29 g carbs + ~6 g fiber per 300 g bowl; go easy on side bread.',
      'Tomato paste + broth salt average ~245 mg Na/100 g; skip bouillon cubes.',
      'Trim lamb fat and use olive oil rather than smen to lower saturated fat.',
      'Moderate-low energy (258 kcal per 300 g bowl), satisfying as an evening meal starter.',
      'Frik + tomato raise potassium (~192 mg/100 g); account for fluid and K limits in advanced CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA frik/freekeh, lean lamb, tomato paste, chickpeas)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'chorba-adas-lentilles',
    name: lt('Shorbat Adas (Algerian Spiced Lentil & Carrot Soup)', 'Soupe aux Lentilles Algérienne (Adas)', 'شربة العدس الجزائرية'),
    alternativeNames: ['Chorba adas', 'Soupe de lentilles', 'Adas', 'شربة عدس', 'عدس بالخضار'],
    region: lt('Pan-Algerian winter staple', 'Classique hivernal pan-algérien', 'طبق شتوي شائع في كل الجزائر'),
    category: 'soup',
    servingSizeG: 300,
    servingLabel: lt('1 bowl (300 g)', '1 bol (300 g)', 'زلافة (300 غ)'),
    description: lt(
      'Nutritious brown or red lentil soup simmered with carrots, zucchini, tomato, cumin, garlic, and extra virgin olive oil.',
      'Soupe nourrissante aux lentilles brunes ou corail, carottes, courgettes, tomate, cumin, ail et huile d’olive.',
      'حساء مغذٍ بالعدس البني أو الأحمر مع الجزر والكوسة والطماطم والكمون والثوم وزيت الزيتون.'
    ),
    keyIngredients: lt('Brown/red lentils, carrot, zucchini, tomato, onion, garlic, cumin, extra virgin olive oil', 'Lentilles, carotte, courgette, tomate, oignon, ail, cumin, huile d’olive', 'عدس، جزر، كوسة، طماطم، بصل، ثوم، كمون، زيت زيتون'),
    cookingMethod: lt('Pot simmering (whole or partially puréed)', 'Mijotage en marmite', 'سلق وتتبيل في القدر'),
    per100g: {
      energyKcal: 84,
      proteinG: 5.2,
      carbsG: 11.4,
      fiberG: 3.4,
      sugarG: 1.5,
      totalFatG: 1.9,
      saturatedFatG: 0.3,
      sodiumMg: 185,
      potassiumMg: 215,
      phosphorusMg: 84,
      calciumMg: 19,
      ironMg: 1.8,
      vitaminCMg: 3.8,
    },
    glycemicContext: lt(
      'Low glycemic index thanks to dense lentil protein and soluble/insoluble fiber (3.4 g/100 g).',
      'Index glycémique bas grâce aux protéines et fibres des lentilles.',
      'مؤشر سكري منخفض بفضل ألياف العدس وبروتينه النباتي.'
    ),
    conditionNotes: standardSavoryNotes(
      'Well-suited carbohydrate profile (~34 g carbs with 10 g fiber per 300 g bowl).',
      'Cumin, garlic, and lemon juice make it flavorful at low sodium (~185 mg/100 g).',
      'Zero cholesterol and only 0.3 g saturated fat/100 g; supports lipid-lowering diets.',
      'High satiety per calorie (~252 kcal per 300 g bowl).',
      'Moderate-high potassium (~215 mg/100 g) and phosphorus (~84 mg/100 g); adjust bowl size in advanced CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA boiled lentils, carrot, zucchini, tomato, EVOO)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'chorba-loubia-soupe',
    name: lt('Algerian White Bean & Cumin Soup', 'Soupe aux Haricots Blancs (Loubia légère)', 'حساء اللوبيا البيضاء'),
    alternativeNames: ['Soupe loubia', 'Chorba loubia', 'شربة لوبيا بيضاء'],
    region: lt('Pan-Algerian Home Cooking', 'Cuisine familiale pan-algérienne', 'مطبخ عائلي منتشر عبر الجزائر'),
    category: 'soup',
    servingSizeG: 300,
    servingLabel: lt('1 bowl (300 g)', '1 bol (300 g)', 'زلافة (300 غ)'),
    description: lt(
      'Brothier, lighter soup version of white cannellini beans simmered with tomato, garlic, caraway, cumin, and celery.',
      'Version soupe plus fluide des haricots blancs mijotés avec tomate, ail, cumin, carvi et céleri.',
      'نسخة أخف وأكثر مرقاً من اللوبيا البيضاء المطهوة بالطماطم والثوم والكمون والكروية والكرفس.'
    ),
    keyIngredients: lt('Soaked white beans, tomato, garlic, cumin, caraway, celery, olive oil', 'Haricots blancs, tomate, ail, cumin, carvi, céleri, huile d’olive', 'لوبيا بيضاء، طماطم، ثوم، كمون، كروية، كرفس، زيت زيتون'),
    cookingMethod: lt('Overnight soak + pressure/pot simmering', 'Trempage préalable puis mijotage doux', 'نقع ثم طهي هادئ'),
    per100g: {
      energyKcal: 88,
      proteinG: 5.4,
      carbsG: 12.6,
      fiberG: 3.8,
      sugarG: 1.2,
      totalFatG: 1.8,
      saturatedFatG: 0.3,
      sodiumMg: 195,
      potassiumMg: 245,
      phosphorusMg: 78,
      calciumMg: 36,
      ironMg: 1.6,
      vitaminCMg: 2.6,
    },
    glycemicContext: lt(
      'White beans provide resistant starch and viscous fiber (11.4 g fiber/bowl), yielding a gentle blood-sugar response.',
      'Les haricots blancs apportent fibres et amidon résistant avec une réponse glycémique modérée.',
      'اللوبيا البيضاء غنية بالألياف التي تبطئ امتصاص الجلوكوز.'
    ),
    conditionNotes: standardSavoryNotes(
      '~38 g carbs + ~11.4 g fiber per 300 g bowl; minimal white bread needed alongside.',
      'Avoid salted preserved meats or bouillon cubes to keep sodium low (~195 mg/100 g).',
      'Very low saturated fat (0.3 g/100 g); heart-favorable legume meal.',
      'High fullness at ~264 kcal per 300 g bowl.',
      'Soaking and discarding soaking water reduces soluble potassium slightly; potassium remains ~245 mg/100 g.'
    ),
    dataSource: 'Ingredient-calculated (USDA boiled white beans, tomato, EVOO)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'hsou-tchicha-orge',
    name: lt('Hsou / Tchicha (Barley Grits & Pennyroyal Soup)', 'Hsou / Tchicha d’Orge au Pouliot', 'الحساء / دشيشة الشعير بالزعتر والنعناع البري'),
    alternativeNames: ['Hsou', 'Tchicha', 'Dchicha', 'Hsou bel fliou', 'حساء الشعير', 'دشيشة', 'حسو بالفليو'],
    region: lt('Pan-Algerian Traditional Recovery & Winter Soup', 'Soupe traditionnelle pan-algérienne', 'حساء تقليدي منتشر عبر التراب الوطني'),
    category: 'soup',
    servingSizeG: 280,
    servingLabel: lt('1 bowl (280 g)', '1 bol (280 g)', 'زلافة (280 غ)'),
    description: lt(
      'Warm traditional broth of cracked roasted barley grits (tchicha/dchicha) simmered with garlic, caraway, olive oil, and aromatic pennyroyal (fliou) or thyme.',
      'Soupe réconfortante de semoule d’orge concassée mijotée à l’ail, carvi, huile d’olive et pouliot (fliou) ou thym.',
      'حساء تقليدي من دشيشة الشعير المطهوة مع الثوم والكروية وزيت الزيتون والفليو أو الزعتر.'
    ),
    keyIngredients: lt('Cracked barley grits (tchicha), garlic, caraway, olive oil, tomato paste (optional), fresh/dried fliou (pennyroyal)', 'Semoule d’orge concassée, ail, carvi, huile d’olive, pouliot (fliou)', 'دشيشة الشعير، ثوم، كروية، زيت زيتون، فليو'),
    cookingMethod: lt('Gentle simmering until barley softens and thickens broth', 'Mijotage doux jusqu’à onctuosité de l’orge', 'طهي هادئ حتى تلين حبوب الشعير'),
    per100g: {
      energyKcal: 74,
      proteinG: 2.2,
      carbsG: 11.8,
      fiberG: 2.1,
      sugarG: 0.6,
      totalFatG: 1.9,
      saturatedFatG: 0.3,
      sodiumMg: 165,
      potassiumMg: 96,
      phosphorusMg: 54,
      calciumMg: 16,
      ironMg: 0.7,
      vitaminCMg: 1.0,
    },
    glycemicContext: lt(
      'Barley beta-glucans thicken the broth naturally, offering gentle glycemic kinetics.',
      'Les bêta-glucanes de l’orge épaississent le bouillon et modèrent la glycémie.',
      'ألياف البيتا جلوكان في الشعير تعطي قواماً متماسكاً وامتصاصاً سكرياً أبطأ.'
    ),
    conditionNotes: standardSavoryNotes(
      'Light soup (~33 g carbs per 280 g bowl); pair with an egg or yogurt for extra protein.',
      'Low baseline sodium (~165 mg/100 g); herbs and caraway carry the aroma.',
      'Olive oil + soluble barley fiber support cardiovascular health.',
      'Light energy (~207 kcal/bowl); ideal light evening meal.',
      'Comparatively low potassium (96 mg/100 g) and phosphorus (54 mg/100 g) per 100 g.'
    ),
    dataSource: 'Ingredient-calculated (USDA barley grits, olive oil, garlic)',
    dataOrigin: 'ingredient_calculated',
  }),

  // ================= TRADITIONAL DESSERTS =================
  makeDish({
    id: 'makroud-el-koucha',
    name: lt('Makroud El Koucha (Oven-Baked Date Semolina Diamonds)', 'Makroud El Koucha (Au Four)', 'مقروض الكوشة (المخبوز في الفرن)'),
    alternativeNames: ['Makroud el koucha', 'Makroudh four', 'Makrout koucha', 'مقروض الكوشة', 'مقروض الفرن'],
    region: lt('Eastern Algeria (Constantine, Annaba, Sétif)', 'Est Algérien', 'الشرق الجزائري'),
    category: 'dessert',
    servingSizeG: 50,
    servingLabel: lt('1 diamond piece (50 g)', '1 pièce (50 g)', 'حبة مقروض (50 غ)'),
    description: lt(
      'Oven-baked durum semolina diamonds stuffed with spiced ghars date paste, often brushed lightly with orange-blossom honey syrup.',
      'Losanges de semoule cuits au four et farcis de pâte de dattes ghars épicée, légèrement nappés de miel.',
      'معينات السميد المخبوزة في الفرن والمحشوة بعجينة التمر الغرس المعطرة بماء الزهر والقرفة.'
    ),
    keyIngredients: lt('Coarse/medium durum semolina, butter/smen, ghars date paste, cinnamon, clove, honey/syrup glaze', 'Semoule, beurre/smen, pâte de dattes ghars, cannelle, glaçage au miel', 'سميد، سمن أو زبدة، غرس التمر، قرفة، مسحة عسل'),
    cookingMethod: lt('Oven baking (unfried) + light honey glazing', 'Cuisson au four + léger badigeonnage au miel', 'خبز في الفرن مع دهن خفيف بالعسل'),
    per100g: {
      energyKcal: 378,
      proteinG: 5.3,
      carbsG: 57.5,
      fiberG: 3.1,
      sugarG: 26.4,
      totalFatG: 14.2,
      saturatedFatG: 7.2,
      sodiumMg: 120,
      potassiumMg: 262,
      phosphorusMg: 70,
      calciumMg: 25,
      ironMg: 1.1,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'Baked preparation avoids deep-frying oil, though date paste + honey glaze remains concentrated in sugar.',
      'La cuisson au four évite la friture, mais les dattes et le miel restent concentrés en sucres.',
      'الخبز في الفرن يتجنب دهون القلي، لكنه يظل مركزاً بالسكريات من التمر والعسل.'
    ),
    conditionNotes: sweetPastryNotes(
      'One 50 g baked piece supplies ~29 g carbs (~13 g sugar); skip honey glaze to cut sugar significantly.',
      'Baking avoids oxidized frying oil, though smen/butter contributes ~7.2 g saturated fat/100 g.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, ghars dates, butter, honey)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'makroud-el-makla',
    name: lt('Makroud El Makla (Fried Honeyed Date Semolina Diamonds)', 'Makroud El Makla / El Assel (Frit au Miel)', 'مقروض المقلة (المقلي المعسّل)'),
    alternativeNames: ['Makroud el makla', 'Makroud el assel', 'Makrout frit', 'مقروض المقلة', 'مقروض العسل'],
    region: lt('Pan-Algerian ceremonial sweet', 'Pâtisserie festive pan-algérienne', 'حلوى تقليدية منتشرة في كل الجزائر'),
    category: 'dessert',
    servingSizeG: 55,
    servingLabel: lt('1 fried soaked piece (55 g)', '1 pièce frite et miellée (55 g)', 'حبة واحدة (55 غ)'),
    description: lt(
      'Crisp semolina dough filled with spiced date paste, deep-fried until golden, and steeped in warm honey-orange blossom syrup.',
      'Losanges de semoule farcis aux dattes, frits dans l’huile puis trempés dans un sirop de miel à la fleur d’oranger.',
      'معينات السميد المحشوة بالتمر والمقلية في الزيت ثم المعسلة بالشربات أو العسل وماء الزهر.'
    ),
    keyIngredients: lt('Medium semolina, smen/oil, ghars date paste, frying oil, honey/sugar syrup, sesame garnish', 'Semoule, smen, pâte de dattes, huile de friture, miel, sésame', 'سميد، سمن، تمر غرس، زيت للقلي، عسل، جلجلان'),
    cookingMethod: lt('Deep frying + hot honey immersion', 'Friture profonde puis trempage dans le miel', 'قلي عميق ثم تعسيل في العسل'),
    per100g: {
      energyKcal: 428,
      proteinG: 4.8,
      carbsG: 58.2,
      fiberG: 2.8,
      sugarG: 31.5,
      totalFatG: 19.6,
      saturatedFatG: 6.4,
      sodiumMg: 105,
      potassiumMg: 238,
      phosphorusMg: 64,
      calciumMg: 28,
      ironMg: 1.0,
      vitaminCMg: 0.1,
    },
    glycemicContext: lt(
      'Higher caloric and sugar concentration than oven-baked Makroud El Koucha (~235 kcal per single 55 g piece).',
      'Plus calorique et plus riche en graisses/sucres que la version au four.',
      'أعلى سعرات ودهوناً وسكراً من مقروض الكوشة المخبوز.'
    ),
    conditionNotes: sweetPastryNotes(
      '55 g fried piece carries ~32 g carbs (~17 g sugars); prefer the oven-baked Makroud El Koucha alternative.',
      'Deep frying plus smen yields ~19.6 g fat/100 g (~235 kcal per single bite).'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, dates, frying oil uptake, honey)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'kalb-el-louz',
    name: lt('Kalb El Louz / Chamia (Semolina Almond Syrup Cake)', 'Kalb El Louz / Chamia', 'قلب اللوز / الشامية'),
    alternativeNames: ['Kalb el louz', 'Qalb el louz', 'Chamia', 'Hrissa helwa', 'قلب اللوز', 'شامية'],
    region: lt('Pan-Algerian Ramadan Evening Pastry (Algiers, Oran, East)', 'Pâtisserie emblématique pan-algérienne', 'حلوى رمضانية منتشرة في كل الجزائر'),
    originNote: lt('Known as Kalb El Louz in Central/Eastern regions and Chamia in Western Algeria.', 'Appelé Kalb El Louz au Centre/Est et Chamia à l’Ouest.', 'يُعرف بقلب اللوز في الوسط والشرق وبالشامية في الغرب الجزائري.'),
    category: 'dessert',
    servingSizeG: 95,
    servingLabel: lt('1 square piece (95 g)', '1 carré (95 g)', 'قطعة مربعة (95 غ)'),
    description: lt(
      'Coarse baked semolina cake layered with crushed almonds and drenched in orange-blossom sugar syrup.',
      'Gâteau de grosse semoule cuit au four, garni d’amandes et abondamment imbibé de sirop à la fleur d’oranger.',
      'حلوى السميد الخشن المخبوزة والمحشوة باللوز والمشربة بشربات ماء الزهر.'
    ),
    keyIngredients: lt('Coarse durum semolina, sugar, water, melted butter/smen, blanched almonds, orange blossom water, lemon juice', 'Grosse semoule, sucre, beurre/smen, amandes, fleur d’oranger', 'سميد خشن، سكر، سمن أو زبدة، لوز، ماء الزهر'),
    cookingMethod: lt('Oven baking + multi-stage syrup soaking', 'Cuisson au four puis imbibage au sirop', 'خبز في الفرن ثم تشريب على مراحل بالشربات'),
    per100g: {
      energyKcal: 342,
      proteinG: 5.2,
      carbsG: 56.8,
      fiberG: 1.9,
      sugarG: 34.2,
      totalFatG: 10.4,
      saturatedFatG: 3.9,
      sodiumMg: 72,
      potassiumMg: 122,
      phosphorusMg: 78,
      calciumMg: 26,
      ironMg: 0.9,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'Heavy sugar syrup saturation (34.2 g sugar/100 g) leads to rapid glucose elevation if eaten in standard full squares.',
      'Forte saturation en sirop de sucre (34,2 g/100 g) entraînant un pic glycémique marqué.',
      'التشبع بالشربات (34.2 غ سكر/100 غ) يسبب ارتفاعاً سريعاً للسكر عند تناول قطعة كاملة.'
    ),
    conditionNotes: sweetPastryNotes(
      'One 95 g square supplies ~54 g carbs (~32 g simple sugar); cut half-squares (~45 g) if included.',
      'Caloric density (~325 kcal per 95 g square) comes predominantly from sugar syrup and butter/smen.'
    ),
    dataSource: 'Ingredient-calculated (USDA coarse semolina, almonds, sugar syrup, butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'griwech-miel',
    name: lt('Griwech (Braided Fried Sesame-Honey Pastry)', 'Griwech (Pâtisserie Tressée au Miel)', 'القريوش (معسلات بالجلجلان)'),
    alternativeNames: ['Griwech', 'Griouech', 'Gheriouech', 'قريوش'],
    region: lt('Pan-Algerian ceremonial sweet', 'Pâtisserie traditionnelle pan-algérienne', 'حلوى تقليدية منتشرة في كل الجزائر'),
    category: 'dessert',
    servingSizeG: 45,
    servingLabel: lt('1 braided piece (45 g)', '1 pièce (45 g)', 'حبة قريوش (45 غ)'),
    description: lt(
      'Crisp braided wheat dough ribbons flavored with orange blossom and vinegar, deep-fried until blistered, dipped in honey and sprinkled with toasted sesame.',
      'Rubans de pâte tressée parfumée à la fleur d’oranger, frits, trempés dans le miel et parsemés de sésame grillé.',
      'عجينة فرينة مضفرة معطرة بماء الزهر مقلية في الزيت ومعسلة بالعسل والجلجلان المحمص.'
    ),
    keyIngredients: lt('Wheat flour, butter/oil, egg, vinegar, baking powder, frying oil, honey, toasted sesame seeds', 'Farine, beurre, œuf, vinaigre, huile de friture, miel, sésame grillé', 'فرينة، زبدة، بيض، خل، زيت للقلي، عسل، جلجلان'),
    cookingMethod: lt('Deep frying + honey bath', 'Friture et bain de miel', 'قلي عميق ثم تغطيس في العسل'),
    per100g: {
      energyKcal: 434,
      proteinG: 6.1,
      carbsG: 54.8,
      fiberG: 2.1,
      sugarG: 25.4,
      totalFatG: 21.2,
      saturatedFatG: 5.8,
      sodiumMg: 145,
      potassiumMg: 108,
      phosphorusMg: 82,
      calciumMg: 58,
      ironMg: 1.1,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'High-calorie combination of refined flour, absorbed frying oil, and honey (~195 kcal per 45 g piece).',
      'Combinaison calorique de farine raffinée, huile de friture et miel (~195 kcal par pièce).',
      'مزيج مرتفع السعرات من الدقيق المكرر وزيت القلي والعسل (~195 سعرة للحبة).'
    ),
    conditionNotes: sweetPastryNotes(
      'Each 45 g piece adds ~25 g carbs (half as simple honey sugars).',
      'High total fat (~21.2 g/100 g) from deep frying; limit portion to 1 small piece occasionally.'
    ),
    dataSource: 'Ingredient-calculated (USDA wheat flour, honey, sesame, frying oil uptake)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'tcharek-msaker',
    name: lt('Tcharek Msaker (Powdered-Sugar Almond Crescents)', 'Tcharek Msaker (Cornes de Gazelle Poudrées)', 'تشاراك مسكر'),
    alternativeNames: ['Tcharek msaker', 'Tcharak msakar', 'Tcharek el ariane', 'تشاراك مسكر', 'تشاراك'],
    region: lt('Algiers & Northern Wedding Heritage', 'Patrimoine Pâtissier Algérois & Nord', 'الجزائر العاصمة والشمال'),
    category: 'dessert',
    servingSizeG: 40,
    servingLabel: lt('1 crescent (40 g)', '1 croissant (40 g)', 'حبة تشاراك (40 غ)'),
    description: lt(
      'Tender shortcrust pastry crescents filled with cinnamon-almond paste, baked and coated generously in confectioners’ sugar.',
      'Croissants de pâte sablée fourrés de pâte d’amandes à la cannelle, cuits au four et enrobés de sucre glace.',
      'هلاليات عجينة مرملة محشوة بعقدة اللوز والقرفة ومغطاة بالسكر الناعم.'
    ),
    keyIngredients: lt('Wheat flour, butter/smen, blanched almonds, sugar, confectioners’ sugar, orange blossom water, cinnamon', 'Farine, beurre/smen, amandes, sucre, sucre glace, fleur d’oranger, cannelle', 'فرينة، زبدة أو سمن، لوز، سكر، سكر ناعم، ماء الزهر، قرفة'),
    cookingMethod: lt('Oven baking + sugar-glaze coating', 'Cuisson au four et enrobage sucre glace', 'خبز في الفرن ثم التغليف بالسكر الناعم'),
    per100g: {
      energyKcal: 446,
      proteinG: 8.4,
      carbsG: 50.6,
      fiberG: 2.8,
      sugarG: 29.8,
      totalFatG: 23.4,
      saturatedFatG: 8.6,
      sodiumMg: 95,
      potassiumMg: 196,
      phosphorusMg: 132,
      calciumMg: 62,
      ironMg: 1.2,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Outer confectioners’ sugar coat triggers rapid absorption, partially balanced by almond fat and protein.',
      'Le sucre glace en surface est vite absorbé, partiellement compensé par les amandes.',
      'طبقة السكر الناعم سريعة الامتصاص، بينما تخففها حشوة اللوز نسبياً.'
    ),
    conditionNotes: sweetPastryNotes(
      '1 crescent (40 g) delivers ~20 g carbs and ~12 g sugars; dusting off excess powdered sugar reduces added sugar.',
      'Traditional smen/butter crust has ~8.6 g saturated fat/100 g; almond filling offers beneficial vitamin E and monounsaturated fat.'
    ),
    dataSource: 'Ingredient-calculated (USDA wheat flour, almonds, butter, sugar)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'ghribia-amande',
    name: lt('Ghribia (Traditional Roasted Shortbread)', 'Ghribia Algérienne (Sablé Fondant)', 'الغريبية الجزائرية'),
    alternativeNames: ['Ghribia', 'Ghribia hommos', 'Ghraiba', 'غريبية', 'غريبية بالحمص'],
    region: lt('Pan-Algerian classic (wheat, chickpea-flour, or almond variants)', 'Classique pan-algérien', 'حلوى تقليدية في كل الجزائر'),
    category: 'dessert',
    servingSizeG: 35,
    servingLabel: lt('1 mound cookie (35 g)', '1 biscuit (35 g)', 'حبة غريبية (35 غ)'),
    description: lt(
      'Crumbly melt-in-the-mouth dome cookie of roasted wheat (or chickpea) flour, sugar, oil/smen, and cinnamon.',
      'Sablé fondant traditionnel de farine torréfiée (blé ou pois chiches), sucre, huile/smen et cannelle.',
      'حلوى جافة هشة من الدقيق المحمص (القمح أو الحمص) والسكر والزيت أو السمن والقرفة.'
    ),
    keyIngredients: lt('Wheat flour (or roasted chickpea flour), icing sugar, neutral oil/smen blend, cinnamon', 'Farine (ou farine de pois chiches), sucre glace, huile/smen, cannelle', 'فرينة أو دقيق الحمص، سكر ناعم، زيت أو سمن، قرفة'),
    cookingMethod: lt('Slow low-temperature oven baking', 'Cuisson douce au four à basse température', 'خبز هادئ في فرن معتدل الحرارة'),
    per100g: {
      energyKcal: 468,
      proteinG: 5.4,
      carbsG: 56.2,
      fiberG: 1.8,
      sugarG: 26.5,
      totalFatG: 24.4,
      saturatedFatG: 7.1,
      sodiumMg: 28,
      potassiumMg: 94,
      phosphorusMg: 72,
      calciumMg: 14,
      ironMg: 0.7,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Very dry, high-energy biscuit (468 kcal/100 g); chickpea-flour variants supply higher protein and lower glycemic impact.',
      'Biscuit sec très énergétique (468 kcal/100 g) ; la version à la farine de pois chiches est plus riche en protéines.',
      'بسكويت جاف عالي السعرات (468 سعرة/100 غ)؛ النسخة بدقيق الحمص أغنى بالبروتين.'
    ),
    conditionNotes: sweetPastryNotes(
      '1 small cookie (35 g) has ~20 g carbs and ~164 kcal; easy to overeat due to light crumbly texture.',
      'Contains ~24.4 g fat/100 g; preparing with vegetable/olive oil instead of smen cuts saturated fat.'
    ),
    dataSource: 'Ingredient-calculated (USDA flour, sugar, oil/smen)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'baklawa-algeroise',
    name: lt('Baklawa Algéroise (Almond & Walnut Layered Pastry)', 'Baklawa Algéroise', 'البقلاوة الجزائرية'),
    alternativeNames: ['Baklawa', 'Baklawa algeroise', 'Baqlawa', 'بقلاوة جزائرية', 'بقلاوة باللوز والجوز'],
    region: lt('Algiers, Constantine & Urban Celebrations', 'Alger, Constantine & Fêtes Citadines', 'الجزائر، قسنطينة والمدن الجزائرية'),
    category: 'dessert',
    servingSizeG: 50,
    servingLabel: lt('1 diamond square (50 g)', '1 losange (50 g)', 'حبة بقلاوة (50 غ)'),
    description: lt(
      'Hand-rolled thin pastry sheets layered with smen around a dense almond-walnut filling, baked crisp and soaked in pure honey and orange blossom water.',
      'Fines feuilles étirées à la main alternées au smen autour d’une farce amandes-noix, cuites au four et imbibées de miel pur.',
      'طبقات رقيقة من العجين المورق باليد والمدهونة بالسمن محشوة باللوز والجوز ومشربة بالعسل الصافي وماء الزهر.'
    ),
    keyIngredients: lt('Wheat flour, smen/butter, blanched almonds, walnuts, honey, sugar, orange blossom water', 'Farine, smen/beurre, amandes, noix, miel, sucre, fleur d’oranger', 'فرينة، سمن أو زبدة، لوز، جوز، عسل، سكر، ماء الزهر'),
    cookingMethod: lt('Slow oven baking + warm honey infusion', 'Cuisson longue au four puis arrosage au miel', 'خبز طويل في الفرن ثم التعسيل بالعسل الدافئ'),
    per100g: {
      energyKcal: 452,
      proteinG: 9.8,
      carbsG: 43.2,
      fiberG: 3.6,
      sugarG: 26.8,
      totalFatG: 26.8,
      saturatedFatG: 7.8,
      sodiumMg: 88,
      potassiumMg: 268,
      phosphorusMg: 168,
      calciumMg: 84,
      ironMg: 1.5,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'High almond-walnut proportion gives higher protein (9.8 g/100 g) and fiber than pure syrup cakes, though energy density remains high.',
      'La forte proportion d’amandes et noix augmente protéines et fibres mais la densité énergétique reste élevée.',
      'نسبة اللوز والجوز المرتفعة تزيد البروتين والألياف لكن السعرات والدهون تبقى عالية.'
    ),
    conditionNotes: sweetPastryNotes(
      '1 diamond (50 g) provides ~22 g carbs (~13.4 g sugars) and ~226 kcal.',
      'Rich in nuts (~27 g fat/100 g); phosphorus (168 mg/100 g) and potassium (268 mg/100 g) merit attention in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA flour, almonds, walnuts, honey, butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'zlabia-boufarik',
    name: lt('Zlabia de Boufarik (Fried Saffron-Syrup Pastry)', 'Zlabia de Boufarik', 'زلابية بوفاريك'),
    alternativeNames: ['Zlabia', 'Zlabia Boufarik', 'Zelabiya', 'زلابية', 'زلابية بوفاريك'],
    region: lt('Boufarik (Blida) & Pan-Algerian Ramadan sweet', 'Boufarik (Blida) & Ramadan Pan-Algérien', 'بوفاريك (البليدة) ورمضان عبر الجزائر'),
    category: 'dessert',
    servingSizeG: 65,
    servingLabel: lt('1 spiral piece (65 g)', '1 pièce spirale (65 g)', 'قطعة زلابية (65 غ)'),
    description: lt(
      'Fermented wheat-semolina batter piped into crisp lacy spirals, deep-fried and immersed in warm saffron/honey sugar syrup.',
      'Pâte fermentée pochée en spirale, frite jusqu’à devenir croustillante puis plongée dans un sirop au miel ou safran.',
      'عجينة مخمرة مقرمشة مقلية على شكل لولبي ومغموسة في القطر الدافئ.'
    ),
    keyIngredients: lt('Wheat flour, fine semolina, yeast starter, sugar syrup/honey, saffron/colorant, deep-frying oil', 'Farine, semoule, levain, sirop de sucre/miel, huile de friture', 'فرينة، سميد، خميرة، شربات أو عسل، زيت القلي'),
    cookingMethod: lt('Fermentation + deep-frying + hot syrup soaking', 'Fermentation + friture + trempage sirop', 'تخمير وقلي عميق وتغطيس في الشربات'),
    per100g: {
      energyKcal: 412,
      proteinG: 3.4,
      carbsG: 64.5,
      fiberG: 1.0,
      sugarG: 42.8,
      totalFatG: 15.6,
      saturatedFatG: 2.8,
      sodiumMg: 42,
      potassiumMg: 54,
      phosphorusMg: 38,
      calciumMg: 11,
      ironMg: 0.5,
      vitaminCMg: 0,
    },
    glycemicContext: lt(
      'Very high glycemic load (42.8 g simple sugar per 100 g + refined flour + zero barrier fiber); causes steep postprandial glucose spike.',
      'Charge glycémique très élevée (42,8 g sucres simples/100 g) entraînant un pic rapide.',
      'حمل سكري مرتفع جداً (42.8 غ سكر/100 غ) يسبب ارتفاعاً حاداً وسريعاً في سكر الدم.'
    ),
    conditionNotes: sweetPastryNotes(
      'One 65 g spiral contains ~42 g carbs including ~28 g pure sugar syrup; high caution in diabetes.',
      'Combines refined sugar syrup with deep-frying oil; keep portions rare and very small.'
    ),
    dataSource: 'Ingredient-calculated (USDA flour, sugar syrup, frying oil uptake)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'mchewek-amandes',
    name: lt('Mchewek (Baked Almond Paste Confections)', 'Mchewek aux Amandes', 'المشوك باللوز'),
    alternativeNames: ['Mchewek', 'M’chewek', 'Mechwek', 'مشوك'],
    region: lt('Algiers & Pan-Algerian Wedding Assortments', 'Alger & Assortiments de Fêtes', 'حلويات الأعراس والأعياد الجزائرية'),
    category: 'dessert',
    servingSizeG: 35,
    servingLabel: lt('1 almond ball (35 g)', '1 pièce (35 g)', 'حبة مشوك (35 غ)'),
    description: lt(
      'Flourless baked almond, egg, and lemon-zest paste balls rolled in flaked almonds and lightly moistened with warm honey.',
      'Boules d’amandes moulues, œufs et zeste de citron, roulées dans des amandes effilées, cuites au four et arrosées d’une touche de miel.',
      'كرات اللوز المطحون والبيض وقشر الليمون المغلفة برقائق اللوز والمخبوزة والمشربة بقليل من العسل.'
    ),
    keyIngredients: lt('Ground blanched almonds, sugar, eggs, lemon zest, flaked almonds, honey', 'Amandes moulues, sucre, œufs, zeste de citron, amandes effilées, miel', 'لوز مطحون، سكر، بيض، قشر الليمون، رقائق اللوز، عسل'),
    cookingMethod: lt('Oven baking + teaspoon of honey glaze', 'Cuisson au four + filet de miel', 'خبز في الفرن مع لمسة عسل'),
    per100g: {
      energyKcal: 432,
      proteinG: 14.2,
      carbsG: 36.4,
      fiberG: 5.8,
      sugarG: 30.2,
      totalFatG: 26.8,
      saturatedFatG: 2.3,
      sodiumMg: 48,
      potassiumMg: 425,
      phosphorusMg: 265,
      calciumMg: 148,
      ironMg: 2.1,
      vitaminCMg: 0.4,
    },
    glycemicContext: lt(
      'Flourless almond matrix provides high protein (14.2 g) and fiber (5.8 g), flattening the glycemic curve relative to flour-based sweets despite honey/sugar.',
      'Sans farine : l’abondance d’amandes (protéines et fibres) atténue la courbe glycémique par rapport aux biscuits de farine.',
      'خالية من الفرينة؛ وفرة اللوز والبروتين والألياف تبطئ امتصاص السكر مقارنة بالحلويات المصنوعة بالدقيق.'
    ),
    conditionNotes: sweetPastryNotes(
      '1 piece (35 g) has only ~12.7 g carbs (~10.5 g sugar) and 5 g protein, though caloric.',
      'Very low saturated fat (2.3 g/100 g) and rich in almonds; however very high potassium (425 mg/100 g) and phosphorus (265 mg/100 g) — strict caution in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA almonds, egg, sugar, honey)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'dziriettes',
    name: lt('Dziriettes (Pinched Almond-Zest Tartlets)', 'Dziriettes Algéroises', 'الدزيريات'),
    alternativeNames: ['Dziriettes', 'Dzirettes', 'دزيريات'],
    region: lt('Algiers Urban Culinary Heritage', 'Patrimoine Pâtissier Algérois', 'الحلويات التقليدية العاصمية'),
    category: 'dessert',
    servingSizeG: 45,
    servingLabel: lt('1 tartlet (45 g)', '1 tartelette (45 g)', 'حبة دزيريات (45 غ)'),
    description: lt(
      'Ornate hand-pinched thin dough cups filled with lemon-scented almond frangipane, baked and lightly bathed in fragrant sugar-honey syrup.',
      'Fines coques de pâte pincées à la main, garnies de farce d’amandes au citron, cuites au four et trempées dans un sirop parfumé.',
      'قوالب عجين رقيقة مزينة يدوياً محشوة بعقدة اللوز والليمون، مخبوزة ومعسلة.'
    ),
    keyIngredients: lt('Ground almonds, eggs, sugar, lemon zest, wheat flour, butter/smen, honey syrup', 'Amandes moulues, œufs, sucre, zeste de citron, farine, beurre, sirop de miel', 'لوز، بيض، سكر، مبشور الليمون، فرينة، زبدة، شربات العسل'),
    cookingMethod: lt('Oven baking + brief warm syrup dip', 'Cuisson au four et bain court de sirop', 'خبز في الفرن ثم تغطيس سريع في الشربات'),
    per100g: {
      energyKcal: 404,
      proteinG: 11.4,
      carbsG: 44.2,
      fiberG: 4.1,
      sugarG: 31.8,
      totalFatG: 20.6,
      saturatedFatG: 3.1,
      sodiumMg: 62,
      potassiumMg: 315,
      phosphorusMg: 198,
      calciumMg: 108,
      ironMg: 1.6,
      vitaminCMg: 0.4,
    },
    glycemicContext: lt(
      'Almond-dense filling buffers absorption modestly, but syrup glaze contributes quick sugars (~14 g sugar per 45 g tartlet).',
      'La farce riche en amandes freine l’absorption mais le sirop apporte ~14 g de sucres par pièce.',
      'عقدة اللوز تخفف الامتصاص قليلاً لكن الشربات تضيف نحو 14 غ سكر في الحبة.'
    ),
    conditionNotes: sweetPastryNotes(
      'One 45 g tartlet carries ~20 g carbs; savor half or one single piece after meals.',
      'Almond base brings substantial potassium (315 mg/100 g) and phosphorus (198 mg/100 g) — caution in CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA almonds, egg, flour, butter, honey syrup)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'rfis-tounsi',
    name: lt('Rfis Tounsi / Rfis Tmar (Semolina, Date Paste & Smen Confection)', 'Rfis Tounsi / Rfis aux Dattes', 'الرفيس التونسي / رفيس التمر'),
    alternativeNames: ['Rfis Tounsi', 'Rfis tmar', 'Rfis el ghars', 'رفيس بالتمر', 'رفيس تونسي'],
    region: lt('Eastern & Saharan Provinces (Biskra, El Oued, Tébessa, Constantine)', 'Est & Sud Algérien', 'الشرق والجنوب الجزائري'),
    category: 'dessert',
    servingSizeG: 50,
    servingLabel: lt('1 diamond/ball (50 g)', '1 part (50 g)', 'قطعة (50 غ)'),
    description: lt(
      'Warm roasted medium semolina kneaded directly into spiced ghars date paste and butter/smen until cohesive and rich — traditionally unbaked after roasting.',
      'Semoule torréfiée chaude pétrie directement avec pâte de dattes ghars et beurre/smen jusqu’à obtenir une pâte fondante.',
      'سميد متوسط محمص يُعجن ساخناً مع عجينة التمر الغرس والسمن أو الزبدة حتى يتجانس.'
    ),
    keyIngredients: lt('Toasted durum semolina, ghars date paste, butter/smen, optional crushed nuts or halva', 'Semoule torréfiée, pâte de dattes ghars, beurre/smen', 'سميد محمص، غرس التمر، زبدة أو سمن'),
    cookingMethod: lt('Dry pan-toasting of semolina + warm hand kneading', 'Torréfaction à sec de la semoule + pétrissage à chaud', 'تحميص السميد جافاً ثم العجن مع الغرس'),
    per100g: {
      energyKcal: 392,
      proteinG: 5.4,
      carbsG: 58.6,
      fiberG: 4.5,
      sugarG: 32.8,
      totalFatG: 14.8,
      saturatedFatG: 8.6,
      sodiumMg: 54,
      potassiumMg: 368,
      phosphorusMg: 78,
      calciumMg: 32,
      ironMg: 1.2,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'Concentrated dates + toasted semolina + butter provide high energy and concentrated natural fructose/glucose.',
      'Forte concentration énergétique et glucidique (dattes + semoule torréfiée + beurre).',
      'تركيز عالٍ من طاقة وسكريات التمر والسميد والزبدة.'
    ),
    conditionNotes: sweetPastryNotes(
      '50 g bite delivers ~29 g carbs (~16.4 g sugars); keep portions small (25–40 g).',
      'Smen/butter gives 8.6 g saturated fat/100 g and dates raise potassium (368 mg/100 g) — caution in hyperlipidemia and CKD.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, dates, butter)',
    dataOrigin: 'ingredient_calculated',
  }),

  makeDish({
    id: 'rfis-constantinois',
    name: lt('Rfis Constantinois (Steamed Semolina Crumble with Honey & Walnuts)', 'Rfis Constantinois', 'الرفيس القسنطيني'),
    alternativeNames: ['Rfis constantinois', 'Rfis bel asel', 'رفيس قسنطيني'],
    region: lt('Constantine & Northeastern Algeria', 'Constantine & Nord-Est Algérien', 'قسنطينة والشرق الجزائري'),
    category: 'dessert',
    servingSizeG: 110,
    servingLabel: lt('1 small festive bowl (110 g)', '1 petit bol (110 g)', 'صحن صغير (110 غ)'),
    description: lt(
      'Traditional Constantine ceremonial sweet of baked crumbled semolina cake steamed with milk/orange-blossom water, toasted walnuts/almonds, butter, and honey.',
      'Spécialité de Constantine : galette de semoule émiettée et passée à la vapeur avec eau de fleur d’oranger, lait, noix/amandes, beurre et miel.',
      'حلوى قسنطينية تقليدية من خبز السميد المفتت والمفوّر مع ماء الزهر والحليب والزبدة والعسل والجوز واللوز.'
    ),
    keyIngredients: lt('Coarse durum semolina, butter, milk, honey, toasted walnuts, almonds, orange blossom water', 'Grosse semoule, beurre, lait, miel, noix, amandes, fleur d’oranger', 'سميد خشن، زبدة، حليب، عسل، جوز، لوز، ماء الزهر'),
    cookingMethod: lt('Baking, crumbling, double steaming, and glazing', 'Cuisson, émiettage, vapeur et arrosage au miel', 'خبز ثم تفتيت وتفوير وتشريب بالزبدة والعسل'),
    per100g: {
      energyKcal: 364,
      proteinG: 7.1,
      carbsG: 46.2,
      fiberG: 2.3,
      sugarG: 21.8,
      totalFatG: 16.4,
      saturatedFatG: 7.8,
      sodiumMg: 115,
      potassiumMg: 162,
      phosphorusMg: 108,
      calciumMg: 46,
      ironMg: 1.0,
      vitaminCMg: 0.2,
    },
    glycemicContext: lt(
      'Calorically rich steamed crumbles with butter and honey (~400 kcal per 110 g bowl).',
      'Préparation riche en énergie, beurre et miel (~400 kcal pour 110 g).',
      'غني بالسعرات والزبدة والعسل (~400 سعرة في 110 غ).'
    ),
    conditionNotes: sweetPastryNotes(
      '110 g bowl supplies ~51 g carbs (~24 g honey/milk sugars); reduce honey drizzle to moderate glycemic load.',
      'High saturated fat (7.8 g/100 g) from butter; walnuts add polyunsaturated fats if portioned carefully.'
    ),
    dataSource: 'Ingredient-calculated (USDA semolina, butter, honey, walnuts, milk)',
    dataOrigin: 'ingredient_calculated',
  }),
];
