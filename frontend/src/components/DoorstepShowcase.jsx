import { CalendarClock, Check, Home, QrCode, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext';
import { DOORSTEP_SERVICES } from '../lib/constants';

// Labels on the car for each service. x/y are in the drawing's 600×300 grid; dy moves the label up (−) or down (+);
// ax anchors it: c = centred, l = label to the left of the dot, r = label to the right.
const PARTS = {
  periodic_servicing: [
    { k: 'part.oil', x: 476, y: 190, dy: -46, ax: 'l' },
    { k: 'part.plugs', x: 508, y: 178, dy: -62, ax: 'r' },
    { k: 'part.filter', x: 520, y: 200, dy: 44, ax: 'r' },
  ],
  minor_repair: [
    { k: 'part.dent', x: 250, y: 196, dy: -44, ax: 'c' },
    { k: 'part.mirror', x: 430, y: 152, dy: -40, ax: 'l' },
    { k: 'part.lights', x: 549, y: 190, dy: -44, ax: 'r' },
    { k: 'part.brakes', x: 165, y: 228, dy: 52, ax: 'c' },
  ],
  battery_tire: [
    { k: 'part.battery', x: 482, y: 186, dy: -50, ax: 'c' },
    { k: 'part.tyres', x: 460, y: 228, dy: 52, ax: 'c' },
    { k: null, x: 165, y: 228 },
  ],
  pre_trip_audit: [
    { k: 'part.brakes', x: 165, y: 228, dy: 52, ax: 'c', tick: true },
    { k: 'part.tyres', x: 460, y: 228, dy: 52, ax: 'l', tick: true },
    { k: 'part.battery', x: 482, y: 186, dy: -50, ax: 'l', tick: true },
    { k: 'part.cooling', x: 550, y: 204, dy: -70, ax: 'r', tick: true },
  ],
};

export function CarScene({ service, t }) {
  const parts = PARTS[service] || [];
  return (
    <div className={`dc-stage s-${service}`}>
      <svg viewBox="0 0 600 300" className="dc-svg" aria-hidden="true">
        {/* home parking: wall, window, door, ground and parking marks */}
        <rect x="0" y="34" width="150" height="230" rx="6" className="dc-wall" />
        <rect x="22" y="70" width="46" height="40" rx="4" className="dc-win" />
        <rect x="88" y="150" width="42" height="114" rx="4" className="dc-door" />
        <path d="M0 34 L75 6 L150 34" className="dc-roof" />
        <line x1="0" y1="264" x2="600" y2="264" className="dc-ground" />
        <path d="M200 280 L230 264 M540 280 L570 264" className="dc-mark" />

        {/* car body */}
        <path className="dc-body" d="M70 214 L70 192 Q72 173 96 169 L186 160 L240 113 Q248 105 262 105 L380 105 Q394 105 404 115 L452 160 L526 170 Q552 175 556 198 L556 214 Q556 226 545 226 L80 226 Q70 226 70 214 Z" />
        <path className="dc-glass" d="M252 119 L305 119 L305 157 L207 157 Z" />
        <path className="dc-glass" d="M317 119 L381 119 Q389 119 395 127 L424 157 L317 157 Z" />
        <line x1="311" y1="160" x2="311" y2="222" className="dc-line" />
        <rect x="324" y="170" width="18" height="5" rx="2.5" className="dc-line-fill" />
        <rect x="246" y="170" width="18" height="5" rx="2.5" className="dc-line-fill" />
        <path d="M70 186 L82 186 L82 200 L70 200 Z" className="dc-tail" />

        {/* parts that light up */}
        <g className="p p-dent"><path d="M234 188 l7 7 l6 -9 l8 8 l6 -7 l7 6" /></g>
        <g className="p p-mirror"><path d="M420 150 L437 145 L439 158 L424 160 Z" /></g>
        <g className="p p-lights"><path d="M539 180 L556 186 L556 197 L537 195 Z" /></g>
        <g className="p p-bay">
          <rect x="460" y="166" width="78" height="44" rx="8" className="bay" />
          <rect x="500" y="174" width="30" height="26" rx="4" className="engine" />
          <path d="M476 180 q6 8 0 14 q-6 -6 0 -14 z" className="oil" />
          <circle cx="508" cy="178" r="3" className="plug" /><circle cx="522" cy="178" r="3" className="plug" />
        </g>
        <g className="p p-battery">
          <rect x="470" y="178" width="26" height="18" rx="3" />
          <path d="M475 184 h6 M478 181 v6 M486 184 h6" className="sign" />
        </g>
        <g className="p p-cooling"><path d="M546 200 v12 M551 200 v12 M541 200 v12" /></g>

        {/* wheels (brake discs inside) */}
        {[165, 460].map((cx) => (
          <g key={cx} className="dc-wheel" style={{ transformOrigin: `${cx}px 228px` }}>
            <circle cx={cx} cy="228" r="34" className="tyre" />
            <circle cx={cx} cy="228" r="19" className="rim" />
            <circle cx={cx} cy="228" r="13" className="disc" />
            <path d={`M${cx - 15} 228 H${cx + 15} M${cx} 213 V243`} className="spoke" />
            <circle cx={cx} cy="228" r="4" className="hub" />
          </g>
        ))}
        <rect className="dc-scan" x="60" y="96" width="34" height="140" rx="10" />
      </svg>

      <span className="dc-tag"><Home size={13} /> {t('door.parking')}</span>
      {service === 'pre_trip_audit' && <span className="dc-tag audit"><Check size={13} /> {t('door.audit')}</span>}

      {parts.map((p, i) => (
        <span key={`${service}-${i}`} className="dc-dot" style={{ left: `${(p.x / 600) * 100}%`, top: `${(p.y / 300) * 100}%`, animationDelay: `${0.15 + i * 0.25}s` }}>
          {p.k && <i className="dc-stem" style={{ height: Math.abs(p.dy), [p.dy < 0 ? 'bottom' : 'top']: '50%' }} />}
          {p.k && (
            <span className={`dc-label ax-${p.ax}`} style={{ '--dy': `${p.dy}px`, animationDelay: `${0.25 + i * 0.25}s` }}>
              {p.tick && <Check size={13} />} {t(p.k)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

/** Doorstep services: a car in your parking; each service lights up the parts the mechanic looks after. Loops. */
export default function DoorstepShowcase({ seconds = 4.5 }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const count = DOORSTEP_SERVICES.length;
  const ms = Math.round(seconds * 1000);

  useEffect(() => {
    const id = setTimeout(() => setActive((i) => (i + 1) % count), ms);
    return () => clearTimeout(id);
  }, [active, count, ms]);

  const service = DOORSTEP_SERVICES[active].key;
  const HOW = [CalendarClock, UserCheck, QrCode];

  return (
    <div className="dc">
      <div className="dc-main">
        <div className="dc-visual">
          <CarScene key={service} service={service} t={t} />
          <ol className="dc-how">
            {HOW.map((Icon, i) => (
              <li key={i}><span className="ico"><Icon size={18} /></span><span>{t(`door.how${i + 1}`)}</span></li>
            ))}
          </ol>
        </div>

        <div className="dc-side">
          <p className="dc-pick">{t('door.pick')}</p>
          <ul className="dc-list">
            {DOORSTEP_SERVICES.map(({ key: k, Icon }, i) => (
              <li key={k} className={i === active ? 'on' : ''}>
                <button type="button" onClick={() => setActive(i)} aria-pressed={i === active}>
                  <span className="ico"><Icon size={20} /></span>
                  <span className="txt"><b>{t(`service.${k}`)}</b><small>{t(`service.${k}.desc`)}</small></span>
                </button>
                {i === active && <i key={active} className="dc-bar" style={{ animationDuration: `${ms}ms` }} />}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
