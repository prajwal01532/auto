import { BadgeCheck, ChevronLeft, ChevronRight, ClipboardCheck, CreditCard, KeyRound, MapPin, MessageSquareText, Phone, Siren, Star, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../context/I18nContext';

const ICONS = [Siren, CreditCard, MapPin, KeyRound, ClipboardCheck, WifiOff];

// a fixed, made-up QR-like pattern (decorative only)
const QR = Array.from({ length: 81 }, (_, i) => {
  const x = i % 9, y = Math.floor(i / 9);
  const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
  return corner ? (x % 2 === 1 && y % 2 === 1 ? 0 : 1) : (x * 7 + y * 13 + x * y) % 3 === 0 ? 1 : 0;
});

/* ---- one animated scene per feature; they replay each time their slide comes round ---- */
function SceneSos({ t }) {
  return (
    <div className="fs-phone">
      <div className="fs-map"><span className="fs-road a" /><span className="fs-road b" /></div>
      <div className="fs-pin"><i /><i /><i /><MapPin size={42} /></div>
      <div className="fs-chip fs-loc"><BadgeCheck size={14} /> {t('fs.located')}</div>
      <button type="button" tabIndex={-1} className="fs-sos">SOS</button>
    </div>
  );
}

function ScenePay({ t, perKm }) {
  return (
    <div className="fs-pay">
      <div className="fs-qr">
        {QR.map((on, i) => <span key={i} className={on ? 'on' : ''} />)}
        <i className="fs-scan" />
      </div>
      <div className="fs-pay-side">
        <small>{t('fs.scan')}</small>
        <b className="fs-amount">{perKm}</b>
        <div className="fs-wallets"><span className="esewa">eSewa</span><span className="khalti">Khalti</span></div>
        <div className="fs-chip ok"><BadgeCheck size={14} /> {t('fs.paid')}</div>
      </div>
    </div>
  );
}

const OFFERS = [
  { name: 'Himal Auto Works', rating: '4.9', eta: 12, price: 'NPR 1,200' },
  { name: 'Prithvi Garage', rating: '4.7', eta: 18, price: 'NPR 1,050' },
  { name: 'Bagmati Towing', rating: '4.6', eta: 25, price: 'NPR 1,400' },
];
function SceneOffers({ t }) {
  return (
    <div className="fs-offers">
      {OFFERS.map((o, i) => (
        <div key={o.name} className={`fs-offer${i === 0 ? ' best' : ''}`} style={{ animationDelay: `${0.15 + i * 0.22}s` }}>
          <span className="fs-avatar">{o.name[0]}</span>
          <span className="fs-offer-main"><b>{o.name}</b><small><Star size={12} /> {o.rating} · {o.eta} {t('fs.min')}</small></span>
          <span className="fs-price">{o.price}</span>
          {i === 0 && <em>{t('fs.best')}</em>}
        </div>
      ))}
    </div>
  );
}

function SceneOtp({ t }) {
  return (
    <div className="fs-otp">
      <small>{t('req.otpTitle')}</small>
      <div className="fs-digits">{['4', '8', '2', '7'].map((d, i) => <span key={i} style={{ animationDelay: `${0.3 + i * 0.35}s` }}>{d}</span>)}</div>
      <div className="fs-chip ok fs-started"><BadgeCheck size={14} /> {t('fs.started')}</div>
    </div>
  );
}

function SceneBill({ t }) {
  const rows = [[t('fs.parts'), '850'], [t('fs.labour'), '500'], [t('fs.travel'), '300'], [t('fs.advance'), '−600']];
  return (
    <div className="fs-bill">
      <div className="fs-bill-head"><ClipboardCheck size={18} /> {t('fs.invoice')} <small>#SA-2481</small></div>
      {rows.map(([k, v], i) => <div key={k} className="fs-row" style={{ animationDelay: `${0.2 + i * 0.25}s` }}><span>{k}</span><b>{v}</b></div>)}
      <div className="fs-row total" style={{ animationDelay: '1.3s' }}><span>{t('fs.total')}</span><b>NPR 1,050</b></div>
    </div>
  );
}

function SceneOffline({ t }) {
  return (
    <div className="fs-phone offline">
      <div className="fs-status"><span className="fs-bars"><i /><i /><i /><i /></span><WifiOff size={14} /> {t('fs.noSignal')}</div>
      <div className="fs-sms"><MessageSquareText size={16} /> SOS · 27.70, 85.32 · {t('issue.flat_tire')}</div>
      <div className="fs-chip ok fs-sent"><BadgeCheck size={14} /> {t('fs.smsSent')}</div>
      <div className="fs-call"><Phone size={16} /> {t('fs.call')}</div>
    </div>
  );
}

const SCENES = [SceneSos, ScenePay, SceneOffers, SceneOtp, SceneBill, SceneOffline];

/** Features as a looping slider: animated scene + text, with a tab rail like "How it works". */
export default function FeatureSlider({ perKm, seconds = 5 }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const slideMs = Math.round(seconds * 1000);
  const touch = useRef(null);
  const rail = useRef(null);
  const count = ICONS.length;

  // always loops; picking a slide just restarts the timer from that slide
  useEffect(() => {
    const id = setTimeout(() => setActive((i) => (i + 1) % count), slideMs);
    return () => clearTimeout(id);
  }, [active, count, slideMs]);

  // keep the active tab visible when the tab row scrolls sideways (phones); moves only the row, never the page
  useEffect(() => {
    const row = rail.current;
    const tab = row?.children[active];
    if (row && tab && row.scrollWidth > row.clientWidth) row.scrollTo({ left: tab.offsetLeft - row.offsetLeft - 8, behavior: 'smooth' });
  }, [active]);

  const go = (i) => setActive((i + count) % count);
  const pick = (i) => go(i);
  const Scene = SCENES[active];
  const Icon = ICONS[active];
  const n = active + 1;
  const counter = t('fs.counter').replace('{n}', n).replace('{total}', count);

  return (
    <div className="fs"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 45) pick(active + (dx < 0 ? 1 : -1));
      }}>
      <div className="fs-main">
        <div className="fs-stage" aria-hidden="true">
          <div className="fs-glow" />
          <div key={active} className="fs-scene"><Scene t={t} perKm={perKm} /></div>
        </div>

        <div className="fs-copy" aria-live="polite">
          <div key={active} className="fs-text">
            <div className="fs-count">
              <span>{counter}</span>
              <span className="fs-dots" aria-hidden="true">{ICONS.map((_, i) => <i key={i} className={i === active ? 'on' : i < active ? 'done' : ''} />)}</span>
            </div>
            <span className="fs-icon"><Icon size={26} /></span>
            <h3>{t(`f${n}.t`)}</h3>
            <p>{t(`f${n}.d`)}</p>
          </div>
          <div className="fs-arrows">
            <button type="button" className="round-btn" onClick={() => pick(active - 1)} aria-label={t('fs.prev')}><ChevronLeft size={20} /></button>
            <button type="button" className="round-btn" onClick={() => pick(active + 1)} aria-label={t('fs.next')}><ChevronRight size={20} /></button>
          </div>
        </div>
      </div>

      <div className="fs-tabs" role="tablist" ref={rail}>
        {ICONS.map((TabIcon, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === active} className={`fs-tab${i === active ? ' on' : ''}`} onClick={() => pick(i)}>
            <TabIcon size={18} />
            <span>{t(`f${i + 1}.t`)}</span>
            {i === active && <i key={active} className="fs-bar" style={{ animationDuration: `${slideMs}ms` }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
