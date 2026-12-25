// Groups and plain-language labels for the admin's Website content editor.
// Every text the frontend shows through t() is editable; this only decides where it is listed and what it is called.
import { dictionaries } from './i18n';

export const GROUPS = [
  { id: 'brand', title: 'Brand & top navigation bar', where: 'Every public page', match: (k) => ['appName', 'tagline', 'login', 'theme.toggle'].includes(k) || /^lang\./.test(k) || /^nav\.(how|features|doorstepCare|forGarages|menuOpen|menuClose)$/.test(k) },
  { id: 'hero', title: 'Home · Top banner', where: 'First block of the home page', match: (k) => /^(hero|trust)\./.test(k) },
  { id: 'slides', title: 'Home · Built-in slider texts', where: 'Used only while no slides are uploaded in Slides', match: (k) => /^slide\./.test(k) },
  { id: 'strip', title: 'Home · Quick look', where: 'Four animated cards under the banner', match: (k) => /^(strip|quick)\./.test(k) },
  { id: 'how', title: 'Home · How it works', where: 'Circle with five steps', match: (k) => /^how\./.test(k) || /^step(\d|\.)/.test(k) },
  { id: 'features', title: 'Home · Features slider', where: 'Six features with animations', match: (k) => /^(features|fs)\./.test(k) || /^f\d\./.test(k) },
  { id: 'why', title: 'Home · Why Sahayog', where: 'Picture with three ticked points and a quote', match: (k) => /^why\./.test(k) },
  { id: 'doorstep', title: 'Home · Doorstep services', where: 'Car picture with four services (service names are also used in the app)', match: (k) => /^(door|service|part)\./.test(k) },
  { id: 'garages', title: 'Home · For garages', where: 'Last block, with plan prices', match: (k) => /^(garages|plan)\./.test(k) },
  { id: 'auth', title: 'Login, sign up & admin login', where: 'Login pages', match: (k) => /^(auth|admin)\./.test(k) },
  { id: 'footer', title: 'Footer & “page not found”', where: 'Bottom of every page', match: (k) => /^(footer|notFound)\./.test(k) },
  { id: 'progress', title: 'App · Request progress tracker', where: 'Steps shown on every request and job', match: (k) => /^prog\./.test(k) },
  { id: 'booking', title: 'App · Service booking page', where: 'Traveller “Service” page', match: (k) => /^book\./.test(k) },
  { id: 'glovebox', title: 'App · Reminders', where: 'Traveller “Reminders” page', match: (k) => /^glove\./.test(k) },
  { id: 'travelerApp', title: 'App · Traveller screens', where: 'SOS, requests, garages, vehicles, offline mode', match: (k) => /^tv\./.test(k) },
  { id: 'garageJobs', title: 'App · Garage jobs & prices', where: 'Garage job page, jobs list, price list', match: (k) => /^ga\./.test(k) },
  { id: 'garageAccount', title: 'App · Garage dashboard & account', where: 'Garage dashboard, profile, earnings, plan, job alerts', match: (k) => /^gb\./.test(k) },
  { id: 'adminApp', title: 'Admin screens', where: 'Admin dashboard, garages, payouts, slides, content editor', match: (k) => /^ad\./.test(k) },
  { id: 'shared', title: 'App · Shared parts', where: 'Chats, maps, invoices, QR payment, admin users/requests/payments/settings', match: (k) => /^cx\./.test(k) },
  { id: 'appnav', title: 'App menu (after login)', where: 'Top bar for travellers, garages and admins', match: (k) => /^nav\./.test(k) },
  { id: 'sos', title: 'App · SOS, requests & statuses', where: 'Traveller and garage screens', match: (k) => /^(sos|req|issue|status)\./.test(k) },
  { id: 'app', title: 'App · Vehicles, reminders & offline', where: 'Traveller screens', match: (k) => /^(vehicle|spec|reminder|offline)\./.test(k) },
  { id: 'common', title: 'Common buttons & words', where: 'Used across the app', match: () => true },
];

