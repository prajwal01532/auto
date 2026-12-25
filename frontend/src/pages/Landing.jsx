import { ArrowRight, BadgeCheck, Clock, KeyRound, Navigation, QrCode, ShieldCheck, Siren } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PublicNav from '../components/PublicNav';
import SiteFooter from '../components/SiteFooter';
import HowItWorks from '../components/HowItWorks';
import FeatureSlider from '../components/FeatureSlider';
import Slider from '../components/Slider';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useApi } from '../hooks/useApi';
import { DOORSTEP_SERVICES } from '../lib/constants';
import { DEFAULT_SLIDES } from '../lib/defaultSlides';
import { money } from '../lib/format';

const STRIP = [
  { Icon: Clock, k: 'sos' },
  { Icon: BadgeCheck, k: 'verified' },
  { Icon: Navigation, k: 'track' },
  { Icon: QrCode, k: 'pay' },
];


export default function Landing() {
  const { user } = useAuth();
  const { t, site } = useI18n();
  const show = site.sections;
  const { hash } = useLocation();
  const { data } = useApi('/settings/public');
  const s = data?.settings;

  // Admin slides win; the built-in slides fill in until the admin adds some (or if the API is unreachable).
  const { data: slideRes, loading: slidesLoading } = useApi('/slides');
  const adminSlides = slideRes?.slides || [];
  const builtIn = DEFAULT_SLIDES.map((d) => {
    const k = d._id.replace('default-', '');
    return { ...d, title: t(`slide.${k}.title`), subtitle: t(`slide.${k}.subtitle`), ctaLabel: t(`slide.${k}.cta`) };
  });
  const slides = adminSlides.length ? adminSlides : builtIn;

  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, slidesLoading]);

  const perKm = s ? ' ' + t('step3.perKm').replace('{amount}', money(s.perKmRate, s.currency)) : '';
  const steps = [1, 2, 3, 4, 5].map((n) => ({ title: t(`step${n}.t`) + (n === 3 ? perKm : ''), text: t(`step${n}.d`) }));

  return (
    <>
      <PublicNav />

      <section className="hero">
        <div className={`hero-inner${show.slider ? '' : ' solo'}`}>
          <div>
            <div className="eyebrow">{t('hero.eyebrow')}</div>
            <h1>{t('hero.title')}</h1>
            <p className="lead">{t('hero.lead')}</p>
            <div className="cta-row">
              {user ? (
                <Link className="btn primary lg" to={homeFor(user)}>{t('hero.dashboard')}</Link>
              ) : (
                <>
                  <Link className="btn primary lg" to="/login"><Siren size={20} /> {t('hero.cta')}</Link>
                  <Link className="btn ghost lg" to="/login?role=garage">{t('hero.join')}</Link>
                </>
              )}
            </div>
            <div className="trust-row">
              <span><ShieldCheck size={16} /> {t('trust.verified')}</span>
              <span><KeyRound size={16} /> {t('trust.otp')}</span>
              <span><QrCode size={16} /> eSewa · Khalti</span>
            </div>
          </div>
          {show.slider && (slidesLoading ? <div className="slider skeleton" aria-hidden="true" /> : <Slider slides={slides} />)}
        </div>
      </section>

      {show.strip && <div className="strip">
        {STRIP.map(({ Icon, k }) => (
          <div key={k} className="strip-card">
            <span className="ico"><Icon size={22} /></span>
            <span><b>{t(`strip.${k}.t`)}</b><small>{t(`strip.${k}.s`)}</small></span>
          </div>
        ))}
      </div>}

      {show.how && <section className="section" id="how">
        <div className="section-head">
          <div>
            <div className="eyebrow">{t('how.eyebrow')}</div>
            <h2>{t('how.title')}</h2>
          </div>
          <p className="muted">{t('how.sub')}</p>
        </div>
        <HowItWorks steps={steps} seconds={site.autoplay.howSeconds} />
      </section>}

      {show.features && <section id="features" className="section">
        <div className="section-head">
          <div>
            <div className="eyebrow">{t('features.eyebrow')}</div>
            <h2>{t('features.title')}</h2>
          </div>
          <p className="muted">{t('features.sub')}</p>
        </div>
        <FeatureSlider perKm={t('fs.perKm').replace('{amount}', s ? money(s.perKmRate, s.currency) : 'NPR 50')} seconds={site.autoplay.featuresSeconds} />
      </section>}

      {show.why && <section className="section about">
        <img className="about-img" src={site.aboutImage?.url || '/slides/garage.svg'} alt={t('why.imgAlt')} loading="lazy" />
        <div>
          <div className="eyebrow">{t('why.eyebrow')}</div>
          <h2>{t('why.title')}</h2>
          <p className="lede">{t('why.lede')}</p>
          <ul className="ticks">{[1, 2, 3].map((n) => <li key={n}><BadgeCheck size={18} />{t(`why.t${n}`)}</li>)}</ul>
          <blockquote className="pull-quote">{t('why.quote')}<cite>{t('appName')}</cite></blockquote>
          <Link className="btn" to="/login">{t('why.cta')} <ArrowRight size={16} /></Link>
        </div>
      </section>}

      {show.doorstep && <section className="section" id="doorstep">
        <div className="section-head">
          <div>
            <div className="eyebrow">{t('door.eyebrow')}</div>
            <h2>{t('door.title')}</h2>
          </div>
          <p className="muted">{t('door.sub')}</p>
        </div>
        <div className="grid grid-4">
          {DOORSTEP_SERVICES.map(({ key: k, Icon }) => (
            <div key={k} className="card feature">
              <div className="ico"><Icon size={22} /></div>
              <h3>{t(`service.${k}`)}</h3>
              <p className="muted" style={{ margin: 0 }}>{t(`service.${k}.desc`)}</p>
            </div>
          ))}
        </div>
      </section>}

      {show.garages && <section className="section" id="garages">
        <div className="card tint">
          <div className="split even">
            <div>
              <div className="eyebrow">{t('garages.eyebrow')}</div>
              <h2>{t('garages.title')}</h2>
              <p>{t('garages.text')}</p>
              <Link className="btn primary" to="/login?role=garage">{t('garages.cta')}</Link>
            </div>
            {s && (
              <div className="grid grid-2">
                <div className="card"><small>{t('plan.monthly')}</small><div className="price">{money(s.monthlyPlanPrice, s.currency)}</div><small>{t('plan.perMonth')}</small></div>
                <div className="card"><small>{t('plan.annual')}</small><div className="price">{money(s.annualPlanPrice, s.currency)}</div><small>{t('plan.perYear')}</small></div>
              </div>
            )}
          </div>
        </div>
      </section>}

      <SiteFooter />
    </>
  );
}
