// API/storage retain their historical meaning: total down payment and amount paid now.
export function quoteTermLimit(category?: string) {
  return (category ?? '').toLowerCase().includes('electrodom') ? 24 : 40;
}

export function updateQuoteTerms(values: number[], term: number, maximum: number, toggle = true) {
  if (toggle && values.includes(term)) return values.filter(value => value !== term);
  if (!Number.isInteger(term) || term < 1 || term > maximum) return values;
  return Array.from(new Set([...values, term])).sort((a, b) => a - b);
}

export function quoteCustomerName(value?: string) { return (value ?? '').toLocaleUpperCase('es-CO'); }

export function currencyInputValue(value?: number) {
  return Number.isFinite(value) && Number(value) !== 0
    ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(value)) : '';
}

export function validErpQuotePrice(value: number) {
  return Number.isFinite(value) && value > 0 && value <= 999_999_999_999.99;
}

export function parseErpQuotePrice(input: string) {
  const stripped = input.trim();
  const grouped = /^[1-9]\d{0,2}(\.\d{3})+(,\d{0,2})?$/.test(stripped);
  const draft = grouped ? stripped.replace(/\./g, '') : stripped.replace('.', ',');
  if (!/^\d{0,12}(,\d{0,2})?$/.test(draft)) return undefined;
  return { draft, value: Number(draft.replace(',', '.')) || 0 };
}

export function isQuoteBundle(items: { productId: string }[], products: { id: string; category: string }[], categories: { name: string; active: boolean; quoteAsBundle: boolean }[]) {
  const selected = items.map(item => products.find(p => p.id === item.productId));
  const category = selected[0]?.category?.trim().toLowerCase();
  return items.length > 0 && !!category && selected.every(p => p?.category?.trim().toLowerCase() === category)
    && categories.some(c => c.active && c.quoteAsBundle && c.name.trim().toLowerCase() === category);
}

export function quotePayments(initial: number, extra: number, scheduled: number = 0) {
  return {
    downPayment: Number(initial) + Number(extra),
    initialPaymentPaidToday: Number(initial),
    extraPayment: Number(extra),
    balance: Math.max(Number(extra) - scheduled, 0),
    excess: Math.max(scheduled - Number(extra), 0)
  };
}
