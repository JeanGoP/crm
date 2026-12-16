// The API stores factors as decimal(6, 3). Keep drafts as text so a trailing
// decimal separator isn't lost while the user types a value such as 3,60.
const factorPattern = /^\d{1,3}(?:[.,]\d{1,3})?$/;

export const quoteRateFactorHint = 'Ejemplo: 3,60. Hasta 3 decimales.';
export const quoteRateFactorError = 'Escribe un factor entre 0 y 999,999 con hasta 3 decimales.';

export function formatQuoteRateFactor(value: number): string {
  return String(value).replace('.', ',');
}

export function parseQuoteRateFactor(value: string): number | undefined {
  const draft = value.trim();
  if (!factorPattern.test(draft)) return undefined;
  return Number(draft.replace(',', '.'));
}
