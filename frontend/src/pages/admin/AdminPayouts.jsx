import { Copy, HandCoins } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Modal, Spinner, Stat } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { jobLabel } from '../../lib/constants';
import { dateOnly, dateTime, money } from '../../lib/format';

const METHOD = { esewa: 'eSewa', khalti: 'Khalti' };
const methodName = (t, m) => (m === 'bank' ? t('ad.payouts.bank') : METHOD[m]);
const copy = (t, v) => navigator.clipboard?.writeText(v).then(() => toast.success(t('ad.payouts.copied')));

function PayoutDetail({ id, onClose, onPaid }) {
  const { t } = useI18n();
  const { data, reload } = useApi(`/admin/payouts/${id}`);
  const [amount, setAmount] = useState('');
  const [txn, setTxn] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return <Modal title={t('ad.payouts.payout')} onClose={onClose}><Spinner /></Modal>;
  const { garage: g, ledger, payouts } = data;
  const acct = g.payout || {};
  const due = Math.max(0, ledger.balance);

  const pay = async (e) => {
    e.preventDefault();
    if (!window.confirm(t('ad.payouts.confirm').replace('{amount}', money(Number(amount || due))).replace('{name}', g.name))) return;
    setBusy(true);
    try {
      await api.post('/admin/payouts', { garageId: g._id, amount: Number(amount || due), transactionId: txn, note: note || undefined });
      toast.success(t('ad.payouts.recorded'));
      setAmount(''); setTxn(''); setNote('');
      reload(); onPaid();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('ad.payouts.modalTitle').replace('{name}', g.name)} onClose={onClose}>
      <div className="stack">
        <div className="kv" style={{ marginTop: 0 }}>
          <div><b>{money(ledger.balance)}</b><span>{ledger.balance < 0 ? t('ad.payouts.garageOwes') : t('ad.payouts.balanceToPay')}</span></div>
          <div><b>{money(ledger.paidOut)}</b><span>{t('ad.paidOut')}</span></div>
          <div><b>{money(ledger.collected)}</b><span>{t('ad.qrCollected')}</span></div>
          <div><b>{money(ledger.commission)}</b><span>{t('ad.commission')}</span></div>
        </div>
        {ledger.pendingVerification > 0 && <div className="banner info">{t('ad.payouts.pendingVerify').replace('{amount}', money(ledger.pendingVerification))}</div>}

        <div className="card flat stack" style={{ padding: '0.85rem' }}>
          <h3 style={{ margin: 0 }}>{t('ad.payouts.sendTo')}</h3>
          {acct.method ? (
            <>
              <div className="row between"><span>{methodName(t, acct.method)}{acct.bankName && ` · ${acct.bankName}`}</span><b>{acct.accountName}</b></div>
              <div className="wallet-id row between">
                <span className="coords" style={{ fontSize: '1.1rem' }}>{acct.accountNumber}</span>
                <button type="button" className="btn ghost sm" onClick={() => copy(t, acct.accountNumber)}><Copy size={14} />{t('ad.payouts.copy')}</button>
              </div>
            </>
          ) : <div className="banner warn">{t('ad.payouts.noAccount')}</div>}
        </div>

        {acct.method && (
          <form className="stack" onSubmit={pay}>
            <small className="muted">{t('ad.payouts.steps').replace('{method}', methodName(t, acct.method))}</small>
            <div className="form-grid">
              <label className="field">{t('ad.payouts.amount')}<input type="number" min="1" value={amount} placeholder={String(due)} onChange={(e) => setAmount(e.target.value)} /></label>
              <label className="field">{t('ad.payouts.txn')}<input required minLength={4} value={txn} onChange={(e) => setTxn(e.target.value)} placeholder={t('ad.payouts.txnPh')} /></label>
            </div>
            <label className="field">{t('ad.payouts.note')}<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('ad.payouts.notePh')} /></label>
            <button className="btn primary lg" disabled={busy || (!amount && due <= 0)}>{busy ? t('ad.saving') : t('ad.payouts.markPaid').replace('{amount}', money(Number(amount || due)))}</button>
          </form>
        )}

        <h3 style={{ marginBottom: 0 }}>{t('ad.payouts.jobs')}</h3>
        {ledger.jobs.length === 0 ? <p className="muted">{t('ad.payouts.noJobs')}</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('ad.payouts.th.job')}</th><th className="num">{t('ad.payouts.th.bill')}</th><th className="num">{t('ad.payouts.th.qr')}</th><th className="num">{t('ad.payouts.th.comm')}</th><th className="num">{t('ad.payouts.th.owed')}</th></tr></thead>
            <tbody>{ledger.jobs.map((j) => (
              <tr key={j.request}>
                <td>{jobLabel(t, j.title)}<br /><small className="muted">{dateOnly(j.date)}{j.status === 'cancelled' ? ` · ${t('status.cancelled')}` : j.cash ? ` · ${t('ad.payouts.cash').replace('{amount}', money(j.cash))}` : ''}</small></td>
                <td className="num">{j.total ? money(j.total) : '—'}</td>
                <td className="num">{money(j.collected)}</td>
                <td className="num">{money(j.commission)}</td>
                <td className="num"><b>{money(j.owed)}</b></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}

        <h3 style={{ marginBottom: 0 }}>{t('ad.payouts.history')}</h3>
        {payouts.length === 0 ? <p className="muted">{t('ad.payouts.noneYet')}</p> : (
          <div className="rate-list">
            {payouts.map((p) => (
              <div key={p._id} className="rate-row">
                <div className="rate-name"><b>{money(p.amount)}</b><small>{methodName(t, p.method)} {p.accountNumber} · {t('ad.payouts.txnRef').replace('{id}', p.transactionId)}{p.note && ` · ${p.note}`}</small></div>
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
  const { t } = useI18n();
  const { data, loading, reload } = useApi('/admin/payouts');
  const [openId, setOpenId] = useState(null);
  if (loading && !data) return <Spinner />;
  const { garages, totals } = data;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('ad.payouts.title')}</h1>
          <p>{t('ad.payouts.sub')}</p>
        </div>
      </div>
      <div className="grid grid-3 mb">
        <Stat label={t('ad.payouts.toPay')} value={money(totals.balance)} />
        <Stat label={t('ad.paidOut')} value={money(totals.paidOut)} />
        <Stat label={t('ad.payouts.qrForJobs')} value={money(totals.collected)} />
      </div>
      <div className="card">
        {garages.length === 0 ? <Empty icon={HandCoins} title={t('ad.payouts.emptyTitle')}>{t('ad.payouts.emptyText')}</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('ad.garage')}</th><th>{t('ad.payouts.th.account')}</th><th className="num">{t('ad.qrCollected')}</th><th className="num">{t('ad.commission')}</th><th className="num">{t('ad.paidOut')}</th><th className="num">{t('ad.payouts.th.balance')}</th><th /></tr></thead>
            <tbody>{garages.map((r) => (
              <tr key={r.garage._id}>
                <td><b>{r.garage.name}</b><br /><small>{t('ad.payouts.jobCount').replace('{n}', r.jobs)}{r.lastPayoutAt && t('ad.payouts.lastPaid').replace('{date}', dateOnly(r.lastPayoutAt))}</small></td>
                <td>{r.garage.payout?.method ? <small>{methodName(t, r.garage.payout.method)} · {r.garage.payout.accountNumber}</small> : <span className="badge warn">{t('ad.payouts.notAdded')}</span>}</td>
                <td className="num">{money(r.collected)}</td>
                <td className="num">{money(r.commission)}</td>
                <td className="num">{money(r.paidOut)}</td>
                <td className="num"><b className={r.balance > 0 ? 'text-ok' : r.balance < 0 ? 'text-danger' : ''}>{money(r.balance)}</b></td>
                <td><button className={`btn sm ${r.balance > 0 ? 'primary' : ''}`} onClick={() => setOpenId(r.garage._id)}>{r.balance > 0 ? t('ad.payouts.pay') : t('ad.payouts.view')}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {openId && <PayoutDetail id={openId} onClose={() => setOpenId(null)} onPaid={reload} />}
    </>
  );
}
