import { currentLocale } from '../i18n';

const DEFAULT_FRACTION_DIGITS = 1;

// Numbers as the user's locale writes them ("63,5" in Russian, "1 250" with a thin space): never String(value).
export const formatNumber = (value: number, maxFractionDigits: number = DEFAULT_FRACTION_DIGITS): string =>
  new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: maxFractionDigits }).format(value);
