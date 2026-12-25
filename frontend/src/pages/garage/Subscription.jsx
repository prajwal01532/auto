import { CheckCircle2, Hourglass, Receipt, TriangleAlert } from 'lucide-react';
import { Fragment, useState } from 'react';
import toast from 'react-hot-toast';
import QrPay from '../../components/QrPay';
import { Empty, Modal, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { dateOnly, dateTime, daysUntil, money } from '../../lib/format';

/** Fill a translated template whose {placeholders} may be JSX (e.g. bold text). */
const fill = (tpl, vals) => tpl.split(/(\{\w+\})/).map((part, i) => {
  const m = part.match(/^\{(\w+)\}$/);
  return <Fragment key={i}>{m && m[1] in vals ? vals[m[1]] : part}</Fragment>;
});
/** Translated label for a key, falling back to the raw value when missing. */
const label = (t, key, raw) => { const v = t(key); return v === key ? raw : v; };

export default function Subscription() {
  const { garage } = useAuth();
  const { t } = useI18n();
  const { data: s } = useApi('/settings/public');
  const { data: pays, reload } = useApi('/payments/mine');
  const [plan, setPlan] = useState('');
  const settings = s?.settings;
  const active = garage?.subscriptionActive;
  const planName = (p) => label(t, `plan.${p}`, p);

  const pending = pays?.payments?.find((p) => p.purpose === 'subscription' && p.status === 'pending_review');
  const price = plan === 'annual' ? settings?.annualPlanPrice : settings?.monthlyPlanPrice;
  const onPaid = () => {
    setPlan('');
    toast.success(t('gb.sub.paid'));
    reload();
  };

  return (
    <>
      <div className="page-head"><div><h1>{t('gb.sub.title')}</h1><p>{t('gb.sub.sub')}</p></div></div>
      <div className={`banner ${active ? 'ok' : 'warn'} mb`}>
        {active
          ? <span className="msg"><CheckCircle2 size={18} className="icon-inline" /><span>{fill(t('gb.sub.active'), { plan: <b>{planName(garage.subscription.plan)}</b>, date: <b>{dateOnly(garage.subscription.expiresAt)}</b>, days: daysUntil(garage.subscription.expiresAt) })}</span></span>
          : <span className="msg"><TriangleAlert size={18} className="icon-inline" /><span>{t('gb.sub.none')}</span></span>}
      </div>
      {pending && (
        <div className="banner info mb"><span className="msg"><Hourglass size={18} className="icon-inline" /><span>{fill(t('gb.sub.pending'), { plan: planName(pending.plan), amount: <b>{money(pending.amount)}</b> })}</span></span></div>
      )}
      {settings && (
        <div className="grid grid-2 mb">
          <div className="card">
            <h3>{t('gb.sub.monthly')}</h3>
            <div className="price">{money(settings.monthlyPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> {t('gb.sub.perMonth')}</small></div>
            <p className="muted">{t('gb.sub.monthlyDesc')}</p>
            <button className="btn ghost block" disabled={Boolean(pending)} onClick={() => setPlan('monthly')}>{t('gb.sub.payQr')}</button>
          </div>
          <div className="card" style={{ borderColor: 'var(--brand)' }}>
            <div className="row between"><h3>{t('gb.sub.annual')}</h3><span className="badge brand">{t('gb.sub.free')}</span></div>
            <div className="price">{money(settings.annualPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> {t('gb.sub.perYear')}</small></div>
            <p className="muted">{t('gb.sub.annualDesc')}</p>
            <button className="btn primary block" disabled={Boolean(pending)} onClick={() => setPlan('annual')}>{t('gb.sub.payQr')}</button>
          </div>
        </div>
      )}
      <div className="card">
        <h3>{t('gb.sub.history')}</h3>
        {!pays?.payments?.length ? <Empty icon={Receipt} title={t('gb.sub.noPayments')} /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('gb.sub.date')}</th><th>{t('gb.sub.purpose')}</th><th>{t('gb.sub.reference')}</th><th>{t('gb.sub.status')}</th><th className="num">{t('gb.sub.amount')}</th></tr></thead>
            <tbody>{pays.payments.map((p) => (
              <tr key={p._id}><td>{dateTime(p.createdAt)}</td><td>{label(t, `gb.purpose.${p.purpose}`, p.purpose)} {p.plan && `(${planName(p.plan)})`}</td><td><small>{p.transactionId || p.refId || p.transactionUuid}</small></td><td><StatusBadge status={p.status} /></td><td className="num">{money(p.amount)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {plan && settings && (
        <Modal title={plan === 'annual' ? t('gb.sub.annual') : t('gb.sub.monthly')} onClose={() => setPlan('')}>
          <QrPay purpose="subscription" plan={plan} amount={price} currency={settings.currency} onDone={onPaid} />
        </Modal>
      )}
    </>
  );
}
