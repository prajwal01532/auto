import { HandCoins, Landmark } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BarChart, Spinner, Stat } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { jobLabel } from '../../lib/constants';
import { dateOnly, dateTime, money } from '../../lib/format';

const METHOD = { esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank' };

function PayoutAccount({ account, onSaved }) {
  const [form, setForm] = useState({ method: 'esewa', accountName: '', accountNumber: '', bankName: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (account?.method) setForm({ method: account.method, accountName: account.accountName, accountNumber: account.accountNumber, bankName: account.bankName || '' }); }, [account]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.patch('/garages/me', { payout: form });
      onSaved(res.garage);
      toast.success('Payout account saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card stack" onSubmit={save}>
      <h3 className="ic" style={{ margin: 0 }}><Landmark size={18} />Payout account</h3>
      <small className="muted">Where Sahayog sends your share of the money travelers pay by QR.</small>
      <div className="chips">
        {Object.entries(METHOD).map(([k, l]) => <button type="button" key={k} className={`chip ${form.method === k ? 'on' : ''}`} onClick={() => setForm({ ...form, method: k })}>{l}</button>)}
      </div>
      <div className="form-grid">
        <label className="field">Account holder name<input required value={form.accountName} onChange={set('accountName')} /></label>
        <label className="field">{form.method === 'bank' ? 'Account number' : `${METHOD[form.method]} ID (mobile number)`}<input required value={form.accountNumber} onChange={set('accountNumber')} inputMode={form.method === 'bank' ? 'text' : 'numeric'} /></label>
        {form.method === 'bank' && <label className="field">Bank name & branch<input required value={form.bankName} onChange={set('bankName')} /></label>}
      </div>
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save account'}</button>
    </form>
  );
}

export default function Earnings() {
  const { t } = useI18n();
  const { setGarage } = useAuth();
  const { data, loading } = useApi('/garages/me/earnings');
  const payouts = useApi('/garages/me/payouts');
  useSocketEvent('garage:payout', (p) => { toast.success(`Payout received: ${money(p.amount)}`); payouts.reload(); });
  if ((loading && !data) || !payouts.data) return <Spinner />;
  const { today, month, allTime, daily } = data;
  const { ledger, account } = payouts.data;

  return (
    <>
      <div className="page-head"><div><h1>Earnings</h1><p>Net of platform commission.</p></div></div>
      <div className="grid grid-3 mb">
        <Stat label="Today" value={money(today.net)} sub={`${today.jobs} jobs · gross ${money(today.gross)}`} />
        <Stat label="This month" value={money(month.net)} sub={`${month.jobs} jobs · gross ${money(month.gross)}`} />
        <Stat label="All time" value={money(allTime.net)} sub={`${allTime.jobs} jobs · commission ${money(allTime.commission)}`} />
      </div>

      <div className="card mb payout-summary">
        <h3 className="ic"><HandCoins size={18} />Payouts from Sahayog</h3>
        <div className="kv">
          <div><b className={ledger.balance > 0 ? 'text-ok' : ''}>{money(ledger.balance)}</b><span>{ledger.balance < 0 ? 'You owe (commission on cash jobs)' : 'To be paid to you'}</span></div>
          <div><b>{money(ledger.paidOut)}</b><span>Paid to you so far</span></div>
          <div><b>{money(ledger.collected)}</b><span>Collected by QR for your jobs</span></div>
          <div><b>{money(ledger.cashWithGarage)}</b><span>Cash you collected</span></div>
        </div>
        {ledger.pendingVerification > 0 && <div className="banner info mt">{money(ledger.pendingVerification)} more is waiting for payment verification.</div>}
        {!account?.method && <div className="banner warn mt">Add your payout account below so we can send your money.</div>}
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <h3>Job settlement</h3>
            {ledger.jobs.length === 0 ? <p className="muted">No finished jobs yet.</p> : (
              <div className="rate-list">
                {ledger.jobs.map((j) => (
                  <div key={j.request} className="rate-row">
                    <div className="rate-name">
                      <b>{jobLabel(t, j.title)} <small className="muted">· {dateOnly(j.date)}</small></b>
                      <small>
                        {j.status === 'cancelled' ? 'Cancelled after you were hired · ' : j.total ? `Bill ${money(j.total)} · ` : ''}
                        QR {money(j.collected)}{j.pending > 0 && ` (+${money(j.pending)} verifying)`}{j.cash ? ` · cash ${money(j.cash)}` : ''} · commission {money(j.commission)}
                      </small>
                    </div>
                    <div style={{ textAlign: 'right' }}><span className="rate-price">{j.pending > 0 ? '—' : money(j.owed)}</span><br /><small className="muted">{j.pending > 0 ? 'verifying' : 'your share'}</small></div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card">
            <h3>Last 30 days (net)</h3>
            <BarChart data={daily} valueKey="net" format={(v) => money(v)} />
            <div className="row between"><small>{daily[0]?._id}</small><small>{daily[daily.length - 1]?._id}</small></div>
          </div>
        </div>
        <div className="stack">
          <PayoutAccount account={account} onSaved={(g) => { setGarage(g); payouts.reload(); }} />
          <div className="card">
            <h3>Payout history</h3>
            {payouts.data.payouts.length === 0 ? <p className="muted">No payouts yet.</p> : (
              <div className="rate-list">
                {payouts.data.payouts.map((p) => (
                  <div key={p._id} className="rate-row">
                    <div className="rate-name"><b>{money(p.amount)}</b><small>{METHOD[p.method]} {p.accountNumber} · Txn {p.transactionId}{p.note && ` · ${p.note}`}</small></div>
                    <small className="muted">{dateTime(p.createdAt)}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
