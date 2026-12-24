import type { EducationalArticle } from '../types/nutrition.ts';

export const INITIAL_ARTICLES: EducationalArticle[] = [
  {
    id: 'art-raw-vs-cooked',
    title: {
      en: 'Why Confusing Raw and Cooked Weights Distorts Clinical Meal Plans',
      fr: 'Pourquoi Confondre Poids Cru et Poids Cuit Fausse les Plans Alimentaires',
      ar: 'لماذا يؤدي الخلط بين الوزن النيء والمطبوخ إلى أخطاء في التخطيط الغذائي؟',
    },
    category: 'student_lesson',
    evidenceTier: 'educational_content',
    topic: {
      en: 'Food Composition & Moisture Yield Factors',
      fr: 'Composition Alimentaire & Facteurs de Rendement',
      ar: 'تركيب الأغذية وعوامل تغير الرطوبة',
    },
    author: 'MIZANUTRA Curriculum Team',
    publishedDate: '2026-09-14',
    lastUpdated: '2026-12-23',
    readTimeMin: 1,
    status: 'published',
    summary: {
      en: 'A quantitative lesson comparing 100 g dry durum semolina (360 kcal) with 100 g steamed couscous (112 kcal), plus chickpea potassium leaching during soaking and boiling.',
      fr: 'Leçon quantitative comparant 100 g de semoule sèche (360 kcal) à 100 g de couscous vapeur (112 kcal), et le lessivage du potassium lors du trempage.',
      ar: 'درس كمي يقارن 100 غ سميد جاف (360 سعرة) مع 100 غ كسكس مفوّر (112 سعرة)، وتأثير النقع والسلق على بوتاسيوم البقوليات.',
    },
    body: {
      en: 'In Algerian kitchens, staple grains and legumes undergo massive hydration shifts. Dry durum semolina carries 72.8 g of carbohydrate per 100 g, whereas steamed couscous holds ~73% water and drops to 23.2 g carbohydrate per 100 g. Conversely, grilled chicken breast loses ~25% water, concentrating protein from 22.5 g/100 g raw to 31.0 g/100 g cooked. Students and practitioners must always verify whether a food table entry represents as-purchased raw weight or as-consumed cooked weight before calculating macronutrients or renal minerals.',
      fr: 'Dans la cuisine algérienne, céréales et légumineuses subissent d’importantes variations d’hydratation. La semoule sèche contient 72,8 g de glucides pour 100 g, contre 23,2 g une fois cuite à la vapeur (~73 % d’eau). À l’inverse, le blanc de poulet grillé perd ~25 % d’eau, concentrant les protéines de 22,5 g à 31,0 g/100 g. Il faut toujours vérifier l’état cru ou cuit avant tout calcul diététique.',
      ar: 'في المطبخ الجزائري، تتغير رطوبة الحبوب والبقوليات بشكل كبير أثناء الطهي. يحتوي 100 غ من السميد الجاف على 72.8 غ كربوهيدرات، بينما ينخفض في الكسكس المفوّر إلى 23.2 غ لكل 100 غ بسبب امتصاص الماء (\u2066~73%\u2069 رطوبة). وعلى العكس، يفقد صدر الدجاج المشوي \u2066~25%\u2069 من مائه فيرتفع تركيز البروتين من 22.5 غ إلى 31.0 غ لكل 100 غ. لذا يجب دائماً التحقق من حالة الغذاء (نيء أم مطبوخ) قبل حساب المغذيات.',
    },
    references: [
      {
        title: 'FAO/INFOODS Guidelines for Food Matching (Version 1.2)',
        organization: 'FAO/INFOODS',
        year: 2012,
        url: 'https://www.fao.org/infoods/infoods/standards-guidelines/en/',
      },
    ],
  },
  {
    id: 'art-algerian-broth-sodium',
    title: {
      en: 'Managing Sodium in Traditional Algerian Stews Without Losing Flavor',
      fr: 'Maîtriser le Sodium dans les Plats Algériens Sans Perdre en Saveur',
      ar: 'تقليل الصوديوم في المرق والطواجن الجزائرية دون فقدان النكهة',
    },
    category: 'clinical_note',
    evidenceTier: 'scientific_evidence',
    topic: {
      en: 'Hypertension & Cardiovascular Dietary Pattern',
      fr: 'Hypertension & Prévention Cardiovasculaire',
      ar: 'ارتفاع ضغط الدم وصحة القلب',
    },
    author: 'Clinical Nutrition Editorial Desk',
    publishedDate: '2026-10-02',
    lastUpdated: '2026-12-23',
    readTimeMin: 1,
    status: 'published',
    summary: {
      en: 'Practical culinary strategies aligned with WHO <2,000 mg/day sodium guidance: replacing bouillon cubes with spice aromatics, blanching olives, and relying on fresh tomatoes.',
      fr: 'Stratégies culinaires pratiques alignées sur le seuil OMS <2 000 mg/j de sodium : remplacement des cubes de bouillon, blanchiment des olives et tomates fraîches.',
      ar: 'استراتيجيات مطبخية عملية متوافقة مع توصية منظمة الصحة العالمية (\u2066<2000\u2069 ملغ صوديوم/يوم): استبدال مكعبات المرق بالتوابل، وسلق الزيتون، واستعمال الطماطم الطازجة.',
    },
    body: {
      en: 'Across Chorba Frik, Tajine Zitoune, and Chakhchoukha, the dominant sodium drivers are rarely the raw vegetables or meats—they are commercial stock cubes, brined olives, salted tomato concentrates, and early-stage salting during prolonged reduction. Double-blanching green olives in boiling water for Tajine Zitoune substantially lowers surface brine sodium, while building flavor with cinnamon, caraway, garlic, cilantro, and fresh lemon juice allows households to cut added salt without compromising culinary identity.',
      fr: 'Dans la Chorba Frik, le Tajine Zitoune ou la Chakhchoukha, le sodium provient rarement des légumes ou viandes bruts, mais des cubes de bouillon, olives en saumure, concentrés salés et de la réduction des sauces. Un double blanchiment des olives et l’usage généreux de cannelle, carvi, ail, coriandre et citron permettent de réduire nettement le sel sans perdre l’authenticité du plat.',
      ar: 'في الشربة فريك وطاجين الزيتون والشخشوخة، لا يأتي الصوديوم أساساً من الخضار أو اللحم الطازج، بل من مكعبات المرق الجاهزة والزيتون المخلل ومعجون الطماطم المملح وتبخّر المرق. إن غلي الزيتون مرتين مع تغيير الماء، والاعتماد على القرفة والكروية والثوم والقزبر والليمون، يمكّن الأسرة من خفض الملح بشكل ملموس مع الحفاظ على أصالة الطبق.',
    },
    references: [
      {
        title: 'Guideline: Sodium Intake for Adults and Children',
        organization: 'World Health Organization (WHO)',
        year: 2012,
        url: 'https://www.who.int/publications/i/item/9789241504836',
      },
    ],
  },
  {
    id: 'art-ckd-legumes-nuance',
    title: {
      en: 'Potassium and Phosphorus Nuances in Maghrebi Legumes for CKD Education',
      fr: 'Potassium et Phosphore des Légumineuses Maghrébines en Maladie Rénale',
      ar: 'دقائق البوتاسيوم والفوسفور في البقوليات المغاربية لمرضى الكلى',
    },
    category: 'scientific_article',
    evidenceTier: 'scientific_evidence',
    topic: {
      en: 'Chronic Kidney Disease & Bioavailability',
      fr: 'Maladie Rénale Chronique & Biodisponibilité',
      ar: 'أمراض الكلى المزمنة والإتاحة الحيوية للمعادن',
    },
    author: 'Renal Nutrition Working Synthesis',
    publishedDate: '2026-10-20',
    lastUpdated: '2026-12-23',
    readTimeMin: 1,
    status: 'published',
    summary: {
      en: 'Why KDIGO 2024 distinguishes inorganic phosphate additives from plant phytate phosphorus, and how soaking/boiling affects potassium in chickpeas and white beans.',
      fr: 'Pourquoi KDIGO 2024 distingue les additifs phosphatés inorganiques du phosphore végétal, et l’impact du trempage sur le potassium des légumineuses.',
      ar: 'لماذا يميز دليل KDIGO 2024 بين مضافات الفوسفات الصناعية والفوسفور النباتي، وكيف يؤثر النقع والسلق على البوتاسيوم في الحمص واللوبيا.',
    },
    body: {
      en: 'Traditional Algerian staples such as Loubia and Harira rely heavily on white beans, lentils, and chickpeas. While raw dry legumes appear very high in potassium and phosphorus per 100 g, clinical interpretation requires two nuances: first, soaking and discarding cooking water reduces soluble potassium; second, intestinal absorption of plant phytate phosphorus (~20–40%) is markedly lower than inorganic phosphate additives (>90%) found in processed cheeses and commercial deli meats. Individual serum potassium, eGFR, and dietitian monitoring remain decisive.',
      fr: 'Les plats algériens comme la Loubia et la Harira reposent sur les haricots blancs, lentilles et pois chiches. Si les valeurs sèches paraissent très élevées, deux nuances cliniques s’imposent : le trempage et la cuisson à l’eau jetée réduisent le potassium, et le phosphore végétal (phytates) est bien moins absorbé (~20–40 %) que les additifs phosphatés industriels (>90 %). Les bilans sanguins individuels restent déterminants.',
      ar: 'تعتمد أطباق مثل اللوبيا والحريرة على الفاصولياء والعدس والحمص. ورغم ارتفاع أرقام البوتاسيوم والفوسفور في البقوليات الجافة، إلا أن التقييم السريري يراعي أمرين: أولاً أن النقع والتخلص من ماء السلق يخفض البوتاسيوم؛ وثانياً أن امتصاص الفوسفور النباتي (\u206620–40%\u2069) أقل بكثير من مضافات الفوسفات الصناعية (\u2066>90%\u2069) في الأجبان المصنعة. تبقى التحاليل الفردية وتوجيه الطبيب هما الأساس.',
    },
    references: [
      {
        title: 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
        organization: 'KDIGO',
        year: 2024,
        url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
      },
      {
        title: 'Guideline: Potassium Intake for Adults and Children',
        organization: 'World Health Organization (WHO)',
        year: 2012,
        url: 'https://www.who.int/publications/i/item/9789241504829',
      },
    ],
  },
  {
    id: 'art-portion-balance-guide',
    title: {
      en: 'A Beginner’s Guide to Balancing a Traditional Algerian Plate',
      fr: 'Guide Débutant : Équilibrer une Assiette Algérienne Traditionnelle',
      ar: 'دليل المبتدئين لموازنة الصحن الجزائري التقليدي',
    },
    category: 'beginner_guide',
    evidenceTier: 'editorial_perspective',
    topic: {
      en: 'Portion Size & Complete Dietary Pattern',
      fr: 'Taille des Portions & Équilibre Alimentaire Global',
      ar: 'حجم الحصة والنمط الغذائي المتوازن',
    },
    author: 'Mizan Editorial Team',
    publishedDate: '2026-11-05',
    lastUpdated: '2026-12-23',
    readTimeMin: 1,
    status: 'published',
    summary: {
      en: 'An accessible visual approach to dividing couscous, tajines, and soups into balanced vegetable, protein, and grain proportions.',
      fr: 'Une approche visuelle simple pour répartir semoule, légumes et protéines dans le couscous, les tajines et les soupes.',
      ar: 'طريقة عملية بسيطة لتوزيع الكسكس والطاجين والشربة بين الخضار والبروتين والحبوب في الصحن.',
    },
    body: {
      en: 'Traditional Algerian cuisine naturally contains Mediterranean pillars—legumes, aromatic herbs, extra virgin olive oil, and stewed vegetables. Rather than abandoning beloved dishes, editorial nutrition practice focuses on plate architecture: fill half the bowl with zucchini, carrots, turnips, or fresh salad; dedicate a quarter to lean protein or chickpeas; and keep steamed semolina, rechta, or bread to a mindful quarter. Over a week, this pattern honors cultural heritage while supporting steady energy and weight balance.',
      fr: 'La cuisine algérienne repose naturellement sur des piliers méditerranéens : légumineuses, herbes, huile d’olive vierge et légumes mijotés. Plutôt que d’exclure les plats traditionnels, l’équilibre passe par l’assiette : moitié légumes cuits ou crudités, un quart protéines/légumineuses et un quart féculents (semoule, rechta ou pain complet).',
      ar: 'يحمل المطبخ الجزائري ركائز غذائية متميزة مثل البقوليات والأعشاب وزيت الزيتون والخضار المطهوة. وبدلاً من التخلي عن الأطباق التقليدية، يركز التوازن العملي على تقسيم الصحن: نصفه خضار مطهوة أو سلطة، وربعه بروتين أو بقوليات، وربعه نشويات (كسكس، رشتة أو خبز كامل) بكمية مدروسة.',
    },
    references: [],
  },
];
