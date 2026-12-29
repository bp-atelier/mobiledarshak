import type { AppLanguage, NumeralSystem } from '../../types';
import { en, type I18nDict } from './en';
import { hi } from './hi';

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

export const dictionaries: Record<AppLanguage, I18nDict> = {
  en,
  hi,
};

/**
 * Returns the complete bilingual dictionary for the given language.
 */
export function getDict(lang: AppLanguage): I18nDict {
  return lang === 'hi' ? hi : en;
}

/**
 * Converts ASCII digits 0-9 into Devanagari digits ०-९ when system is 'devanagari'.
 */
export function formatNumeral(value: string | number, system: NumeralSystem): string {
  const str = String(value);
  if (system !== 'devanagari') return str;
  return str.replace(/[0-9]/g, (digit) => DEVANAGARI_DIGITS[Number(digit)]);
}

export { en, hi, type I18nDict };
