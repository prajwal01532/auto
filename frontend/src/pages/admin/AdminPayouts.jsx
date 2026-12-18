import { Copy, HandCoins } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Modal, Spinner, Stat } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { jobLabel } from '../../lib/constants';
import { dateOnly, dateTime, money } from '../../lib/format';

const METHOD = { esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank' };
const copy = (v) => navigator.clipboard?.writeText(v).then(() => toast.success('Copied'));

function PayoutDetail({ id, onClose, onPaid }) {
  const { t } = useI18n();
  const { data, reload } = useApi(`/admin/payouts/${id}`);
  const [amount, setAmount] = useState('');
  const [txn, setTxn] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return <Modal title="Payout" onClose={onClose}><Spinner /></Modal>;
  const { garage: g, ledger, payouts } = data;
  const acct = g.payout || {};
  const due = Math.max(0, ledger.balance);

  const pay = async (e) => {
    e.preventDefault();
    if (!window.confirm(`Record ${money(Number(amount || due))} sent to ${g.name}? Only do this after the money has been sent.`)) return;
    setBusy(true);
    try {
      await api.post('/admin/payouts', { garageId: g._id, amount: Number(amount || due), transactionId: txn, note: note || undefined });
      toast.success('Payout recorded. The garage has been notified.');
      setAmount(''); setTxn(''); setNote('');
      reload(); onPaid();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Payout · ${g.name}`} onClose={onClose}>
      <div className="stack">
        <div className="kv" style={{ marginTop: 0 }}>
          <div><b>{money(ledger.balance)}</b><span>{ledger.balance < 0 ? 'Garage owes (cash commission)' : 'Balance to pay'}</span></div>
          <div><b>{money(ledger.paidOut)}</b><span>Paid out</span></div>
          <div><b>{money(ledger.collected)}</b><span>QR collected</span></div>
          <div><b>{money(ledger.commission)}</b><span>Commission</span></div>
        </div>
        {ledger.pendingVerification > 0 && <div className="banner info">{money(ledger.pendingVerification)} is still waiting for payment verification and is not counted yet.</div>}

        <div className="card flat stack" style={{ padding: '0.85rem' }}>
          <h3 style={{ margin: 0 }}>Send to</h3>
          {acct.method ? (
            <>
              <div className="row between"><span>{METHOD[acct.method]}{acct.bankName && ` · ${acct.bankName}`}</span><b>{acct.accountName}</b></div>
              <div className="wallet-id row between">
                <span className="coords" style={{ fontSize: '1.1rem' }}>{acct.accountNumber}</span>
                <button type="button" className="btn ghost sm" onClick={() => copy(acct.accountNumber)}><Copy size={14} />Copy</button>
              </div>
            </>
          ) : <div className="banner warn">This garage has not added a payout account yet. Ask them to add it under Earnings.</div>}
        </div>

        {acct.method && (
          <form className="stack" onSubmit={pay}>
            <small className="muted">1. Send the money from your {METHOD[acct.method]} app. 2. Enter the transaction ID here to record it.</small>
            <div className="form-grid">
              <label className="field">Amount (NPR)<input type="number" min="1" value={amount} placeholder={String(due)} onChange={(e) => setAmount(e.target.value)} /></label>
              <label className="field">Transaction ID<input required minLength={4} value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="From your wallet receipt" /></label>
            </div>
            <label className="field">Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Week 51 settlement" /></label>
            <button className="btn primary lg" disabled={busy || (!amount && due <= 0)}>{busy ? 'Saving…' : `Mark ${money(Number(amount || due))} as paid`}</button>
          </form>
        )}

        <h3 style={{ marginBottom: 0 }}>Jobs</h3>
        {ledger.jobs.length === 0 ? <p className="muted">No finished jobs.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Job</th><th className="num">Bill</th><th className="num">QR</th><th className="num">Comm.</th><th className="num">Owed</th></tr></thead>
            <tbody>{ledger.jobs.map((j) => (
              <tr key={j.request}>
                <td>{jobLabel(t, j.title)}<br /><small className="muted">{dateOnly(j.date)}{j.status === 'cancelled' ? ' · cancelled' : j.cash ? ` · ${money(j.cash)} cash` : ''}</small></td>
                <td className="num">{j.total ? money(j.total) : '—'}</td>
                <td className="num">{money(j.collected)}</td>
                <td className="num">{money(j.commission)}</td>
                <td className="num"><b>{money(j.owed)}</b></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}

        <h3 style={{ marginBottom: 0 }}>Payout history</h3>
        {payouts.length === 0 ? <p className="muted">None yet.</p> : (
          <div className="rate-list">
            {payouts.map((p) => (
              <div key={p._id} className="rate-row">
                <div className="rate-name"><b>{money(p.amount)}</b><small>{METHOD[p.method]} {p.accountNumber} · Txn {p.transactionId}{p.note && ` · ${p.note}`}</small></div>
                <small className="muted">{dateTime(p.createdAt)}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function AdminPayouts() {
  const { data, loading, reload } = useApi('/admin/payouts');
  const [openId, setOpenId] = useState(null);
  if (loading && !data) return <Spinner />;
  const { garages, totals } = data;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Garage payouts</h1>
          <p>Travelers pay the platform by QR. Send each garage its share (QR collected − commission), then record the transaction here.</p>
        </div>
      </div>
      <div className="grid grid-3 mb">
        <Stat label="To pay garages" value={money(totals.balance)} />
        <Stat label="Paid out" value={money(totals.paidOut)} />
        <Stat label="QR collected for jobs" value={money(totals.collected)} />
      </div>
      <div className="card">
        {garages.length === 0 ? <Empty icon={HandCoins} title="Nothing to settle yet">Garages appear here after their first finished job.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Garage</th><th>Payout account</th><th className="num">QR collected</th><th className="num">Commission</th><th className="num">Paid out</th><th className="num">Balance</th><th /></tr></thead>
            <tbody>{garages.map((r) => (
              <tr key={r.garage._id}>
                <td><b>{r.garage.name}</b><br /><small>{r.jobs} jobs{r.lastPayoutAt && ` · last paid ${dateOnly(r.lastPayoutAt)}`}</small></td>
                <td>{r.garage.payout?.method ? <small>{METHOD[r.garage.payout.method]} · {r.garage.payout.accountNumber}</small> : <span className="badge warn">Not added</span>}</td>
                <td className="num">{money(r.collected)}</td>
                <td className="num">{money(r.commission)}</td>
                <td className="num">{money(r.paidOut)}</td>
                <td className="num"><b className={r.balance > 0 ? 'text-ok' : r.balance < 0 ? 'text-danger' : ''}>{money(r.balance)}</b></td>
                <td><button className={`btn sm ${r.balance > 0 ? 'primary' : ''}`} onClick={() => setOpenId(r.garage._id)}>{r.balance > 0 ? 'Pay' : 'View'}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {openId && <PayoutDetail id={openId} onClose={() => setOpenId(null)} onPaid={reload} />}
    </>
  );
}