const FIELD = {
  t: 'Title', d: 'Description', s: 'Small text under the title', title: 'Heading', sub: 'Short text beside the heading',
  subtitle: 'Subtitle', eyebrow: 'Small orange label above the heading', lead: 'Intro paragraph', lede: 'Intro paragraph',
  cta: 'Button text', text: 'Paragraph', quote: 'Quote', imgAlt: 'Picture description (read by screen readers)', desc: 'Description',
};

// Exact labels where a rule would not be clear enough.
const EXACT = {
  appName: 'Website name', tagline: 'Tagline', login: 'Log in button', 'theme.toggle': 'Light / dark button (hint)',
  'lang.label': 'Word “Language”', 'lang.en': 'Name of English in the menu', 'lang.ne': 'Name of Nepali in the menu',
  'nav.how': 'Link: How it works', 'nav.features': 'Link: Features', 'nav.doorstepCare': 'Link: Doorstep care', 'nav.forGarages': 'Link: For garages',
  'nav.menuOpen': 'Phone menu button (open)', 'nav.menuClose': 'Phone menu button (close)',
  'hero.title': 'Big heading', 'hero.cta': 'Orange button', 'hero.join': 'Second button (for garages)', 'hero.dashboard': 'Button shown when logged in',
  'trust.verified': 'Badge 1 under the buttons', 'trust.otp': 'Badge 2 under the buttons',
  'step.label': 'Word “Step” (for screen readers)', 'step.counter': 'Step counter', 'step3.perKm': 'Step 3 price note',
  'fs.counter': 'Feature counter', 'fs.perKm': 'Price on the QR animation', 'fs.prev': 'Previous button (hint)', 'fs.next': 'Next button (hint)',
  'fs.located': 'SOS animation: “location found”', 'fs.scan': 'QR animation: scan text', 'fs.paid': 'QR animation: paid badge',
  'fs.min': 'Offers animation: word “min”', 'fs.best': 'Offers animation: best badge', 'fs.started': 'OTP animation: success text',
  'fs.invoice': 'Bill animation: heading', 'fs.parts': 'Bill animation: parts', 'fs.labour': 'Bill animation: labour', 'fs.travel': 'Bill animation: travel',
  'fs.advance': 'Bill animation: advance', 'fs.total': 'Bill animation: balance', 'fs.noSignal': 'Offline animation: no data',
  'fs.smsSent': 'Offline animation: SMS sent', 'fs.call': 'Offline animation: call button',
  'why.quote': 'Quote', 'why.cta': 'Button text', 'garages.text': 'Paragraph', 'garages.cta': 'Button text',
  'plan.monthly': 'Monthly plan name', 'plan.annual': 'Annual plan name', 'plan.perMonth': 'Under monthly price', 'plan.perYear': 'Under annual price',
  'quick.day': 'Clock animation: “day”', 'quick.night': 'Clock animation: “night”', 'quick.kyc': 'Shield animation: badge',
  'quick.eta': 'Map animation: arrival time', 'quick.paid': 'QR animation: paid badge', 'quick.cash': 'QR animation: word “cash”',
  'door.pick': 'Hint above the services', 'door.parking': 'Label on the picture', 'door.audit': 'Pre-trip check badge',
  'door.how1': 'Mini step 1', 'door.how2': 'Mini step 2', 'door.how3': 'Mini step 3',
  'garages.b1': 'Benefit 1', 'garages.b2': 'Benefit 2', 'garages.b3': 'Benefit 3', 'garages.b4': 'Benefit 4',
  'garages.ui.dash': 'Dashboard animation: heading', 'garages.ui.verified': 'Dashboard animation: verified badge',
  'garages.ui.new': 'Dashboard animation: alert title', 'garages.ui.job': 'Dashboard animation: alert details',
  'garages.ui.send': 'Dashboard animation: button', 'garages.ui.sent': 'Dashboard animation: after sending', 'garages.ui.week': 'Dashboard animation: earnings title',
  'footer.place': 'Place', 'footer.admin': 'Admin link', 'footer.credit': 'Credit text before the name',
  'footer.explore': 'Heading above the page links', 'footer.account': 'Heading above the account links', 'footer.signin': 'Login link text',
  'footer.badge.sos': 'Badge 1 (SOS)', 'footer.badge.verified': 'Badge 2 (garages)', 'footer.badge.pay': 'Badge 3 (payment)',
  'notFound.title': 'Page not found: heading', 'notFound.home': 'Page not found: button',
};

