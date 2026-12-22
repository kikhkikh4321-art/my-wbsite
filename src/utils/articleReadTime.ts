import type { Language } from '../types/nutrition.ts';

export const ARTICLE_WORDS_PER_MINUTE = 200;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function estimateArticleReadTimeMin(
  parts: string | string[],
  wordsPerMinute = ARTICLE_WORDS_PER_MINUTE
): number {
  const combined = Array.isArray(parts) ? parts.join(' ') : parts;
  const words = countWords(combined);
  if (words === 0 || !Number.isFinite(wordsPerMinute) || wordsPerMinute <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}

export function formatArticleReadTime(minutes: number, lang: Language): string {
  const safeMinutes = Math.max(1, Math.round(minutes));
  if (lang === 'ar') {
    if (safeMinutes === 1) return 'دقيقة واحدة للقراءة';
    if (safeMinutes === 2) return 'دقيقتان للقراءة';
    if (safeMinutes <= 10) return `${safeMinutes} دقائق للقراءة`;
    return `${safeMinutes} دقيقة للقراءة`;
  }
  if (lang === 'fr') {
    return `${safeMinutes} min de lecture`;
  }
  return `${safeMinutes} min read`;
}
