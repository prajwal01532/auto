import { BadgeCheck, BellRing, CheckCircle2, Clock3, MapPin, Siren, Wallet } from 'lucide-react';

/* Same simple side-view car the footer uses, drawn at the origin (64 x 26). */
function Car({ className, x, y, scale = 1 }) {
  return (
    <g className={className} transform={`translate(${x} ${y}) scale(${scale})`}>
      <path className="aa-car-body" d="M4 19v-5c0-1.6 1-2.6 2.6-2.9l8-1.4 6.6-5.3C22.6 3.3 24 3 25.6 3h14.6c1.8 0 3.2.7 4.3 2l5.2 6 7.4 1.3C59 12.6 60 13.7 60 15.4V19c0 .9-.7 1.6-1.6 1.6H5.6C4.7 20.6 4 19.9 4 19Z" />
      <path className="aa-car-glass" d="M24 6.5h7.5v5H18.5l4.3-3.9c.4-.7.9-1.1 1.2-1.1Zm10 0h6c.9 0 1.6.3 2.2 1l3.4 4H34Z" />
      <circle className="aa-wheel" cx="17" cy="20.5" r="4.3" />
      <circle className="aa-wheel" cx="47" cy="20.5" r="4.3" />
    </g>
  );
}

/** Workshop: the shutter rolls up, a car rises on the lift, job cards pop in. */
function GarageScene({ t }) {
  return (
    <div className="aa-scene">
      <svg viewBox="0 0 360 230" aria-hidden="true">
        <rect className="aa-ground" x="-200" y="196" width="760" height="34" />
        <path className="aa-roof" d="M58 86 180 30l122 56Z" />
        <rect className="aa-wall" x="70" y="84" width="220" height="112" />
        <rect className="aa-sign" x="140" y="52" width="80" height="22" rx="6" />
        <path className="aa-sign-ic" d="M171 63a4.5 4.5 0 0 0 6 4.2l7 7 2.6-2.6-7-7A4.5 4.5 0 0 0 175 58.4l2.8 2.8-1.8 1.8-2.8-2.8c-.5.6-.8 1.3-.9 2.1Z" />
        <rect className="aa-door" x="98" y="104" width="164" height="92" rx="4" />
        {/* inside the workshop */}
        <rect className="aa-post" x="116" y="120" width="6" height="76" rx="2" />
        <rect className="aa-post" x="238" y="120" width="6" height="76" rx="2" />
        <g className="aa-lift">
          <rect className="aa-arm" x="112" y="176" width="136" height="5" rx="2.5" />
          <Car x="128" y="150" scale={1.6} />
        </g>
        <g className="aa-tools">
          <rect x="104" y="110" width="10" height="3" rx="1.5" />
          <rect x="250" y="110" width="7" height="12" rx="2" />
        </g>
        {/* shutter that rolls up and down */}
        <g className="aa-shutter">
          <rect x="98" y="104" width="164" height="92" rx="4" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={i} x1="98" x2="262" y1={116 + i * 12} y2={116 + i * 12} />)}
        </g>
        <rect className="aa-door-frame" x="98" y="104" width="164" height="92" rx="4" />
      </svg>
      <span className="aa-chip c1"><span className="aa-chip-ic ping"><BellRing size={14} /></span><span><b>{t('auth.art.g.job')}</b><small><MapPin size={11} /> 2.4 km</small></span></span>
      <span className="aa-chip c2"><span className="aa-chip-ic ok"><CheckCircle2 size={14} /></span><b>{t('auth.art.g.sent')}</b></span>
      <span className="aa-chip c3"><span className="aa-chip-ic"><Wallet size={14} /></span><b>{t('auth.art.g.paid')}</b></span>
    </div>
  );
}

/** Road: a car with hazards on, an SOS pin pulsing, the mechanic's van driving up. */
function TravelerScene({ t }) {
  return (
    <div className="aa-scene">
      <svg viewBox="0 0 360 230" aria-hidden="true">
        <path className="aa-hill" d="M-200 150c90-30 140-10 200 0 60-40 110-46 170-20s120 14 190-24c60-30 120-10 200 10v90H-200Z" />
        <rect className="aa-road" x="-200" y="168" width="760" height="40" />
        <line className="aa-lane" x1="-200" x2="560" y1="188" y2="188" />
        <Car className="aa-stuck" x="196" y="148" scale={1.55} />
        <circle className="aa-hazard" cx="291" cy="170" r="3.2" />
        <g className="aa-van"><Car x="0" y="152" scale={1.25} /><rect className="aa-van-light" x="22" y="149" width="16" height="4" rx="2" /></g>
        <g className="aa-pin">
          <circle className="aa-pulse" cx="246" cy="112" r="14" />
          <circle className="aa-pulse d2" cx="246" cy="112" r="14" />
          <path className="aa-pin-body" d="M246 136s-17-17-17-29a17 17 0 0 1 34 0c0 12-17 29-17 29Z" />
          <circle className="aa-pin-dot" cx="246" cy="107" r="6" />
        </g>
      </svg>
      <span className="aa-chip c1"><span className="aa-chip-ic sos"><Siren size={14} /></span><b>{t('auth.art.t.sos')}</b></span>
      <span className="aa-chip c2"><span className="aa-chip-ic ok"><BadgeCheck size={14} /></span><b>{t('auth.art.t.verified')}</b></span>
      <span className="aa-chip c3"><span className="aa-chip-ic"><Clock3 size={14} /></span><span><b>{t('auth.art.t.eta')}</b><small>{t('auth.art.t.etaSub')}</small></span></span>
    </div>
  );
}

/** Left panel of the login page: an animated picture plus three plain steps for the chosen role. */
export default function AuthArt({ role, t }) {
  const g = role === 'garage';
  const p = g ? 'auth.art.g' : 'auth.art.t';
  return (
    <aside className={`aa ${g ? 'is-garage' : 'is-traveler'}`}>
      <span className="aa-eyebrow">{t(g ? 'auth.garage' : 'auth.traveler')}</span>
      <h2>{t(`${p}.title`)}</h2>
      <p>{t(`${p}.sub`)}</p>
      {g ? <GarageScene key="g" t={t} /> : <TravelerScene key="t" t={t} />}
      <ol className="aa-steps">
        {[1, 2, 3].map((n) => <li key={`${role}${n}`} style={{ '--i': n }}><span>{n}</span>{t(`${p}.s${n}`)}</li>)}
      </ol>
    </aside>
  );
}
