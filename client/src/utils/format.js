const tz = 'Asia/Dhaka';
export const fmtDate = (d, opts = {}) =>
  d ? new Intl.DateTimeFormat('bn-BD', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, ...opts }).format(new Date(d)) : '';
export const fmtShort = (d) => fmtDate(d, { hour: undefined, minute: undefined, hour12: undefined });
export const bn = (n) => new Intl.NumberFormat('bn-BD').format(n ?? 0);
// Dhaka is a fixed UTC+6 zone (no DST)
export const toDhakaInput = (d) => (d ? new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 16) : '');
export const fromDhakaInput = (v) => (v ? new Date(v + ':00+06:00').toISOString() : null);
export const catPath = (slug, sub) => `/category/${encodeURIComponent(slug)}${sub ? '/' + encodeURIComponent(sub) : ''}`;
export const newsPath = (slug) => `/news/${encodeURIComponent(slug)}`;
