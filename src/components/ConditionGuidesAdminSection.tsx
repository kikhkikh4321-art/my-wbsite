import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  getGuideItemsForVariant,
  isRelaxationLevelMove,
} from '../data/diseaseGuides';
import { findExpertReviewer } from '../data/reviewers';
import { pickText } from '../i18n/translations';
import {
  type DiseaseFoodGroup,
  type DiseaseGuide,
  type DiseaseGuideApprovalState,
  type DiseaseGuideItem,
  type DiseaseGuideLevel,
  type DiseaseGuideOverride,
  type DiseaseItemConfidence,
} from '../types/diseaseGuides';
import type {
  AdminAuditEntry,
  AuthUser,
  Language,
} from '../types/nutrition';
import {
  addAdminConditionItem,
  deleteAdminConditionItem,
  downloadAdminConditionsCsv,
  fetchAdminConditions,
  importAdminConditionsCsv,
  patchAdminConditionGuide,
  patchAdminConditionItem,
  resolveAdminLegacyConditionOverride,
  reviewAdminConditionGuide,
  verifyAdminConditionSource,
} from '../utils/api';
import { getBlankDiseaseGuideCsvTemplate } from '../utils/diseaseGuideCsv';
import { formatApiError } from '../utils/errorMessages';

interface ConditionGuidesAdminSectionProps {
  lang: Language;
  authToken: string;
  adminUser: AuthUser;
  onSyncPublicConditions: (payload: {
    diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
    diseaseGuideApprovals?: Record<string, DiseaseGuideApprovalState>;
    auditLog?: AdminAuditEntry[];
  }) => void;
}

const FOOD_GROUP_OPTIONS: { id: DiseaseFoodGroup; en: string; fr: string; ar: string }[] = [
  { id: 'grains_breads', en: 'Grains & Breads', fr: 'Céréales & Pains', ar: 'الحبوب والخبز' },
  { id: 'legumes', en: 'Legumes', fr: 'Légumineuses', ar: 'البقوليات' },
  { id: 'vegetables', en: 'Vegetables', fr: 'Légumes', ar: 'الخضروات' },
  { id: 'fruits', en: 'Fruits & Dates', fr: 'Fruits & Dattes', ar: 'الفواكه والتمور' },
  { id: 'proteins', en: 'Proteins & Seafood', fr: 'Protéines & Poissons', ar: 'البروتينات والأسماك' },
  { id: 'dairy', en: 'Dairy & Fermented', fr: 'Produits Laitiers', ar: 'الألبان' },
  { id: 'fats_oils', en: 'Oils & Nuts', fr: 'Huiles & Oléagineux', ar: 'الزيوت والمكسرات' },
  { id: 'beverages', en: 'Beverages', fr: 'Boissons', ar: 'المشروبات' },
  { id: 'spices_condiments', en: 'Herbs & Condiments', fr: 'Herbes & Condiments', ar: 'التوابل والمنكهات' },
  { id: 'sweets_snacks', en: 'Sweets & Snacks', fr: 'Sucreries & Snacks', ar: 'الحلويات والمقرمشات' },
];

