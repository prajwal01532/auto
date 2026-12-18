/**
 * Turns what a garage owner pastes (a Google Maps link, a Plus Code, or "lat, lng") into coordinates.
 * Short links (maps.app.goo.gl) are followed only within Google domains.
 */

const ALPHABET = '23456789CFGHJMPQRVWX';
const PAIR_RES = [20, 1, 0.05, 0.0025, 0.000125];
const KATHMANDU = { lat: 27.7172, lng: 85.324 };
const ALLOWED_HOSTS = /(^|\.)(google\.[a-z.]+|goo\.gl|g\.co)$/i;

const valid = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
const pick = (lat, lng) => (valid(+lat, +lng) ? { lat: +lat, lng: +lng } : null);

/* ---------- Open Location Code (Plus Code) ---------- */

const PLUS_RE = new RegExp(`(?:^|[^${ALPHABET}])([${ALPHABET}0]{2,8}\\+[${ALPHABET}]{0,7})`, 'i');

function decodeFull(code) {
  const clean = code.replace('+', '').replace(/0+$/, '').toUpperCase();
  let lat = -90, lng = -180, latRes = 0, lngRes = 0;
  for (let i = 0; i < Math.min(clean.length, 10); i += 2) {
    latRes = lngRes = PAIR_RES[i / 2];
    lat += ALPHABET.indexOf(clean[i]) * latRes;
    if (clean[i + 1]) lng += ALPHABET.indexOf(clean[i + 1]) * lngRes;
  }
  for (let i = 10; i < clean.length; i++) {
    latRes /= 5; lngRes /= 4;
    const d = ALPHABET.indexOf(clean[i]);
    lat += Math.floor(d / 4) * latRes;
    lng += (d % 4) * lngRes;
  }
  return { lat: lat + latRes / 2, lng: lng + lngRes / 2 };
}

function encodePrefix(lat, lng, length) {
  let la = Math.min(Math.max(lat, -90), 89.9999) + 90;
  let lo = (((lng + 180) % 360) + 360) % 360;
  let out = '';
  for (let i = 0; out.length < length; i++) {
    const r = PAIR_RES[i];
    const dLa = Math.floor(la / r), dLo = Math.floor(lo / r);
    la -= dLa * r; lo -= dLo * r;
    out += ALPHABET[dLa] + ALPHABET[dLo];
  }
  return out.slice(0, length);
}

export function decodePlusCode(code, ref = KATHMANDU) {
  const c = code.toUpperCase();
  const sep = c.indexOf('+');
  if (sep < 2 || sep > 8 || sep % 2) return null;
  if (sep === 8) return decodeFull(c);
  // Short code ("PQ7R+XX Kathmandu"): recover the nearest match to the reference point.
  const pad = 8 - sep;
  const res = 20 ** (2 - pad / 2);
  const p = decodeFull(encodePrefix(ref.lat, ref.lng, pad) + c);
  if (ref.lat + res / 2 < p.lat && p.lat - res >= -90) p.lat -= res;
  else if (ref.lat - res / 2 > p.lat && p.lat + res <= 90) p.lat += res;
  if (ref.lng + res / 2 < p.lng) p.lng -= res;
  else if (ref.lng - res / 2 > p.lng) p.lng += res;
  return p;
}

/* ---------- Coordinates inside text / URLs ---------- */

export function coordsFromText(raw) {
  if (!raw) return null;
  let s = String(raw);
  try { s = decodeURIComponent(s.replace(/\+/g, '%2B')); } catch { /* keep raw */ }
  const patterns = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // place pin (most precise)
    /[?&](?:q|query|ll|destination|daddr|center|sll)=(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/,
    /\/(?:place|search|dir)\/(-?\d+\.\d+)\s*,\s*\+?(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/, // map viewport centre
    /^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\s*$/, // "27.7172, 85.3240"
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) { const p = pick(m[1], m[2]); if (p) return p; }
  }
  return null;
}

async function followGoogleLink(url) {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const u = new URL(current);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { url: current };
    if (!ALLOWED_HOSTS.test(u.hostname)) throw new Error('Only Google Maps links are supported');
    const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; SahayogAuto/1.0)' } });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      current = new URL(next, u).toString();
      if (coordsFromText(current)) return { url: current };
      continue;
    }
    const body = res.ok ? (await res.text()).slice(0, 400000) : '';
    return { url: current, body };
  }
  return { url: current };
}

/**
 * @returns {Promise<{lat:number,lng:number,source:string}|null>}
 */
export async function resolveLocationInput(input, ref) {
  const text = String(input || '').trim();
  if (!text) return null;
  const direct = coordsFromText(text);
  if (direct) return { ...direct, source: /https?:\/\//i.test(text) ? 'google_link' : 'coordinates' };

  const urlMatch = text.match(/https?:\/\/\S+/i);
  if (urlMatch) {
    const { url, body } = await followGoogleLink(urlMatch[0]);
    const fromUrl = coordsFromText(url);
    if (fromUrl) return { ...fromUrl, source: 'google_link' };
    const plusInUrl = (() => { try { return decodeURIComponent(url).match(PLUS_RE); } catch { return null; } })();
    if (plusInUrl) { const p = decodePlusCode(plusInUrl[1], ref || KATHMANDU); if (p && valid(p.lat, p.lng)) return { ...p, source: 'plus_code' }; }
    if (body) {
      const m = body.match(/center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) || body.match(/markers=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) || body.match(/@(-?\d+\.\d{4,}),(-?\d+\.\d{4,})/);
      if (m) { const p = pick(m[1], m[2]); if (p) return { ...p, source: 'google_link' }; }
    }
    return null;
  }

  const plus = text.match(PLUS_RE);
  if (plus) {
    const p = decodePlusCode(plus[1], ref || KATHMANDU);
    if (p && valid(p.lat, p.lng)) return { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), source: 'plus_code' };
  }
  return null;
}
