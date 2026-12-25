import { BadgeCheck, BellRing, Check, MapPin, ReceiptText, Send, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';
import { money } from '../lib/format';

const BENEFITS = [BadgeCheck, BellRing, Send, ReceiptText];
const BARS = [38, 55, 46, 72, 60, 88, 76];

/** Looping mock of the garage app: a job alert arrives, the offer is sent, earnings grow. */
function DashboardMock({ t, currency }) {
  return (
    <div className="gs-device" aria-hidden="true">
      <div className="gs-top">
        <b>{t('garages.ui.dash')}</b>
        <span className="gs-verified"><BadgeCheck size={13} /> {t('garages.ui.verified')}</span>
      </div>

      <div className="gs-alert">
        <span className="gs-ping"><BellRing size={18} /></span>
        <span className="gs-alert-main">
          <b>{t('garages.ui.new')}</b>
          <small><MapPin size={12} /> {t('garages.ui.job')}</small>
        </span>
        <span className="gs-send">
          <span className="a"><Send size={13} /> {t('garages.ui.send')}</span>
          <span className="b"><Check size={13} /> {t('garages.ui.sent')}</span>
        </span>
      </div>

      <div className="gs-earn">
        <div className="gs-earn-head">
          <span><small>{t('garages.ui.week')}</small><b>{money(18400, currency)}</b></span>
          <span className="gs-up"><TrendingUp size={14} /> +18%</span>
        </div>
        <div className="gs-bars">{BARS.map((h, i) => <i key={i} style={{ '--h': `${h}%`, animationDelay: `${i * 0.08}s` }} />)}</div>
      </div>
    </div>
  );
}

/** "For garages": benefits with icons, the plan prices and a live-looking dashboard. */
export default function GarageShowcase({ settings }) {
  const { t } = useI18n();
  const currency = settings?.currency || 'NPR';
  return (
    <div className="card tint gs">
      <div className="gs-copy">
        <div className="eyebrow">{t('garages.eyebrow')}</div>
        <h2>{t('garages.title')}</h2>
        <p>{t('garages.text')}</p>
        <ul className="gs-benefits">
          {BENEFITS.map((Icon, i) => (
            <li key={i}><span className="ico"><Icon size={18} /></span>{t(`garages.b${i + 1}`)}</li>
          ))}
        </ul>
        {settings && (
          <div className="gs-plans">
            <div className="card"><small>{t('plan.monthly')}</small><div className="price">{money(settings.monthlyPlanPrice, currency)}</div><small>{t('plan.perMonth')}</small></div>
            <div className="card"><small>{t('plan.annual')}</small><div className="price">{money(settings.annualPlanPrice, currency)}</div><small>{t('plan.perYear')}</small></div>
          </div>
        )}
        <Link className="btn primary lg" to="/login?role=garage">{t('garages.cta')}</Link>
      </div>
      <DashboardMock t={t} currency={currency} />
    </div>
  );
}
