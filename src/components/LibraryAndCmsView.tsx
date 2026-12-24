import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { INITIAL_ARTICLES } from '../data/articlesCms';
import { SCIENTIFIC_LIBRARY } from '../data/scientificLibrary';
import { useAuth } from '../contexts/AuthContext';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  DISEASE_GUIDE_IDS,
  DISEASE_GUIDE_LABELS,
  type DiseaseGuideId,
} from '../types/diseaseGuides';
import {
  ArticleCategory,
  EducationalArticle,
  EvidenceTier,
  Language,
  ResearchType,
} from '../types/nutrition';
import { estimateArticleReadTimeMin, formatArticleReadTime } from '../utils/articleReadTime';
import { buildHashForRoute, getArticleSlug, matchesArticleSlug } from '../utils/routing';
import { loadCustomArticles, saveCustomArticles } from '../utils/storage';

interface LibraryAndCmsViewProps {
  lang: Language;
  initialSubMode?: 'library' | 'cms';
  selectedArticleSlug?: string;
  onSelectArticle?: (slug: string | undefined) => void;
  onChangeSubMode?: (mode: 'library' | 'cms') => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function LibraryAndCmsView({
  lang,
  initialSubMode = 'library',
  selectedArticleSlug,
  onSelectArticle,
  onChangeSubMode,
  onNotify,
}: LibraryAndCmsViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const { user } = useAuth();
  const isAdmin = Boolean(user && user.app_metadata?.role === 'admin');
  const [subMode, setSubMode] = useState<'library' | 'cms'>(initialSubMode);

  useEffect(() => {
    setSubMode(initialSubMode);
  }, [initialSubMode]);

  const switchSubMode = (mode: 'library' | 'cms') => {
    setSubMode(mode);
    onChangeSubMode?.(mode);
  };

  // Scientific Library Filters
  const [libQuery, setLibQuery] = useState('');
  const [diseaseFilter, setDiseaseFilter] = useState<DiseaseGuideId | 'all'>('all');
  const [nutrientFilter, setNutrientFilter] = useState<string>('all');
  const [researchTypeFilter, setResearchTypeFilter] = useState<ResearchType | 'all'>('all');
  const [yearSort, setYearSort] = useState<'newest' | 'oldest'>('newest');

  const allNutrients = useMemo(() => {
    const set = new Set<string>();
    SCIENTIFIC_LIBRARY.forEach((r) => r.nutrients.forEach((n) => set.add(n)));
    return Array.from(set).sort();
  }, []);

  const filteredRefs = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    return SCIENTIFIC_LIBRARY.filter((ref) => {
      if (diseaseFilter !== 'all' && !ref.diseases.includes(diseaseFilter)) return false;
      if (nutrientFilter !== 'all' && !ref.nutrients.includes(nutrientFilter)) return false;
      if (researchTypeFilter !== 'all' && ref.researchType !== researchTypeFilter) return false;
      if (q) {
        const hay = [
          ref.title,
          ref.organization,
          ref.authors,
          ref.journalOrSeries,
          pickText(ref.clinicalTopic, lang),
          pickText(ref.summary, lang),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) =>
      yearSort === 'newest' ? b.publicationYear - a.publicationYear : a.publicationYear - b.publicationYear
    );
  }, [libQuery, diseaseFilter, nutrientFilter, researchTypeFilter, yearSort, lang]);

  // Educational Content & Articles CMS State
  const [customArticles, setCustomArticles] = useState<EducationalArticle[]>(() => loadCustomArticles());
  const allArticles = useMemo(() => [...customArticles, ...INITIAL_ARTICLES], [customArticles]);
  const [categoryFilter, setCategoryFilter] = useState<ArticleCategory | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<EvidenceTier | 'all'>('all');
  const [localArticleSlug, setLocalArticleSlug] = useState<string | undefined>(selectedArticleSlug);
  const currentArticleSlug = onSelectArticle ? selectedArticleSlug : localArticleSlug;

  const selectArticleSlug = (slug: string | undefined) => {
    if (onSelectArticle) {
      onSelectArticle(slug);
    } else {
      setLocalArticleSlug(slug);
    }
  };

  // CMS Editor Form State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formCategory, setFormCategory] = useState<ArticleCategory>('student_lesson');
  const [formTier, setFormTier] = useState<EvidenceTier>('educational_content');
  const [formAuthor, setFormAuthor] = useState('');
  const [formStatus, setFormStatus] = useState<'published' | 'draft'>('published');
  const [formSummary, setFormSummary] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin && editorOpen) {
      setEditorOpen(false);
    }
  }, [isAdmin, editorOpen]);

  const visibleArticles = useMemo(() => {
    return allArticles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (tierFilter !== 'all' && a.evidenceTier !== tierFilter) return false;
      return true;
    });
  }, [allArticles, categoryFilter, tierFilter]);

  const activeArticle = useMemo(() => {
    if (!currentArticleSlug) return null;
    return allArticles.find((a) => matchesArticleSlug(a.id, currentArticleSlug)) ?? null;
  }, [allArticles, currentArticleSlug]);

  const tierLabel = (tier: EvidenceTier) => {
    if (tier === 'scientific_evidence') return t.scientificEvidenceLabel;
    if (tier === 'educational_content') return t.educationalContentLabel;
    return t.editorialPerspectiveLabel;
  };

  const categoryLabel = (cat: ArticleCategory) => {
    const map: Record<ArticleCategory, Record<Language, string>> = {
      scientific_article: { en: 'Scientific Article', fr: 'Article Scientifique', ar: 'مقال علمي' },
      beginner_guide: { en: 'Beginner Guide', fr: 'Guide Débutant', ar: 'دليل للمبتدئين' },
      student_lesson: { en: 'Student Lesson', fr: 'Cours Étudiant', ar: 'درس للطلبة' },
      clinical_note: { en: 'Clinical Note', fr: 'Note Clinique', ar: 'مذكرة سريرية' },
    };
    return map[cat][lang];
  };

  const openNewEditor = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setFormTitle('');
    setFormTopic('');
    setFormCategory('student_lesson');
    setFormTier('educational_content');
    setFormAuthor('');
    setFormStatus('published');
    setFormSummary('');
    setFormBody('');
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditArticle = (art: EducationalArticle) => {
    if (!isAdmin) return;
    setEditingId(art.id);
    setFormTitle(pickText(art.title, lang));
    setFormTopic(pickText(art.topic, lang));
    setFormCategory(art.category);
    setFormTier(art.evidenceTier);
    setFormAuthor(art.author);
    setFormStatus(art.status);
    setFormSummary(pickText(art.summary, lang));
    setFormBody(pickText(art.body, lang));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSaveArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!formTitle.trim() || !formSummary.trim() || !formBody.trim()) {
      setFormError(
        tr(
          'Title, summary, and article body are required.',
          'Le titre, le résumé et le corps de l’article sont obligatoires.',
          'يرجى تعبئة العنوان والملخص ونص المقال.'
        )
      );
      return;
    }

    const localizedTitle = { en: formTitle.trim(), fr: formTitle.trim(), ar: formTitle.trim() };
    const localizedTopic = {
      en: formTopic.trim() || 'Clinical Nutrition',
      fr: formTopic.trim() || 'Nutrition Clinique',
      ar: formTopic.trim() || 'التغذية السريرية',
    };
    const localizedSummary = { en: formSummary.trim(), fr: formSummary.trim(), ar: formSummary.trim() };
    const localizedBody = { en: formBody.trim(), fr: formBody.trim(), ar: formBody.trim() };
    const readTimeMin = estimateArticleReadTimeMin(formBody);

    if (editingId && editingId.startsWith('custom-')) {
      const next = customArticles.map((a) =>
        a.id === editingId
          ? {
              ...a,
              title: localizedTitle,
              topic: localizedTopic,
              category: formCategory,
              evidenceTier: formTier,
              author:
                formAuthor.trim() ||
                tr('Editorial Contributor', 'Contributeur éditorial', 'مساهم تحريري'),
              status: formStatus,
              summary: localizedSummary,
              body: localizedBody,
              readTimeMin,
            }
          : a
      );
      setCustomArticles(next);
      saveCustomArticles(next);
      selectArticleSlug(getArticleSlug(editingId));
      onNotify?.('success', formTitle.trim());
    } else {
      const newId = `custom-${Date.now()}`;
      const created: EducationalArticle = {
        id: newId,
        title: localizedTitle,
        topic: localizedTopic,
        category: formCategory,
        evidenceTier: formTier,
        author:
          formAuthor.trim() ||
          tr('Editorial Contributor', 'Contributeur éditorial', 'مساهم تحريري'),
        publishedDate: new Date().toISOString().slice(0, 10),
        readTimeMin,
        status: formStatus,
        summary: localizedSummary,
        body: localizedBody,
        isCustom: true,
      };
      const next = [created, ...customArticles];
      setCustomArticles(next);
      saveCustomArticles(next);
      selectArticleSlug(getArticleSlug(newId));
      onNotify?.('success', formTitle.trim());
    }
    setEditorOpen(false);
  };

  const handleDeleteCustomArticle = (id: string) => {
    if (!isAdmin) return;
    const next = customArticles.filter((a) => a.id !== id);
    setCustomArticles(next);
    saveCustomArticles(next);
    if (currentArticleSlug && matchesArticleSlug(id, currentArticleSlug)) {
      selectArticleSlug(undefined);
    }
    onNotify?.('info', tr('Custom article deleted.', 'Article supprimé.', 'تم حذف المقال.'));
  };

  return (
    <div className="space-y-8">
      {/* Header + Sub-mode Switcher */}
      <div className="flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--mz-ink-strong)]">
            {subMode === 'library'
              ? lang === 'ar'
                ? 'المكتبة العلمية'
                : lang === 'fr'
                ? 'Bibliothèque Scientifique & Références'
                : 'Scientific Resource Center'
              : lang === 'ar'
              ? 'المقالات والدروس'
              : lang === 'fr'
              ? 'Articles & Leçons'
              : 'Articles & Lessons'}
          </h1>
          <p className="mt-1 text-sm text-[var(--mz-muted)]">
            {subMode === 'library'
              ? tr(
                  'Traceable institutional sources (WHO, FAO/INFOODS, KDIGO, ADA, EFSA, ESPEN, USDA FDC), explicitly distinguishing scientific evidence from educational synthesis and editorial perspectives.',
                  'Sources institutionnelles traçables (OMS, FAO/INFOODS, KDIGO, ADA, EFSA, ESPEN, USDA FDC), distinguant explicitement les preuves scientifiques, la synthèse éducative et le point de vue éditorial.',
                  'مصادر دولية مرجعية (WHO, FAO/INFOODS, KDIGO, ADA, EFSA, ESPEN, USDA) مع التفريق الصريح بين الدليل العلمي والمحتوى التعليمي والرأي التحريري.'
                )
              : lang === 'ar'
              ? 'دروس تغذية قصيرة وعملية.'
              : lang === 'fr'
              ? 'Leçons de nutrition courtes et pratiques.'
              : 'Short, practical nutrition lessons.'}
          </p>
        </div>

        <div className="inline-flex self-start rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] p-0.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'library'}
            onClick={() => switchSubMode('library')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
              subMode === 'library' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {lang === 'ar' ? 'المكتبة العلمية' : lang === 'fr' ? 'Bibliothèque' : 'Scientific Library'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'cms'}
            onClick={() => switchSubMode('cms')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
              subMode === 'cms' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {lang === 'ar' ? 'المقالات' : 'Articles'}
          </button>
        </div>
      </div>

      {/* Evidence Classification Legend */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-accent-soft)] p-5 md:grid-cols-3">
        <div>
          <h2 className="text-xs font-semibold text-[var(--mz-primary)]">{t.scientificEvidenceLabel}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Peer-reviewed consensus guidelines, reference intake panels, and analytical food composition standards.',
              'Recommandations de consensus évaluées par les pairs, valeurs de référence et normes analytiques de composition.',
              'إرشادات سريرية محكمة ومعايير مخبرية صادرة عن منظمات صحية وعلمية معتمدة.'
            )}
          </p>
        </div>
        <div>
          <h2 className="text-xs font-semibold text-[var(--mz-info-text)]">{t.educationalContentLabel}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Structured student lessons and clinical training explanations translating equations into kitchen practice.',
              'Cours structurés et explications pratiques traduisant les équations nutritionnelles en cuisine.',
              'دروس وتطبيقات تعليمية مبسطة للطلبة والممارسين لتفسير القيم الغذائية وطرق الطهي.'
            )}
          </p>
        </div>
        <div>
          <h2 className="text-xs font-semibold text-[var(--mz-accent-text)]">{t.editorialPerspectiveLabel}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Culinary-cultural dietary commentary on structuring traditional meals; explicitly distinct from clinical trials.',
              'Commentaire culinaire et culturel sur l’équilibre des repas traditionnels, distinct des essais cliniques.',
              'تأملات تغذوية وثقافية حول تنسيق المائدة الجزائرية دون فرض قواعد مطلقة.'
            )}
          </p>
        </div>
      </section>

      {/* SUB-MODE 1: SCIENTIFIC LIBRARY */}
      {subMode === 'library' && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 gap-4 mz-card p-5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="lib-search" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Search References', 'Rechercher', 'بحث في المراجع')}
              </label>
              <input
                id="lib-search"
                type="text"
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder={tr('WHO, KDIGO, Sodium…', 'OMS, KDIGO, Sodium…', 'WHO، KDIGO، صوديوم…')}
                className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="lib-disease" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Disease / Condition', 'Pathologie', 'الحالة المرضية')}
              </label>
              <select
                id="lib-disease"
                value={diseaseFilter}
                onChange={(e) => setDiseaseFilter(e.target.value as DiseaseGuideId | 'all')}
                className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              >
                <option value="all">{tr('All Conditions', 'Toutes les pathologies', 'كل الحالات الصحية')}</option>
                {DISEASE_GUIDE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {DISEASE_GUIDE_LABELS[id][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lib-nutrient" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Nutrient', 'Nutriment', 'العنصر الغذائي')}
              </label>
              <select
                id="lib-nutrient"
                value={nutrientFilter}
                onChange={(e) => setNutrientFilter(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              >
                <option value="all">{tr('All Nutrients', 'Tous les nutriments', 'كل العناصر')}</option>
                {allNutrients.map((n) => {
                  const nutrientLabels: Record<string, { fr: string; ar: string }> = {
                    Carbohydrates: { fr: 'Glucides', ar: 'الكربوهيدرات' },
                    Energy: { fr: 'Énergie', ar: 'الطاقة' },
                    Fat: { fr: 'Lipides', ar: 'الدهون' },
                    Fiber: { fr: 'Fibres', ar: 'الألياف' },
                    Phosphorus: { fr: 'Phosphore', ar: 'الفوسفور' },
                    Potassium: { fr: 'Potassium', ar: 'البوتاسيوم' },
                    Protein: { fr: 'Protéines', ar: 'البروتين' },
                    'Saturated Fat': { fr: 'Acides gras saturés', ar: 'الدهون المشبعة' },
                    Sodium: { fr: 'Sodium', ar: 'الصوديوم' },
                    Sugar: { fr: 'Sucres', ar: 'السكريات' },
                    Water: { fr: 'Eau', ar: 'الماء' },
                  };
                  const label = lang === 'en' ? n : nutrientLabels[n]?.[lang] ?? n;
                  return (
                    <option key={n} value={n}>{label}</option>
                  );
                })}
              </select>
            </div>

            <div>
              <label htmlFor="lib-type" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Research Type', 'Type de source', 'نوع البحث')}
              </label>
              <select
                id="lib-type"
                value={researchTypeFilter}
                onChange={(e) => setResearchTypeFilter(e.target.value as ResearchType | 'all')}
                className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              >
                <option value="all">{tr('All Types', 'Tous les types', 'كل الأنواع')}</option>
                <option value="clinical_guideline">{tr('Clinical Guideline', 'Recommandation clinique', 'إرشاد سريري')}</option>
                <option value="food_composition_standard">{tr('Food Composition Standard', 'Table de composition', 'معيار تركيب الأغذية')}</option>
                <option value="reference_values">{tr('Dietary Reference Values', 'Valeurs de référence', 'قيم مرجعية غذائية')}</option>
                <option value="consensus_report">{tr('Consensus Report', 'Rapport de consensus', 'تقرير إجماع علمي')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="lib-sort" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Publication Date', 'Date de publication', 'تاريخ النشر')}
              </label>
              <select
                id="lib-sort"
                value={yearSort}
                onChange={(e) => setYearSort(e.target.value as 'newest' | 'oldest')}
                className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              >
                <option value="newest">{tr('Newest First', 'Plus récentes', 'الأحدث أولاً')}</option>
                <option value="oldest">{tr('Oldest First', 'Plus anciennes', 'الأقدم أولاً')}</option>
              </select>
            </div>
          </section>

          <div className="space-y-4">
            {filteredRefs.map((ref) => {
              const detailsParts = [
                ref.volume ? (ref.volume.startsWith('e') ? ref.volume : `Vol. ${ref.volume}`) : null,
                ref.issue ? `Issue ${ref.issue}` : null,
                ref.pages ? (ref.pages.includes('pp.') ? ref.pages : `pp. ${ref.pages}`) : null,
                ref.isbn ? `ISBN ${ref.isbn}` : null,
              ].filter(Boolean);
              const doiUrl = ref.doi ? `https://doi.org/${ref.doi}` : null;
              return (
                <article key={ref.id} data-testid={`library-card-${ref.id}`} className="mz-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--mz-primary)]">{tierLabel(ref.evidenceTier)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ref.organization}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ref.publicationYear}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ref.journalOrSeries}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {ref.citationDetailsPending && (
                        <span
                          data-testid={`library-citation-pending-${ref.id}`}
                          className="inline-flex rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mz-mod-text)]"
                        >
                          {tr(
                            'Citation details pending',
                            'Détails de citation en attente',
                            'تفاصيل الاقتباس قيد الاستكمال'
                          )}
                        </span>
                      )}
                      {ref.officialUrl && (
                        <a
                          data-testid={`library-source-link-${ref.id}`}
                          href={ref.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--mz-info-text)] hover:underline"
                        >
                          <span>{tr('Official Source', 'Source officielle', 'المصدر الرسمي')}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  <h2 className="mt-2 font-display text-xl font-semibold text-[var(--mz-ink-strong)]">{ref.title}</h2>
                  <p className="mt-1 text-xs text-[var(--mz-muted)]">
                    {ref.authors} · {pickText(ref.population, lang)} · {pickText(ref.clinicalTopic, lang)}
                  </p>

                  <div
                    data-testid={`library-citation-${ref.id}`}
                    className="mt-3 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--mz-ink-strong)]"
                  >
                    <p className="font-semibold text-[var(--mz-muted)]">
                      {tr('Citation', 'Citation', 'الاقتباس')}
                    </p>
                    <p dir="ltr" className="mt-0.5 text-left">
                      {ref.authors} ({ref.publicationYear}). <span className="italic">{ref.title}</span>.{' '}
                      {ref.organization}. {ref.journalOrSeries}
                      {detailsParts.length > 0 ? `, ${detailsParts.join(', ')}` : ''}.
                      {ref.doi && doiUrl && (
                        <>
                          {' '}
                          DOI:{' '}
                          <a
                            href={doiUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[var(--mz-info-text)] hover:underline"
                          >
                            {ref.doi}
                          </a>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--mz-border)] pt-4 text-sm leading-relaxed text-[var(--mz-muted)] md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--mz-ink-strong)]">
                        {tr('Summary', 'Résumé', 'الملخص')}
                      </h3>
                      <p className="mt-1">{pickText(ref.summary, lang)}</p>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--mz-ink-strong)]">
                        {tr('Scientific Relevance', 'Pertinence scientifique', 'الأهمية العلمية في المنصة')}
                      </h3>
                      <p className="mt-1">{pickText(ref.scientificRelevance, lang)}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-MODE 2: ARTICLES & EDUCATIONAL CONTENT CMS */}
      {subMode === 'cms' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'scientific_article', 'beginner_guide', 'student_lesson', 'clinical_note'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-[var(--mz-btn-primary)] text-white'
                        : 'border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:bg-[var(--mz-surface-hover)]'
                    }`}
                  >
                      {cat === 'all' ? tr('All Content', 'Tous les contenus', 'كل الأنواع') : categoryLabel(cat)}
                  </button>
                )
              )}

              <select
                aria-label={tr(
                  'Filter by evidence tier',
                  'Filtrer par niveau de preuve',
                  'تصفية حسب مستوى الدليل'
                )}
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as EvidenceTier | 'all')}
                className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-medium"
              >
                <option value="all">{tr('All Evidence Tiers', 'Tous les niveaux', 'كل مستويات الأدلة')}</option>
                <option value="scientific_evidence">{t.scientificEvidenceLabel}</option>
                <option value="educational_content">{t.educationalContentLabel}</option>
                <option value="editorial_perspective">{t.editorialPerspectiveLabel}</option>
              </select>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={openNewEditor}
                className="rounded-md bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
              >
                {tr('+ New Article / Lesson', '+ Nouvel article / cours', '+ إنشاء مقال أو درس جديد')}
              </button>
            )}
          </div>

          {isAdmin && editorOpen && (
            <form
              onSubmit={handleSaveArticle}
              className="rounded-xl border border-[var(--mz-primary-border)] bg-[var(--mz-surface)] p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--mz-border)] pb-3">
                <h2 className="font-display text-xl font-semibold text-[var(--mz-ink-strong)]">
                  {editingId
                    ? tr('Edit Content Entry', 'Modifier le contenu', 'تعديل المحتوى')
                    : tr('Create Educational Content', 'Créer un contenu éducatif', 'إنشاء محتوى تعليمي')}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="text-xs font-semibold text-[var(--mz-muted)] hover:underline"
                >
                  {tr('Cancel', 'Annuler', 'إلغاء')}
                </button>
              </div>

              {formError && (
                <div role="alert" className="rounded border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cms-title" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Title', 'Titre', 'العنوان')}
                  </label>
                  <input
                    id="cms-title"
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cms-topic" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Topic', 'Thème', 'الموضوع')}
                  </label>
                  <input
                    id="cms-topic"
                    type="text"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    placeholder={tr('e.g., Hypertension Dietary Pattern', 'ex. Régime et hypertension', 'مثال: التغذية وضغط الدم')}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cms-cat" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Content Type', 'Type de contenu', 'نوع المحتوى')}
                  </label>
                  <select
                    id="cms-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ArticleCategory)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    <option value="scientific_article">{categoryLabel('scientific_article')}</option>
                    <option value="beginner_guide">{categoryLabel('beginner_guide')}</option>
                    <option value="student_lesson">{categoryLabel('student_lesson')}</option>
                    <option value="clinical_note">{categoryLabel('clinical_note')}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cms-tier" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Classification', 'Classification', 'التصنيف العلمي')}
                  </label>
                  <select
                    id="cms-tier"
                    value={formTier}
                    onChange={(e) => setFormTier(e.target.value as EvidenceTier)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    <option value="scientific_evidence">{t.scientificEvidenceLabel}</option>
                    <option value="educational_content">{t.educationalContentLabel}</option>
                    <option value="editorial_perspective">{t.editorialPerspectiveLabel}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cms-author" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Author', 'Auteur', 'المؤلف')}
                  </label>
                  <input
                    id="cms-author"
                    type="text"
                    value={formAuthor}
                    onChange={(e) => setFormAuthor(e.target.value)}
                    placeholder={tr('Dr. / Nutrition Student / Author', 'Dr / Étudiant / Auteur', 'أخصائي تغذية / طالب / باحث')}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cms-status" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {tr('Status', 'Statut', 'الحالة')}
                  </label>
                  <select
                    id="cms-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'published' | 'draft')}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    <option value="published">{tr('Published', 'Publié', 'منشور')}</option>
                    <option value="draft">{tr('Draft', 'Brouillon', 'مسودة')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cms-summary" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Executive Summary', 'Résumé', 'الملخص التنفيذي')}
                </label>
                <input
                  id="cms-summary"
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cms-body" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Full Text', 'Texte complet', 'النص الكامل')}
                </label>
                <textarea
                  id="cms-body"
                  rows={5}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="rounded-md bg-[var(--mz-btn-primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                >
                  {tr('Save Content Entry', 'Enregistrer', 'حفظ المحتوى')}
                </button>
              </div>
            </form>
          )}

          {/* Article Detail View (#/articles/<slug>) or Article List (#/articles) */}
          {currentArticleSlug ? (
            <div className="space-y-4">
              <button
                type="button"
                data-testid="article-back-button"
                onClick={() => selectArticleSlug(undefined)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5 rtl:scale-x-[-1]" aria-hidden="true" />
                <span>{tr('Back to articles', 'Retour aux articles', 'العودة إلى المقالات')}</span>
              </button>

              <article className="mz-card p-6 lg:p-8">
                {activeArticle ? (
                  <div className="mx-auto max-w-[68ch] space-y-5">
                    <div className="border-b border-[var(--mz-border)] pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
                        <span data-testid="article-detail-read-time">
                          {categoryLabel(activeArticle.category)} · {tierLabel(activeArticle.evidenceTier)} ·{' '}
                          <bdi dir="ltr">{activeArticle.publishedDate}</bdi> ·{' '}
                          {formatArticleReadTime(
                            estimateArticleReadTimeMin(pickText(activeArticle.body, lang)),
                            lang
                          )}
                        </span>
                        <div className="flex items-center gap-2">
                          {isAdmin && activeArticle.isCustom && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditArticle(activeArticle)}
                                className="font-semibold text-[var(--mz-info-text)] hover:underline"
                              >
                                {tr('Edit', 'Modifier', 'تعديل')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomArticle(activeArticle.id)}
                                className="font-semibold text-[var(--mz-high-text)] hover:underline"
                              >
                                {tr('Delete', 'Supprimer', 'حذف')}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <h2 className="mt-2 font-display text-2xl font-semibold leading-snug text-[var(--mz-ink-strong)] sm:text-3xl">
                        {pickText(activeArticle.title, lang)}
                      </h2>
                      <p
                        data-testid="article-byline"
                        className="mt-2 text-xs font-medium text-[var(--mz-ink-strong)]"
                      >
                        {tr(
                          'By MIZANUTRA team · Last updated 23 December 2026',
                          'Par l’équipe MIZANUTRA · Dernière mise à jour : 23 décembre 2026',
                          'بقلم فريق MIZANUTRA · آخر تحديث: 23 ديسمبر 2026'
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--mz-muted)]">
                        {pickText(activeArticle.topic, lang)}
                      </p>
                    </div>

                    <p className="text-base font-medium leading-relaxed text-[var(--mz-muted)]">
                      {pickText(activeArticle.summary, lang)}
                    </p>
                    <div className="whitespace-pre-line text-[15px] leading-[1.8] text-[var(--mz-ink-strong)]">
                      {pickText(activeArticle.body, lang)}
                    </div>

                    <section
                      data-testid="article-references"
                      aria-labelledby="article-references-heading"
                      className="space-y-3 border-t border-[var(--mz-border)] pt-5"
                    >
                      <h3
                        id="article-references-heading"
                        className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]"
                      >
                        {tr('References', 'Références', 'المراجع')}
                      </h3>
                      {activeArticle.references && activeArticle.references.length > 0 ? (
                        <ul className="space-y-2 text-sm text-[var(--mz-muted)]">
                          {activeArticle.references.map((ref) => (
                            <li key={ref.url} className="leading-relaxed">
                              <a
                                href={ref.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-baseline gap-1.5 font-medium text-[var(--mz-info-text)] hover:underline"
                              >
                                <span>
                                  {ref.title} ({ref.organization}, {ref.year})
                                </span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p
                          data-testid="article-references-pending"
                          className="inline-flex rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-mod-text)]"
                        >
                          {tr(
                            'Draft — references pending',
                            'Brouillon — références en attente',
                            'مسودة — المراجع قيد الإضافة'
                          )}
                        </p>
                      )}
                    </section>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--mz-muted)]">
                    {tr('Article not found.', 'Article introuvable.', 'المقال غير موجود.')}
                  </p>
                )}
              </article>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleArticles.map((art) => {
                const slug = getArticleSlug(art.id);
                const href = buildHashForRoute({
                  tab: 'library_cms',
                  librarySubMode: 'cms',
                  articleSlug: slug,
                });
                return (
                  <a
                    key={art.id}
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      selectArticleSlug(slug);
                    }}
                    className="block w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] p-5 text-start transition-colors hover:border-[var(--mz-primary)] hover:bg-[var(--mz-surface-subtle)]/70"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--mz-subtle)]">
                      <span className="font-semibold text-[var(--mz-primary)]">{categoryLabel(art.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tierLabel(art.evidenceTier)}</span>
                      <span aria-hidden="true">·</span>
                      <span data-testid={`article-card-read-time-${slug}`}>
                        {formatArticleReadTime(
                          estimateArticleReadTimeMin(pickText(art.body, lang)),
                          lang
                        )}
                      </span>
                      {art.status === 'draft' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--mz-mod-text)]">{tr('Draft', 'Brouillon', 'مسودة')}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-[var(--mz-ink-strong)]">
                      {pickText(art.title, lang)}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[var(--mz-muted)]">
                      {pickText(art.summary, lang)}
                    </p>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
