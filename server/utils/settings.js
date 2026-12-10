import Setting from '../models/Setting.js';

export const DEFAULTS = {
  site: { siteName: 'Khela.tv', tagline: 'বাংলা স্পোর্টস ও নিউজ পোর্টাল', description: 'খেলাধুলা ও সর্বশেষ খবর, সবার আগে।', logoUrl: '', ogImage: '', showTicker: true,
    homeSections: ['cricket', 'football', 'hockey', 'national', 'international', 'politics'] },
  photoCard: {
    backgroundUrl: '', logoUrl: '', fontUrl: '',
    width: 1080, height: 1080,
    dateX: 50, dateY: 5, logoX: 82, logoY: 13, logoSize: 100, dateFontSize: 18,
    logoStrokeColor: '#ffffff', logoStrokeWidth: 3,
    headlineFontSize: 58, headlineBold: true, headlineColor: '#ffffff',
    imageStrokeColor: '#e11d48', imageStrokeSize: 5,
  },
  footer: { description: 'Khela.tv — বাংলাদেশের খেলাধুলা ও সংবাদের ডিজিটাল ঠিকানা।', copyright: '© ২০২৬ Khela.tv। সর্বসত্ত্ব সংরক্ষিত।', email: '', phone: '', address: '', importantCategories: [] },
  social: [
    { platform: 'Facebook', url: 'https://www.facebook.com/Khelatv.onlinee/', icon: 'fa-brands fa-facebook-f', active: true },
    { platform: 'YouTube', url: 'https://www.youtube.com/@khelatvlive/', icon: 'fa-brands fa-youtube', active: true },
  ],
  editorial: [{ title: 'সম্পাদক', name: '', designation: '' }, { title: 'নির্বাহী সম্পাদক', name: '', designation: '' }],
};

// Settings are read on nearly every public page request. Keep a short in-process
// cache to avoid repeated MongoDB reads while ensuring admin edits become visible.
const CACHE_TTL_MS = 10_000;
let cachedSettings = null;
let cacheExpiresAt = 0;
let pendingLoad = null;

export function invalidateSettingsCache() {
  cachedSettings = null;
  cacheExpiresAt = 0;
}

export async function getSettings() {
  const now = Date.now();
  if (cachedSettings && now < cacheExpiresAt) return structuredClone(cachedSettings);
  if (!pendingLoad) {
    pendingLoad = (async () => {
      const rows = await Setting.find().lean();
      const out = structuredClone(DEFAULTS);
      for (const r of rows) {
        // The admin API stores this key in lowercase ("photocard"),
        // while the frontend settings object uses camelCase ("photoCard").
        const key = r.key === 'photocard' ? 'photoCard' : r.key;
        out[key] = Array.isArray(r.value) ? r.value : { ...(out[key] || {}), ...r.value };
      }
      cachedSettings = out;
      cacheExpiresAt = Date.now() + CACHE_TTL_MS;
      return out;
    })().finally(() => { pendingLoad = null; });
  }
  return structuredClone(await pendingLoad);
}
