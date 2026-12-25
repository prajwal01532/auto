import { Check, ExternalLink, ReceiptText, X } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { dateTime, money } from '../../lib/format';

const TABS = [['pending_review', 'cx.payments.tab.toVerify'], ['complete', 'cx.status.verified'], ['rejected', 'cx.status.rejected'], ['', 'cx.common.all']];
const PURPOSE = { advance: 'cx.payments.purpose.advance', service: 'cx.payments.purpose.service', subscription: 'cx.payments.purpose.subscription' };
const WALLET = { esewa: 'eSewa', khalti: 'Khalti' };

export default function AdminPayments() {
  const { t } = useI18n();
  const [tab, setTab] = useState('pending_review');
  const { data, loading, reload } = useApi(`/admin/payments${tab ? `?status=${tab}` : ''}`);
  const [busy, setBusy] = useState('');
  useSocketEvent('admin:payment', reload);
  const list = data?.payments || [];

  const review = async (p, action) => {
    let note = '';
    if (action === 'reject') {
      note = window.prompt(t('cx.payments.rejectPrompt'), t('cx.payments.rejectDefault'));
      if (note === null) return;
    } else if (!window.confirm(t('cx.payments.confirm').replace('{amount}', money(p.amount)).replace('{name}', p.user?.name || p.user?.email).replace('{wallet}', WALLET[p.method] || p.method).replace('{id}', p.transactionId))) return;
    setBusy(p._id);
    try {
      await api.patch(`/admin/payments/${p._id}/review`, { action, note });
      toast.success(action === 'approve' ? t('cx.payments.verified') : t('cx.payments.rejected'));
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
        <div><h1>{t('nav.payments')}</h1><p>{t('cx.payments.sub')}</p></div>
      </div>
      <div className="card">
        <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>)}</div>
        {tab === 'pending_review' && list.length > 0 && (
          <div className="banner warn mb"><span className="msg">{t('cx.payments.banner')}</span></div>
        )}
        {loading && !data ? <Spinner /> : !list.length ? <Empty icon={ReceiptText} title={tab === 'pending_review' ? t('cx.payments.emptyVerify') : t('cx.payments.empty')} /> : (
          <div className="list">
            {list.map((p) => (
              <div key={p._id} className="list-item" style={{ alignItems: 'flex-start' }}>
                {p.proof?.url
                  ? <a href={p.proof.url} target="_blank" rel="noreferrer" title={t('cx.payments.openShot')}><img className="proof-thumb" src={p.proof.url} alt={t('cx.payments.shotAlt')} /></a>
                  : <div className="lead"><ReceiptText size={20} /></div>}
                <div className="grow">
                  <div className="title">{money(p.amount)} · {WALLET[p.method] || p.method}</div>
                  <small>
                    ID <b style={{ color: 'var(--ink)' }}>{p.transactionId || '—'}</b> · {PURPOSE[p.purpose] ? t(PURPOSE[p.purpose]) : p.purpose}{p.plan && ` (${p.plan})`}<br />
                    {p.user?.name || '—'} · {p.user?.email || p.user?.phone}{p.garage?.name && ` · ${p.garage.name}`}<br />
                    {dateTime(p.createdAt)}{p.reviewNote && ` · ${p.reviewNote}`}
                  </small>
                  {p.proof?.url && <div><a className="ic" href={p.proof.url} target="_blank" rel="noreferrer" style={{ fontSize: '0.85rem' }}><ExternalLink size={13} /> {t('cx.payments.viewShot')}</a></div>}
                </div>
                <div className="stack" style={{ alignItems: 'flex-end', gap: '0.4rem' }}>
                  <StatusBadge status={p.status} />
                  {p.status === 'pending_review' && (
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn ok sm" disabled={busy === p._id} onClick={() => review(p, 'approve')}><Check size={15} /> {t('cx.payments.verify')}</button>
                      <button className="btn danger sm" disabled={busy === p._id} onClick={() => review(p, 'reject')}><X size={15} /> {t('cx.payments.reject')}</button>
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
