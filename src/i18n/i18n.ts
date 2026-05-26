import i18next from 'i18next';
import { Logger } from '@/utils/Logger';

const SUPPORTED_LOCALES = ['en-US'] as const;
const DEFAULT_LOCALE = 'en-US';

function detectLocale(): string {
  const navLang = (typeof navigator !== 'undefined' && navigator.language) || DEFAULT_LOCALE;
  if ((SUPPORTED_LOCALES as readonly string[]).includes(navLang)) {
    return navLang;
  }
  const base = navLang.split('-')[0];
  const match = SUPPORTED_LOCALES.find((l) => l.startsWith(`${base}-`));
  return match ?? DEFAULT_LOCALE;
}

async function fetchJSON(path: string): Promise<Record<string, unknown>> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to fetch locale file ${path}: ${response.status}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

export async function initI18n(): Promise<void> {
  const locale = detectLocale();
  try {
    const ui = await fetchJSON(`./locales/${locale}/ui.json`);
    const gameData = await fetchJSON(`./locales/${locale}/game-data.json`);
    await i18next.init({
      lng: locale,
      fallbackLng: DEFAULT_LOCALE,
      resources: {
        [locale]: { ui, 'game-data': gameData },
      },
      defaultNS: 'ui',
      interpolation: { escapeValue: false },
    });
    Logger.info('i18n initialized', { locale });
  } catch (err) {
    Logger.warn('i18n initialization failed; UI strings may show keys', {
      error: String(err),
    });
    await i18next.init({
      lng: DEFAULT_LOCALE,
      fallbackLng: DEFAULT_LOCALE,
      resources: { [DEFAULT_LOCALE]: { ui: {}, 'game-data': {} } },
      defaultNS: 'ui',
    });
  }
}

export function t(key: string, params?: Record<string, unknown>): string {
  return i18next.t(key, params) as string;
}
