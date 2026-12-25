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

const METHOD = { esewa: 'eSewa', khalti: 'Khalti', bank: 'gb.earn.bank' };
const methodName = (t, m) => (m === 'bank' ? t(METHOD.bank) : METHOD[m]);

function PayoutAccount({ account, onSaved }) {
  const { t } = useI18n();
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
      toast.success(t('gb.earn.saved'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card stack" onSubmit={save}>
      <h3 className="ic" style={{ margin: 0 }}><Landmark size={18} />{t('gb.earn.account')}</h3>
      <small className="muted">{t('gb.earn.accountHint')}</small>
      <div className="chips">
        {Object.keys(METHOD).map((k) => <button type="button" key={k} className={`chip ${form.method === k ? 'on' : ''}`} onClick={() => setForm({ ...form, method: k })}>{methodName(t, k)}</button>)}
      </div>
      <div className="form-grid">
        <label className="field">{t('gb.earn.holder')}<input required value={form.accountName} onChange={set('accountName')} /></label>
        <label className="field">{form.method === 'bank' ? t('gb.earn.accNo') : t('gb.earn.walletId').replace('{method}', METHOD[form.method])}<input required value={form.accountNumber} onChange={set('accountNumber')} inputMode={form.method === 'bank' ? 'text' : 'numeric'} /></label>
        {form.method === 'bank' && <label className="field">{t('gb.earn.bankName')}<input required value={form.bankName} onChange={set('bankName')} /></label>}
      </div>
      <button className="btn primary" disabled={busy}>{busy ? t('gb.saving') : t('gb.earn.saveAccount')}</button>
    </form>
  );
}

export default function Earnings() {
  const { t } = useI18n();
  const { setGarage } = useAuth();
  const { data, loading } = useApi('/garages/me/earnings');
  const payouts = useApi('/garages/me/payouts');
  useSocketEvent('garage:payout', (p) => { toast.success(t('gb.earn.payoutReceived').replace('{amount}', money(p.amount))); payouts.reload(); });
  if ((loading && !data) || !payouts.data) return <Spinner />;
  const { today, month, allTime, daily } = data;
  const { ledger, account } = payouts.data;

  return (
    <>
      <div className="page-head"><div><h1>{t('nav.earnings')}</h1><p>{t('gb.earn.sub')}</p></div></div>
      <div className="grid grid-3 mb">
        <Stat label={t('book.today')} value={money(today.net)} sub={t('gb.earn.grossSub').replace('{n}', today.jobs).replace('{amount}', money(today.gross))} />
        <Stat label={t('gb.thisMonth')} value={money(month.net)} sub={t('gb.earn.grossSub').replace('{n}', month.jobs).replace('{amount}', money(month.gross))} />
        <Stat label={t('gb.earn.allTime')} value={money(allTime.net)} sub={t('gb.earn.commSub').replace('{n}', allTime.jobs).replace('{amount}', money(allTime.commission))} />
      </div>

      <div className="card mb payout-summary">
        <h3 className="ic"><HandCoins size={18} />{t('gb.earn.payouts')}</h3>
        <div className="kv">
          <div><b className={ledger.balance > 0 ? 'text-ok' : ''}>{money(ledger.balance)}</b><span>{ledger.balance < 0 ? t('gb.earn.owe') : t('gb.earn.toPay')}</span></div>
          <div><b>{money(ledger.paidOut)}</b><span>{t('gb.earn.paidOut')}</span></div>
          <div><b>{money(ledger.collected)}</b><span>{t('gb.earn.collected')}</span></div>
          <div><b>{money(ledger.cashWithGarage)}</b><span>{t('gb.earn.cash')}</span></div>
        </div>
        {ledger.pendingVerification > 0 && <div className="banner info mt">{t('gb.earn.pendingVerify').replace('{amount}', money(ledger.pendingVerification))}</div>}
        {!account?.method && <div className="banner warn mt">{t('gb.earn.addAccount')}</div>}
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <h3>{t('gb.earn.settlement')}</h3>
            {ledger.jobs.length === 0 ? <p className="muted">{t('gb.earn.noJobs')}</p> : (
              <div className="rate-list">
                {ledger.jobs.map((j) => (
                  <div key={j.request} className="rate-row">
                    <div className="rate-name">
                      <b>{jobLabel(t, j.title)} <small className="muted">· {dateOnly(j.date)}</small></b>
                      <small>
                        {j.status === 'cancelled' ? `${t('gb.earn.cancelledHired')} · ` : j.total ? `${t('gb.earn.bill').replace('{amount}', money(j.total))} · ` : ''}
                        {t('gb.earn.qr').replace('{amount}', money(j.collected))}{j.pending > 0 && ` ${t('gb.earn.verifyingAmt').replace('{amount}', money(j.pending))}`}{j.cash ? ` · ${t('gb.earn.cashAmt').replace('{amount}', money(j.cash))}` : ''} · {t('gb.earn.commAmt').replace('{amount}', money(j.commission))}
                      </small>
                    </div>
                    <div style={{ textAlign: 'right' }}><span className="rate-price">{j.pending > 0 ? '—' : money(j.owed)}</span><br /><small className="muted">{j.pending > 0 ? t('gb.earn.verifying') : t('gb.earn.share')}</small></div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card">
            <h3>{t('gb.earn.last30')}</h3>
            <BarChart data={daily} valueKey="net" format={(v) => money(v)} />
            <div className="row between"><small>{daily[0]?._id}</small><small>{daily[daily.length - 1]?._id}</small></div>
          </div>
        </div>
        <div className="stack">
          <PayoutAccount account={account} onSaved={(g) => { setGarage(g); payouts.reload(); }} />
          <div className="card">
            <h3>{t('gb.earn.history')}</h3>
            {payouts.data.payouts.length === 0 ? <p className="muted">{t('gb.earn.noPayouts')}</p> : (
              <div className="rate-list">
                {payouts.data.payouts.map((p) => (
                  <div key={p._id} className="rate-row">
                    <div className="rate-name"><b>{money(p.amount)}</b><small>{methodName(t, p.method)} {p.accountNumber} · {t('gb.earn.txn').replace('{id}', p.transactionId)}{p.note && ` · ${p.note}`}</small></div>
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
