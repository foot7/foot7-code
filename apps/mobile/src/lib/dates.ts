export function formatNewsPublishDate(
  publishedAt?: string | null,
  fallbackLabel?: string | null
): string {
  if (publishedAt) {
    const ms = Date.parse(publishedAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    }
  }
  const clean = fallbackLabel?.trim();
  return clean && clean !== 'الآن' ? clean : '';
}