export function ConditionGuidesAdminSection({
  lang,
  authToken,
  adminUser,
  onSyncPublicConditions,
}: ConditionGuidesAdminSectionProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [guides, setGuides] = useState<DiseaseGuide[]>([]);
  const [approvals, setApprovals] = useState<Record<string, DiseaseGuideApprovalState>>({});
  const [guideOverrides, setGuideOverrides] = useState<Record<string, DiseaseGuideOverride>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [selectedGuideId, setSelectedGuideId] = useState<string>('type-2-diabetes');
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);

  // Add item state
  const [newLevel, setNewLevel] = useState<DiseaseGuideLevel>('allowed');
  const [newGroup, setNewGroup] = useState<DiseaseFoodGroup>('vegetables');
  const [newLabelEn, setNewLabelEn] = useState('');
  const [newLabelFr, setNewLabelFr] = useState('');
  const [newLabelAr, setNewLabelAr] = useState('');
  const [newReasonEn, setNewReasonEn] = useState('');
  const [newReasonFr, setNewReasonFr] = useState('');
  const [newReasonAr, setNewReasonAr] = useState('');
  const [newFoodId, setNewFoodId] = useState('');
  const [newDishId, setNewDishId] = useState('');
  const [newPortionEn, setNewPortionEn] = useState('');
  const [newConfidence, setNewConfidence] = useState<DiseaseItemConfidence>('standard');

  // Pending level move needing justification
  const [movePrompt, setMovePrompt] = useState<{
    item: DiseaseGuideItem;
    targetLevel: DiseaseGuideLevel;
    justification: string;
  } | null>(null);

  // Guide summary / Ramadan / doctor edits
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryFr, setSummaryFr] = useState('');
  const [summaryAr, setSummaryAr] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');

  // CSV import state
  const [csvText, setCsvText] = useState('');
  const [csvJustification, setCsvJustification] = useState('');
  const [csvReport, setCsvReport] = useState<{
    importedCount: number;
    updatedCount: number;
    skippedRelaxations: number;
    errors: string[];
  } | null>(null);

  const linkedReviewer = findExpertReviewer(adminUser.reviewerId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAdminConditions(authToken)
      .then((res) => {
        if (!active) return;
        setGuides(res.guides);
        setApprovals(res.diseaseGuideApprovals);
        setGuideOverrides(res.diseaseGuideOverrides);
        if (res.guides.length > 0) {
          setSelectedGuideId((prev) =>
            res.guides.some((g) => g.id === prev) ? prev : res.guides[0].id
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        setFeedback({
          tone: 'error',
          text: formatApiError(err, lang),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authToken, lang]);

  const activeGuide = useMemo(
    () => guides.find((g) => g.id === selectedGuideId) ?? guides[0],
    [guides, selectedGuideId]
  );

  useEffect(() => {
    if (!activeGuide) return;
    if (activeGuide.variants && activeGuide.variants.length > 0) {
      setSelectedVariantId((prev) =>
        prev && activeGuide.variants!.some((v) => v.id === prev)
          ? prev
          : activeGuide.variants![0].id
      );
    } else {
      setSelectedVariantId(undefined);
    }
    setSummaryEn(activeGuide.summary.en);
    setSummaryFr(activeGuide.summary.fr);
    setSummaryAr(activeGuide.summary.ar);
    setMovePrompt(null);
  }, [activeGuide]);

  const variantLists = useMemo(() => {
    if (!activeGuide) {
      return { activeVariantId: undefined, allowed: [], moderate: [], avoid: [] };
    }
    return getGuideItemsForVariant(activeGuide, selectedVariantId);
  }, [activeGuide, selectedVariantId]);

  const handleMoveItem = async (
    item: DiseaseGuideItem,
    targetLevel: DiseaseGuideLevel,
    justification?: string
  ) => {
    if (!activeGuide || item.level === targetLevel) return;
    if (isRelaxationLevelMove(item.level, targetLevel) && !justification) {
      setMovePrompt({ item, targetLevel, justification: '' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await patchAdminConditionItem(authToken, activeGuide.id, item.id, {
        variantId: variantLists.activeVariantId,
        level: targetLevel,
        ...(justification ? { justification } : {}),
      });
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setMovePrompt(null);
      setFeedback({
        tone: 'success',
        text: tr(
          `Moved "${pickText(item.label, lang)}" to ${targetLevel}.`,
          `« ${pickText(item.label, lang)} » déplacé vers ${targetLevel}.`,
          `تم نقل «${pickText(item.label, lang)}» إلى ${targetLevel}.`
        ),
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: formatApiError(err, lang),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleArchiveItem = async (item: DiseaseGuideItem) => {
    if (!activeGuide) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteAdminConditionItem(
        authToken,
        activeGuide.id,
        item.id,
        variantLists.activeVariantId
      );
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setFeedback({
        tone: 'success',
        text: tr('Food entry archived.', 'Aliment archivé.', 'تمت أرشفة العنصر الغذائي.'),
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGuide) return;
    if (!newLabelEn.trim() || !newReasonEn.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const label = {
        en: newLabelEn.trim(),
        fr: newLabelFr.trim() || newLabelEn.trim(),
        ar: newLabelAr.trim() || newLabelEn.trim(),
      };
      const reason = {
        en: newReasonEn.trim(),
        fr: newReasonFr.trim() || newReasonEn.trim(),
        ar: newReasonAr.trim() || newReasonEn.trim(),
      };
      const res = await addAdminConditionItem(authToken, activeGuide.id, {
        variantId: variantLists.activeVariantId,
        level: newLevel,
        foodGroup: newGroup,
        label,
        reason,
        ...(newFoodId.trim() ? { foodId: newFoodId.trim() } : {}),
        ...(newDishId.trim() ? { dishId: newDishId.trim() } : {}),
        ...(newPortionEn.trim()
          ? {
              portionNote: {
                en: newPortionEn.trim(),
                fr: newPortionEn.trim(),
                ar: newPortionEn.trim(),
              },
            }
          : {}),
        ...(newConfidence === 'individualize' ? { confidence: 'individualize' as const } : {}),
      });
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setNewLabelEn('');
      setNewLabelFr('');
      setNewLabelAr('');
      setNewReasonEn('');
      setNewReasonFr('');
      setNewReasonAr('');
      setNewFoodId('');
      setNewDishId('');
      setNewPortionEn('');
      setNewConfidence('standard');
      setFeedback({
        tone: 'success',
        text: tr('Food entry added to condition guide.', 'Aliment ajouté au guide.', 'تمت إضافة العنصر الغذائي إلى الدليل.'),
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGuideSummary = async (approvalStatus?: DiseaseGuideApprovalState) => {
    if (!activeGuide) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await patchAdminConditionGuide(authToken, activeGuide.id, {
        summary: {
          en: summaryEn.trim() || activeGuide.summary.en,
          fr: summaryFr.trim() || activeGuide.summary.fr,
          ar: summaryAr.trim() || activeGuide.summary.ar,
        },
        ...(approvalStatus ? { approvalStatus } : {}),
      });
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setApprovals(res.diseaseGuideApprovals);
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        diseaseGuideApprovals: res.diseaseGuideApprovals,
        auditLog: res.auditLog,
      });
      setFeedback({
        tone: 'success',
        text: tr('Condition guide saved.', 'Guide enregistré.', 'تم حفظ تحديثات الدليل.'),
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewerAction = async (action: 'sign_off' | 'clear') => {
    if (!activeGuide) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await reviewAdminConditionGuide(authToken, activeGuide.id, {
        action,
        ...(reviewNotes.trim() ? { notes: reviewNotes.trim() } : {}),
      });
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setFeedback({
        tone: 'success',
        text:
          action === 'sign_off'
            ? tr('Clinical guide signed off.', 'Validation clinique enregistrée.', 'تم تثبيت المراجعة السريرية للدليل.')
            : tr('Review cleared (returned to draft).', 'Validation retirée (brouillon).', 'تمت إعادة الدليل إلى حالة المسودة.'),
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSourceVerification = async (sourceIndex: number, verified: boolean) => {
    if (!activeGuide) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await verifyAdminConditionSource(authToken, activeGuide.id, sourceIndex, verified);
      setGuides((prev) => prev.map((g) => (g.id === res.guide.id ? res.guide : g)));
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setFeedback({
        tone: 'success',
        text: verified
          ? tr('Source marked as verified.', 'Source marquée comme vérifiée.', 'تم تأكيد توثيق المصدر.')
          : tr('Source marked as unverified.', 'Vérification de la source retirée.', 'تم إلغاء توثيق المصدر.'),
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setBusy(true);
    try {
      const csv = await downloadAdminConditionsCsv(authToken);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mizanutra-disease-guides.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await importAdminConditionsCsv(authToken, csvText, csvJustification.trim() || undefined);
      setGuides(res.guides);
      setGuideOverrides(res.diseaseGuideOverrides);
      onSyncPublicConditions({
        diseaseGuideOverrides: res.diseaseGuideOverrides,
        auditLog: res.auditLog,
      });
      setCsvReport({
        importedCount: res.importedCount,
        updatedCount: res.updatedCount,
        skippedRelaxations: res.skippedRelaxations,
        errors: res.errors,
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatApiError(err, lang) });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mz-card p-6 text-sm text-[var(--mz-muted)]">
        {tr('Loading condition guides...', 'Chargement des guides...', 'جارٍ تحميل الأدلة الغذائية...')}
      </div>
    );
  }

  return (
    <div data-testid="admin-conditions-panel" className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.tone === 'error'
              ? 'border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] text-[var(--mz-high-text)]'
              : 'border-[var(--mz-low-border)] bg-[var(--mz-low-bg)] text-[var(--mz-low-text)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Quarantined Legacy Split / Unknown Overrides */}
      {(() => {
        const allQuarantined = Object.entries(guideOverrides).flatMap(([gId, ov]) =>
          (ov.legacyNeedsReReview ?? []).map((entry) => ({ guideId: gId, entry }))
        );
        if (allQuarantined.length === 0) return null;
        return (
          <section
            data-testid="legacy-overrides-quarantine"
            className="rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-4 space-y-3"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mz-mod-text)]" aria-hidden="true" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[var(--mz-mod-text)]">
                  {tr(
                    `Legacy override needs re-review (${allQuarantined.length})`,
                    `Ancienne modification à réviser (${allQuarantined.length})`,
                    `تعديل قديم يحتاج إلى إعادة مراجعة (${allQuarantined.length})`
                  )}
                </h4>
                <p className="text-xs text-[var(--mz-ink)]">
                  {tr(
                    '1→many bundled items or unknown legacy IDs are quarantined here and are NOT applied publicly. Re-apply overrides onto specific single-food items below, then dismiss.',
                    'Les anciens éléments regroupés (1→plusieurs) ou inconnus sont isolés ici et ne sont pas publiés. Réappliquez vos choix par aliment puis validez.',
                    'العناصر المجمّعة سابقاً (1←متعدد) أو غير المعروفة محفوظة هنا ولا تُعرض للجمهور. أعد تطبيق التعديل على كل غذاء منفرد ثم أغلق التنبيه.'
                  )}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {allQuarantined.map(({ guideId, entry }) => (
                <div
                  key={`${guideId}:${entry.legacyKey}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] p-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-mono font-semibold text-[var(--mz-ink-strong)]">
                      {guideId} · {entry.legacyKey}
                      <span className="ms-2 rounded bg-[var(--mz-surface-subtle)] px-1.5 py-0.5 text-[10px]">
                        {entry.reason === 'split_1_to_many'
                          ? tr('1→many split', 'Division 1→plusieurs', 'تقسيم 1←متعدد')
                          : tr('Unknown item ID', 'ID inconnu', 'معرّف غير معروف')}
                      </span>
                    </p>
                    {entry.candidateItemIds.length > 0 && (
                      <p className="text-[11px] text-[var(--mz-muted)]">
                        {tr('Split targets:', 'Cibles :', 'الأهداف المفردة:')}{' '}
                        <span className="font-mono">{entry.candidateItemIds.join(', ')}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {guideId !== activeGuide?.id && (
                      <button
                        type="button"
                        onClick={() => setSelectedGuideId(guideId)}
                        className="cursor-pointer rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {tr('Open guide', 'Ouvrir', 'فتح الدليل')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setFeedback(null);
                        try {
                          const res = await resolveAdminLegacyConditionOverride(
                            authToken,
                            guideId,
                            entry.legacyKey
                          );
                          setGuideOverrides(res.diseaseGuideOverrides);
                          onSyncPublicConditions({
                            diseaseGuideOverrides: res.diseaseGuideOverrides,
                            auditLog: res.auditLog,
                          });
                        } catch (err) {
                          setFeedback({ tone: 'error', text: formatApiError(err, lang) });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="cursor-pointer rounded bg-[var(--mz-btn-primary)] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {tr('Mark resolved', 'Marquer résolu', 'تمت المعالجة')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Selector & Governance Header */}
      <section className="mz-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
              {tr('Manage Condition Dietary Guides', 'Gérer les Guides Nutritionnels', 'إدارة الأدلة الغذائية للأمراض')}
            </h3>
            <p className="text-xs text-[var(--mz-muted)]">
              {tr(
                'Relaxing a restriction (Avoid → Moderate → Allowed) requires an allow-listed reviewerId and clinical justification.',
                'Assouplir une restriction (À éviter → Modération → Autorisé) requiert un référent agréé et une justification.',
                'تخفيف التقييد (تجنب ← باعتدال ← مسموح) يتطلب معرّف مُراجع معتمد ومبرراً سريرياً مكتوباً.'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportCsv()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>{tr('Export Conditions CSV', 'Exporter CSV Guides', 'تصدير CSV للأدلة')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Condition Guide', 'Pathologie', 'الحالة المرضية')}
            </label>
            <select
              value={activeGuide?.id ?? ''}
              onChange={(e) => setSelectedGuideId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs text-[var(--mz-ink-strong)]"
            >
              {guides.map((g) => (
                <option key={g.id} value={g.id}>
                  {pickText(g.name, lang)} ({g.evidenceStatus === 'clinically_reviewed' ? 'Reviewed' : 'Draft'})
                </option>
              ))}
            </select>
          </div>

          {activeGuide?.variants && activeGuide.variants.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Clinical Stage / Variant', 'Stade / Variante', 'المرحلة السريرية')}
              </label>
              <select
                value={variantLists.activeVariantId ?? ''}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs text-[var(--mz-ink-strong)]"
              >
                {activeGuide.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {pickText(v.label, lang)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {activeGuide && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 lg:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Approval', 'Statut', 'الاعتماد')}:
                </span>
                <span className="rounded bg-[var(--mz-surface)] px-2 py-0.5 font-mono text-[11px]">
                  {approvals[activeGuide.id] ?? 'approved'}
                </span>
                <span className="font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Evidence', 'Révision', 'المراجعة')}:
                </span>
                <span className="rounded bg-[var(--mz-surface)] px-2 py-0.5 font-mono text-[11px]">
                  {activeGuide.evidenceStatus}
                </span>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-[var(--mz-muted)]">
                  {tr('Summary (EN / FR / AR)', 'Résumé (EN / FR / AR)', 'الملخص (EN / FR / AR)')}
                </label>
                <textarea
                  rows={2}
                  value={summaryEn}
                  onChange={(e) => setSummaryEn(e.target.value)}
                  className="w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] p-2 text-xs"
                  placeholder="English summary"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={summaryFr}
                    onChange={(e) => setSummaryFr(e.target.value)}
                    className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-1 text-xs"
                    placeholder="Résumé FR"
                  />
                  <input
                    type="text"
                    value={summaryAr}
                    onChange={(e) => setSummaryAr(e.target.value)}
                    className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-1 text-xs"
                    placeholder="الملخص بالعربية"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveGuideSummary()}
                    className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
                  >
                    {tr('Save Summary', 'Enregistrer résumé', 'حفظ الملخص')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveGuideSummary('approved')}
                    className="cursor-pointer rounded-lg border border-[var(--mz-low-border)] bg-[var(--mz-low-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mz-low-text)]"
                  >
                    {tr('Approve Guide', 'Approuver', 'اعتماد الدليل')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveGuideSummary('rejected')}
                    className="cursor-pointer rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mz-high-text)]"
                  >
                    {tr('Hide (Rejected)', 'Masquer (Rejeté)', 'إخفاء الدليل')}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--mz-ink-strong)]">
                {tr('Clinical Reviewer Sign-Off', 'Signature Clinique', 'توقيع المُراجع السريري')}
              </p>
              {linkedReviewer ? (
                <p className="text-xs text-[var(--mz-primary)]">
                  {linkedReviewer.name} ({linkedReviewer.id})
                </p>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-xs text-[var(--mz-mod-text)]">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {tr(
                      'Your admin session has no allow-listed reviewerId; sign-off requires linking a reviewer in src/data/reviewers.ts.',
                      'Compte admin sans reviewerId agréé dans src/data/reviewers.ts.',
                      'حسابك غير مرتبط بمعرّف مُراجع معتمد في src/data/reviewers.ts.'
                    )}
                  </span>
                </p>
              )}
              <input
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={tr('Optional clinical sign-off notes...', 'Notes de validation...', 'ملاحظات المراجعة السريرية...')}
                className="w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReviewerAction('sign_off')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tr('Sign Off Guide', 'Valider cliniquement', 'تثبيت المراجعة السريرية')}</span>
                </button>
                {activeGuide.evidenceStatus === 'clinically_reviewed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReviewerAction('clear')}
                    className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-muted)]"
                  >
                    {tr('Revert to Draft', 'Revenir en brouillon', 'إرجاع لمسودة')}
                  </button>
                )}
              </div>
              {activeGuide.review && (
                <p className="font-mono text-[11px] text-[var(--mz-muted)]">
                  Signed by {activeGuide.review.reviewerName} on {activeGuide.review.reviewedAt}
                </p>
              )}

              <div className="pt-2 border-t border-[var(--mz-border)] space-y-1.5">
                <p className="text-[11px] font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Guideline Source Verification', 'Vérification des sources', 'التحقق من المصادر المرجعية')}
                </p>
                <ul className="space-y-1.5">
                  {activeGuide.sources.map((src, idx) => (
                    <li
                      key={`${src.organization}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-[var(--mz-ink-strong)]">{src.organization}</span>
                        <span className="text-[var(--mz-muted)]"> — {src.topic}</span>
                        <span
                          className={`ml-1.5 font-mono ${
                            src.verified ? 'text-[var(--mz-low-text)]' : 'text-[var(--mz-mod-text)]'
                          }`}
                        >
                          [{src.verified ? `verified ${src.verifiedAt ?? ''}` : 'unverified'}]
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleSourceVerification(idx, !src.verified)}
                        className="cursor-pointer rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:opacity-50"
                      >
                        {src.verified
                          ? tr('Unverify', 'Annuler', 'إلغاء')
                          : tr('Verify source', 'Vérifier', 'توثيق')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Move Justification Modal / Prompt */}
      {movePrompt && (
        <section
          role="alert"
          className="mz-card space-y-3 border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)]/40 p-4"
        >
          <p className="text-xs font-bold text-[var(--mz-ink-strong)]">
            {tr(
              `Clinical justification required to move "${pickText(movePrompt.item.label, lang)}" from ${movePrompt.item.level} to ${movePrompt.targetLevel}:`,
              `Justification requise pour déplacer « ${pickText(movePrompt.item.label, lang)} » de ${movePrompt.item.level} vers ${movePrompt.targetLevel} :`,
              `مطلوب مبرر سريري لنقل «${pickText(movePrompt.item.label, lang)}» من ${movePrompt.item.level} إلى ${movePrompt.targetLevel}:`
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={movePrompt.justification}
              onChange={(e) =>
                setMovePrompt((prev) =>
                  prev ? { ...prev, justification: e.target.value } : null
                )
              }
              placeholder={tr(
                'Enter evidence-based clinical rationale...',
                'Saisissez la justification clinique...',
                'أدخل المبرر السريري الموثق...'
              )}
              className="min-w-[240px] flex-1 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleMoveItem(
                  movePrompt.item,
                  movePrompt.targetLevel,
                  movePrompt.justification
                )
              }
              className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white"
            >
              {tr('Confirm Move', 'Confirmer', 'تأكيد النقل')}
            </button>
            <button
              type="button"
              onClick={() => setMovePrompt(null)}
              className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-muted)]"
            >
              {tr('Cancel', 'Annuler', 'إلغاء')}
            </button>
          </div>
        </section>
      )}

      {/* Three Bucket Lists Manager */}
      {activeGuide && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {(
            [
              { key: 'allowed', title: tr('Allowed', 'Autorisés', 'مسموح'), items: variantLists.allowed },
              { key: 'moderate', title: tr('Moderate', 'Modération', 'باعتدال'), items: variantLists.moderate },
              { key: 'avoid', title: tr('Avoid', 'À éviter', 'تجنب'), items: variantLists.avoid },
            ] as const
          ).map((col) => (
            <div key={col.key} className="mz-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--mz-border)] pb-2">
                <h4 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {col.title} ({col.items.length})
                </h4>
              </div>
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {col.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-2.5 text-xs space-y-1.5"
                  >
                    <p className="font-semibold text-[var(--mz-ink-strong)]">
                      {pickText(item.label, lang)}
                      {item.confidence === 'individualize' && (
                        <span className="ms-2 font-mono text-[10px] font-medium text-[var(--mz-mod-text)]">
                          [individualize]
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[var(--mz-muted)]">
                      {pickText(item.reason, lang)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 pt-1">
                      {(['allowed', 'moderate', 'avoid'] as DiseaseGuideLevel[])
                        .filter((lvl) => lvl !== item.level)
                        .map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMoveItem(item, lvl)}
                            className="cursor-pointer rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-0.5 text-[10px] font-semibold hover:border-[var(--mz-primary)]"
                          >
                            → {lvl}
                          </button>
                        ))}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleArchiveItem(item)}
                        aria-label={tr('Archive item', 'Archiver', 'أرشفة')}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--mz-high-border)] bg-[var(--mz-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-high-text)]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Add New Item Form + CSV Import */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={handleAddItem} className="mz-card p-5 space-y-3">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-[var(--mz-ink-strong)]">
            <Plus className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>{tr('Add Food to Guide', 'Ajouter un Aliment au Guide', 'إضافة غذاء إلى الدليل')}</span>
          </h4>
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value as DiseaseGuideLevel)}
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="allowed">{tr('Allowed', 'Autorisé', 'مسموح')}</option>
              <option value="moderate">{tr('Moderate', 'Modération', 'باعتدال')}</option>
              <option value="avoid">{tr('Avoid', 'À éviter', 'تجنب')}</option>
            </select>
            <select
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value as DiseaseFoodGroup)}
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            >
              {FOOD_GROUP_OPTIONS.map((fg) => (
                <option key={fg.id} value={fg.id}>
                  {pickText(fg, lang)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              required
              type="text"
              value={newLabelEn}
              onChange={(e) => setNewLabelEn(e.target.value)}
              placeholder="Label EN*"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newLabelFr}
              onChange={(e) => setNewLabelFr(e.target.value)}
              placeholder="Label FR"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newLabelAr}
              onChange={(e) => setNewLabelAr(e.target.value)}
              placeholder="التسمية بالعربية"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              required
              type="text"
              value={newReasonEn}
              onChange={(e) => setNewReasonEn(e.target.value)}
              placeholder="Clinical reason EN*"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newReasonFr}
              onChange={(e) => setNewReasonFr(e.target.value)}
              placeholder="Raison FR"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newReasonAr}
              onChange={(e) => setNewReasonAr(e.target.value)}
              placeholder="السبب بالعربية"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={newFoodId}
              onChange={(e) => setNewFoodId(e.target.value)}
              placeholder="foodId (optional)"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              type="text"
              value={newDishId}
              onChange={(e) => setNewDishId(e.target.value)}
              placeholder="dishId (optional)"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              type="text"
              value={newPortionEn}
              onChange={(e) => setNewPortionEn(e.target.value)}
              placeholder="Portion guidance"
              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <select
              aria-label={tr('Guidance specificity', 'Spécificité', 'تخصيص التوجيه')}
              value={newConfidence}
              onChange={(e) => setNewConfidence(e.target.value as DiseaseItemConfidence)}
              className="w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="standard">{tr('Standard guidance', 'Recommandation standard', 'توجيه قياسي عام')}</option>
              <option value="individualize">{tr('Depends on allowance / tolerance', 'Selon tolérance / bilan', 'تبعاً للتحمل / التحاليل')}</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
          >
            {tr('Add Entry', 'Ajouter l’aliment', 'إضافة العنصر')}
          </button>
        </form>

        <section className="mz-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-[var(--mz-ink-strong)]">
              <FileUp className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
              <span>{tr('CSV Import (Condition Items)', 'Import CSV (Guides)', 'استيراد CSV للأدلة')}</span>
            </h4>
            <button
              type="button"
              onClick={() => setCsvText(getBlankDiseaseGuideCsvTemplate())}
              className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline"
            >
              {tr('Load template', 'Charger modèle', 'تحميل قالب')}
            </button>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="guideId,variantId,itemId,level,foodGroup,labelEn,labelFr,labelAr,..."
            className="w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-2 font-mono text-[11px]"
          />
          <input
            type="text"
            value={csvJustification}
            onChange={(e) => setCsvJustification(e.target.value)}
            placeholder={tr(
              'Optional justification (required if CSV relaxes any item level)',
              'Justification optionnelle (requise si assouplissement)',
              'مبرر سريري اختياري (مطلوب عند تخفيف مستوى التقييد)'
            )}
            className="w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={busy || !csvText.trim()}
            onClick={() => void handleImportCsv()}
            className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {tr('Run CSV Import', 'Importer CSV', 'تشغيل الاستيراد')}
          </button>

          {csvReport && (
            <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-2.5 text-xs space-y-1">
              <p className="font-semibold text-[var(--mz-ink-strong)]">
                Added: {csvReport.importedCount} · Updated: {csvReport.updatedCount} · Skipped relaxations: {csvReport.skippedRelaxations}
              </p>
              {csvReport.errors.length > 0 && (
                <ul className="max-h-24 overflow-y-auto space-y-0.5 font-mono text-[11px] text-[var(--mz-high-text)]">
                  {csvReport.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
