/** Normalizes Arabic/Egyptian/international phone numbers into clean wa.me digits. */
export function normalizeWhatsAppDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalizedDigits = phone
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '')
    .replace(/^00/, '');
  if (!normalizedDigits) return null;
  let intl = normalizedDigits;
  if (intl.startsWith('0') && intl.length === 11) {
    intl = `2${intl}`;
  } else if (intl.startsWith('1') && intl.length === 10) {
    intl = `20${intl}`;
  }
  return intl.length >= 8 && intl.length <= 16 ? intl : null;
}

export function buildWhatsAppChatUrl(
  phone: string | null | undefined,
  message: string
): string | null {
  const intl = normalizeWhatsAppDigits(phone);
  if (!intl) return null;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}
