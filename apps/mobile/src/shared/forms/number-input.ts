// Text inputs hold strings; contract schemas decide validity after conversion, so form and API share one rule.
// Decimal comma is accepted: Russian keyboards type «62,5». An empty field is NaN, which every number schema rejects.
export const parseDecimal = (value: string): number => (value.trim() === '' ? Number.NaN : Number(value.replace(',', '.')));

export const isBlank = (value: string): boolean => value.trim() === '';

export const numberText = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));
