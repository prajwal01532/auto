import { BadgeCheck, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext';

// small decorative QR pattern (7×7)
const QR = Array.from({ length: 49 }, (_, i) => {
  const x = i % 7, y = Math.floor(i / 7);
  const corner = (x < 2 && y < 2) || (x > 4 && y < 2) || (x < 2 && y > 4);
  return corner || (x * 5 + y * 3 + x * y) % 3 === 0;
});

/** Clock with moving hands; the sky turns from day to night and back. */
function SosVisual({ t }) {
  return (
    <div className="ql-sky">
      <span className="ql-sun"><Sun size={22} /></span>
      <span className="ql-moon"><Moon size={20} /></span>
      <div className="ql-clock">
        {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 30}deg)` }} />)}
        <span className="ql-hand h" /><span className="ql-hand m" />
        <b>24/7</b>
      </div>
      <span className="ql-sos">SOS</span>
      <span className="ql-daynight"><em className="d">{t('quick.day')}</em><em className="n">{t('quick.night')}</em></span>
    </div>
  );
}

/** ID card being checked, and a shield whose tick draws itself. */
function VerifiedVisual({ t }) {
  return (
    <div className="ql-kyc">
      <div className="ql-id">
        <span className="ql-face" />
        <span className="ql-lines"><i /><i /><i /></span>
        <span className="ql-scanline" />
      </div>
      <div className="ql-shield">
        <svg viewBox="0 0 48 56" aria-hidden="true">
          <path d="M24 3 L44 10 V27 C44 40 35 49 24 53 C13 49 4 40 4 27 V10 Z" className="s" />
          <path d="M14 28 L21 35 L35 20" className="tick" />
        </svg>
      </div>
      <span className="ql-chip ok"><BadgeCheck size={13} /> {t('quick.kyc')}</span>
    </div>
  );
}

/** Mechanic's car driving along a route to your pin, with the minutes counting down. */
function TrackVisual({ t }) {
  const [min, setMin] = useState(12);
  useEffect(() => {
    // 12 → 1 in step with the 6-second drive below
    const id = setInterval(() => setMin((m) => (m <= 1 ? 12 : m - 1)), 500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="ql-map">
      <svg viewBox="0 0 240 140" aria-hidden="true">
        <path id="ql-route" d="M20 118 C 70 118, 70 40, 120 60 S 190 100, 214 40" className="route-bg" />
        <path d="M20 118 C 70 118, 70 40, 120 60 S 190 100, 214 40" className="route" />
        <path d="M214 40 c-7 -9 -11 -13 -11 -19 a11 11 0 1 1 22 0 c0 6 -4 10 -11 19z" className="pin" />
        <circle cx="214" cy="21" r="4" fill="#fff" />
        <g className="mech">
          <circle r="11" className="ring" />
          <circle r="7" className="dot" />
          <animateMotion dur="6s" repeatCount="indefinite" rotate="0"><mpath href="#ql-route" /></animateMotion>
        </g>
      </svg>
      <span className="ql-chip eta">{t('quick.eta').replace('{n}', min)}</span>
    </div>
  );
}

/** Phone with a QR being scanned, wallet names taking turns, then "Paid". */
function PayVisual({ t }) {
  return (
    <div className="ql-pay">
      <div className="ql-phone">
        <div className="ql-qr">{QR.map((on, i) => <span key={i} className={on ? 'on' : ''} />)}<i className="ql-beam" /></div>
        <span className="ql-chip ok ql-paid"><BadgeCheck size={13} /> {t('quick.paid')}</span>
      </div>
      <div className="ql-wallets"><span className="esewa">eSewa</span><span className="khalti">Khalti</span><span className="cash">{t('quick.cash')}</span></div>
    </div>
  );
}

const CARDS = [
  { k: 'sos', Visual: SosVisual },
  { k: 'verified', Visual: VerifiedVisual },
  { k: 'track', Visual: TrackVisual },
  { k: 'pay', Visual: PayVisual },
];

/** "Quick look": four cards, each with a small looping animation that shows the point at a glance. */
export default function QuickLook() {
  const { t } = useI18n();
  return (
    <div className="ql">
      {CARDS.map(({ k, Visual }, i) => (
        <article key={k} className="ql-card" style={{ animationDelay: `${i * 0.1}s` }}>
          <div className="ql-visual" aria-hidden="true"><Visual t={t} /></div>
          <div className="ql-text">
            <span className="ql-num">{i + 1}</span>
            <div><h3>{t(`strip.${k}.t`)}</h3><p>{t(`strip.${k}.s`)}</p></div>
          </div>
        </article>
      ))}
    </div>
  );
}