const STRIP_CARD = { sos: 'Card 1', verified: 'Card 2', track: 'Card 3', pay: 'Card 4' };
const SLIDE_NAME = { highway: 'Slide 1 (highway)', tracking: 'Slide 2 (tracking)', doorstep: 'Slide 3 (doorstep)', garage: 'Slide 4 (garage)' };

const humanize = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** A label an admin can understand, e.g. "Step 3 · Title" or "Card 2 · Small text under the title". */
export function labelFor(key) {
  if (EXACT[key]) return EXACT[key];
  let m;
  if ((m = key.match(/^step(\d)\.(t|d)$/))) return `Step ${m[1]} · ${FIELD[m[2]]}`;
  if ((m = key.match(/^f(\d)\.(t|d)$/))) return `Feature ${m[1]} · ${FIELD[m[2]]}`;
  if ((m = key.match(/^why\.t(\d)$/))) return `Ticked point ${m[1]}`;
  if ((m = key.match(/^strip\.(\w+)\.(t|s)$/))) return `${STRIP_CARD[m[1]] || humanize(m[1])} · ${m[2] === 't' ? 'Title' : 'Small text'}`;
  if ((m = key.match(/^slide\.(\w+)\.(title|subtitle|cta)$/))) return `${SLIDE_NAME[m[1]] || humanize(m[1])} · ${FIELD[m[2]]}`;
  if ((m = key.match(/^service\.(\w+)\.desc$/))) return `${dictionaries.en[`service.${m[1]}`] || humanize(m[1])} · Description`;
  if ((m = key.match(/^service\.(\w+)$/))) return `${dictionaries.en[key]} · Name`;
  if ((m = key.match(/^(issue|status|vehicle|spec|reminder)\.(\w+)$/))) return `${humanize(m[1])}: ${dictionaries.en[key] || humanize(m[2])}`;
  if ((m = key.match(/^prog\.([tg])\.(\w+)$/))) return `${m[1] === 't' ? 'Traveller' : 'Garage'} hint when: ${dictionaries.en[`status.${m[2]}`] || humanize(m[2])}`;
  if ((m = key.match(/^prog\.(\w+)$/)) && m[1] !== 'counter' && m[1] !== 'next') return `Step name: ${dictionaries.en[key]}`;
  if ((m = key.match(/^part\.(\w+)$/))) return `Car label: ${dictionaries.en[key]}`;
  if ((m = key.match(/^nav\.(\w+)$/))) return `Menu item: ${dictionaries.en[key] || humanize(m[1])}`;
  const last = key.split('.').pop();
  if (FIELD[last]) return FIELD[last];
  return humanize(last);
}

/** Notes for texts with placeholders the site fills in; removing them would drop the number. */
export function placeholdersIn(text) {
  return (String(text || '').match(/\{\w+\}/g) || []);
}

/** All editable keys, grouped in display order: [{ ...group, keys: [] }]. */
export function groupedKeys() {
  const keys = Object.keys(dictionaries.en);
  const out = GROUPS.map((g) => ({ ...g, keys: [] }));
  for (const k of keys) out.find((g) => g.match(k)).keys.push(k);
  return out.filter((g) => g.keys.length);
}
