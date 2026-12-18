import { Check, ExternalLink, ReceiptText, X } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { dateTime, money } from '../../lib/format';

const TABS = [['pending_review', 'To verify'], ['complete', 'Verified'], ['rejected', 'Rejected'], ['', 'All']];
const PURPOSE = { advance: 'SOS / booking advance', service: 'Final bill', subscription: 'Garage plan' };
const WALLET = { esewa: 'eSewa', khalti: 'Khalti' };

export default function AdminPayments() {
  const [tab, setTab] = useState('pending_review');
  const { data, loading, reload } = useApi(`/admin/payments${tab ? `?status=${tab}` : ''}`);
  const [busy, setBusy] = useState('');
  useSocketEvent('admin:payment', reload);
  const list = data?.payments || [];

  const review = async (p, action) => {
    let note = '';
    if (action === 'reject') {
      note = window.prompt('Why is this payment rejected? (shown on the request)', 'Not found in wallet statement');
      if (note === null) return;
    } else if (!window.confirm(`Confirm ${money(p.amount)} from ${p.user?.name || p.user?.email} appears in the ${WALLET[p.method] || p.method} statement with ID ${p.transactionId}?`)) return;
    setBusy(p._id);
    try {
      await api.patch(`/admin/payments/${p._id}/review`, { action, note });
      toast.success(action === 'approve' ? 'Payment verified' : 'Payment rejected');
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Payments</h1><p>Check each QR payment against the eSewa/Khalti statement, then verify or reject it.</p></div>
      </div>
      <div className="card">
        <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'pending_review' && list.length > 0 && (
          <div className="banner warn mb"><span className="msg">SOS advances and final bills were already accepted so help is not delayed. Rejecting one cancels the request (advance) or reopens the bill (final payment). Garage plans start only after you verify.</span></div>
        )}
        {loading && !data ? <Spinner /> : !list.length ? <Empty icon={ReceiptText} title={tab === 'pending_review' ? 'Nothing to verify' : 'No payments here'} /> : (
          <div className="list">
            {list.map((p) => (
              <div key={p._id} className="list-item" style={{ alignItems: 'flex-start' }}>
                {p.proof?.url
                  ? <a href={p.proof.url} target="_blank" rel="noreferrer" title="Open screenshot"><img className="proof-thumb" src={p.proof.url} alt="Payment screenshot" /></a>
                  : <div className="lead"><ReceiptText size={20} /></div>}
                <div className="grow">
                  <div className="title">{money(p.amount)} · {WALLET[p.method] || p.method}</div>
                  <small>
                    ID <b style={{ color: 'var(--ink)' }}>{p.transactionId || '—'}</b> · {PURPOSE[p.purpose] || p.purpose}{p.plan && ` (${p.plan})`}<br />
                    {p.user?.name || '—'} · {p.user?.email || p.user?.phone}{p.garage?.name && ` · ${p.garage.name}`}<br />
                    {dateTime(p.createdAt)}{p.reviewNote && ` · ${p.reviewNote}`}
                  </small>
                  {p.proof?.url && <div><a className="ic" href={p.proof.url} target="_blank" rel="noreferrer" style={{ fontSize: '0.85rem' }}><ExternalLink size={13} /> View screenshot</a></div>}
                </div>
                <div className="stack" style={{ alignItems: 'flex-end', gap: '0.4rem' }}>
                  <StatusBadge status={p.status} />
                  {p.status === 'pending_review' && (
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn ok sm" disabled={busy === p._id} onClick={() => review(p, 'approve')}><Check size={15} /> Verify</button>
                      <button className="btn danger sm" disabled={busy === p._id} onClick={() => review(p, 'reject')}><X size={15} /> Reject</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
