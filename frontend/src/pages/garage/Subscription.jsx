import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { submitEsewaForm } from '../../lib/esewa';
import { dateOnly, dateTime, daysUntil, money } from '../../lib/format';

export default function Subscription() {
  const { garage } = useAuth();
  const { data: s } = useApi('/settings/public');
  const { data: pays } = useApi('/payments/mine');
  const [busy, setBusy] = useState('');
  const settings = s?.settings;
  const active = garage?.subscriptionActive;

  const buy = async (plan) => {
    setBusy(plan);
    try {
      const res = await api.post('/garages/me/subscription/checkout', { plan });
      submitEsewaForm(res.esewa);
    } catch (e) {
      toast.error(e.message);
      setBusy('');
    }
  };

  return (
    <>
      <div className="page-head"><div><h1>Subscription</h1><p>An active plan keeps you visible on the live SOS map and eligible for priority dispatch.</p></div></div>
      <div className={`banner ${active ? 'ok' : 'warn'} mb`}>
        {active
          ? <>✅ <b>{garage.subscription.plan}</b> plan active until <b>{dateOnly(garage.subscription.expiresAt)}</b> ({daysUntil(garage.subscription.expiresAt)} days left). Renewing adds time to your current plan.</>
          : <>⚠️ No active subscription — you won't receive SOS or doorstep jobs.</>}
      </div>
      {settings && (
        <div className="grid grid-2 mb">
          <div className="card">
            <h3>Monthly Plan</h3>
            <div className="price">{money(settings.monthlyPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> / month</small></div>
            <p className="muted">Live SOS alerts, bidding, invoicing & earnings tracker.</p>
            <button className="btn ghost block" disabled={Boolean(busy)} onClick={() => buy('monthly')}>{busy === 'monthly' ? 'Redirecting…' : 'Pay with eSewa'}</button>
          </div>
          <div className="card" style={{ borderColor: 'var(--brand)' }}>
            <div className="row between"><h3>Annual Pro Plan</h3><span className="badge brand">2 months free</span></div>
            <div className="price">{money(settings.annualPlanPrice, settings.currency)}<small style={{ fontSize: '1rem' }}> / year</small></div>
            <p className="muted">Everything in Monthly, priority dispatch, founding partner badge.</p>
            <button className="btn primary block" disabled={Boolean(busy)} onClick={() => buy('annual')}>{busy === 'annual' ? 'Redirecting…' : 'Pay with eSewa'}</button>
          </div>
        </div>
      )}
      <div className="card">
        <h3>Payment history</h3>
        {!pays?.payments?.length ? <Empty icon="🧾" title="No payments yet" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Purpose</th><th>Reference</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>{pays.payments.map((p) => (
              <tr key={p._id}><td>{dateTime(p.createdAt)}</td><td>{p.purpose} {p.plan && `(${p.plan})`}</td><td><small>{p.refId || p.transactionUuid}</small></td><td><StatusBadge status={p.status} /></td><td className="num">{money(p.amount)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
