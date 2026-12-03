import { getLocales } from 'expo-localization';
import { en, type MessageKey } from './en';
import { ru } from './ru';

export type { MessageKey } from './en';

type Locale = 'en' | 'ru';

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { en, ru };

export const currentLocale = (): Locale => (getLocales()[0]?.languageCode === 'ru' ? 'ru' : 'en');

// Placeholders are {name}; values come from the app, never from server text.
export const t = (key: MessageKey, params: Readonly<Record<string, string>> = {}): string =>
  Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    DICTIONARIES[currentLocale()][key],
  );

// Picks `<prefix>.<category>` by the locale's plural rules (Intl: one / few / many / other); a locale without
// the category falls back to `other`. `count` is passed to the text as {count}.
export const tPlural = (prefix: string, count: number, params: Readonly<Record<string, string>> = {}): string => {
  const dictionary: Record<string, string> = DICTIONARIES[currentLocale()];
  const category = new Intl.PluralRules(currentLocale()).select(count);
  const key = `${prefix}.${category}`;
  return t((key in dictionary ? key : `${prefix}.other`) as MessageKey, { ...params, count: String(count) });
};
