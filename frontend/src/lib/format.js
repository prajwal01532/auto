// Dates follow the language the user picked (saved by I18nContext before it re-renders).
const isNe = () => { try { return localStorage.getItem('sahayog_lang') === 'ne'; } catch { return false; } };
const dateLocale = () => (isNe() ? 'ne-NP' : 'en-GB');

// Many browsers (Chrome included) ship no Nepali date data and silently fall back to English,
// so Nepali dates are written here: Nepali month/day names and Devanagari digits.
const NE_MONTHS = ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'];
const NE_DAYS = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिहि', 'शुक्र', 'शनि'];
export const neDigits = (v) => String(v).replace(/\d/g, (c) => '०१२३४५६७८९'[c]);
const pad = (n) => String(n).padStart(2, '0');

/** Like toLocaleString(locale, options) for the options this app uses (weekday, day, month, year, hour/minute). */
export function localeDate(d, o = {}) {
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '—';
  if (!isNe()) return x.toLocaleString('en-GB', o);
  let s = [o.weekday && `${NE_DAYS[x.getDay()]},`, o.month && NE_MONTHS[x.getMonth()], o.day && neDigits(x.getDate())].filter(Boolean).join(' ');
  if (o.year) s += `${s ? ', ' : ''}${neDigits(x.getFullYear())}`;
  if (o.hour) s += `${s ? ', ' : ''}${neDigits(`${pad(x.getHours())}:${pad(x.getMinutes())}`)}`;
  return s;
}

export const money = (n, currency = 'NPR') =>
  `${currency} ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const dateTime = (d) => (d ? localeDate(d, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const dateOnly = (d) => (d ? localeDate(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function timeAgo(d) {
  const s = Math.max(0, Math.round((Date.now() - new Date(d)) / 1000));
  const ne = isNe();
  if (s < 60) return ne ? `${neDigits(s)} सेकेन्ड अघि` : `${s}s ago`;
  if (s < 3600) return ne ? `${neDigits(Math.round(s / 60))} मिनेट अघि` : `${Math.round(s / 60)}m ago`;
  if (s < 86400) return ne ? `${neDigits(Math.round(s / 3600))} घण्टा अघि` : `${Math.round(s / 3600)}h ago`;
  return ne ? `${neDigits(Math.round(s / 86400))} दिन अघि` : `${Math.round(s / 86400)}d ago`;
}

export const daysUntil = (d) => Math.ceil((new Date(d) - Date.now()) / 86400000);

/** Straight-line distance in km between two {lat, lng} points. */
export function kmBetween(a, b) {
  if (!a || !b) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Rough drive time: roads are ~1.3x the straight line, ~25 km/h average in Nepali traffic. */
export const driveMinutes = (km) => (km == null ? null : Math.max(1, Math.round(((km * 1.3) / 25) * 60)));

export const googleMapsUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const directionsUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;
export { dateLocale };
export const clock = (d) => localeDate(d, { hour: '2-digit', minute: '2-digit' });
