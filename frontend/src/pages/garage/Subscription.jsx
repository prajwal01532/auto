import { CheckCircle2, Hourglass, Receipt, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import QrPay from '../../components/QrPay';
import { Empty, Modal, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { dateOnly, dateTime, daysUntil, money } from '../../lib/format';

export default function Subscription() {
  const { garage } = useAuth();
  const { data: s } = useApi('/settings/public');
  const { data: pays, reload } = useApi('/payments/mine');
  const [plan, setPlan] = useState('');
  const settings = s?.settings;
  const active = garage?.subscriptionActive;

  const pending = pays?.payments?.find((p) => p.purpose === 'subscription' && p.status === 'pending_review');
  const price = plan === 'annual' ? settings?.annualPlanPrice : settings?.monthlyPlanPrice;
  const onPaid = () => {
    setPlan('');
    toast.success('Payment submitted. Your plan starts as soon as an admin verifies it.');
    reload();
  };

  return (
    <>
      <div className="page-head"><div><h1>Subscription</h1><p>An active plan keeps you visible on the live SOS map and eligible for priority dispatch.</p></div></div>
      <div className={`banner ${active ? 'ok' : 'warn'} mb`}>
        {active
          ? <span className="msg"><CheckCircle2 size={18} className="icon-inline" /><span><b>{garage.subscription.plan}</b> plan active until <b>{dateOnly(garage.subscription.expiresAt)}</b> ({daysUntil(garage.subscription.expiresAt)} days left). Renewing adds time to your current plan.</span></span>
          : <span className="msg"><TriangleAlert size={18} className="icon-inline" /><span>No active subscription. You won't receive SOS or doorstep jobs.</span></span>}
      </div>
      {pending && (
        <div className="banner info mb"><span className="msg"><Hourglass size={18} className="icon-inline" /><span>Your {pending.plan} payment of <b>{money(pending.amount)}</b> is being verified. The plan activates once an admin confirms it.</span></span></div>
      )}
      {settings && (
        <div className="grid grid-2 mb">
          <div className="card">
            <h3>Monthly Plan</h3>
            <div className="price">{money(settings.monthlyPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> / month</small></div>
            <p className="muted">Live SOS alerts, bidding, invoicing & earnings tracker.</p>
            <button className="btn ghost block" disabled={Boolean(pending)} onClick={() => setPlan('monthly')}>Pay by eSewa / Khalti QR</button>
          </div>
          <div className="card" style={{ borderColor: 'var(--brand)' }}>
            <div className="row between"><h3>Annual Pro Plan</h3><span className="badge brand">2 months free</span></div>
            <div className="price">{money(settings.annualPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> / year</small></div>
            <p className="muted">Everything in Monthly, priority dispatch, founding partner badge.</p>
            <button className="btn primary block" disabled={Boolean(pending)} onClick={() => setPlan('annual')}>Pay by eSewa / Khalti QR</button>
          </div>
        </div>
      )}
      <div className="card">
        <h3>Payment history</h3>
        {!pays?.payments?.length ? <Empty icon={Receipt} title="No payments yet" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Purpose</th><th>Reference</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>{pays.payments.map((p) => (
              <tr key={p._id}><td>{dateTime(p.createdAt)}</td><td>{p.purpose} {p.plan && `(${p.plan})`}</td><td><small>{p.transactionId || p.refId || p.transactionUuid}</small></td><td><StatusBadge status={p.status} /></td><td className="num">{money(p.amount)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {plan && settings && (
        <Modal title={plan === 'annual' ? 'Annual Pro plan' : 'Monthly plan'} onClose={() => setPlan('')}>
          <QrPay purpose="subscription" plan={plan} amount={price} currency={settings.currency} onDone={onPaid} />
        </Modal>
      )}
    </>
  );
}
