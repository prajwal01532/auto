import { CalendarClock, Siren } from 'lucide-react';
import { useState } from 'react';
import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { dateTime, money } from '../../lib/format';

export default function AdminRequests() {
  const { t } = useI18n();
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const { data, loading } = useApi(`/admin/requests?kind=${kind}&status=${status}`);
  return (
    <>
      <div className="page-head"><div><h1>{t('cx.requests.title')}</h1></div>
        <div className="row">
          <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ flex: '1 1 140px' }}><option value="">{t('cx.requests.allTypes')}</option><option value="sos">SOS</option><option value="doorstep">{t('cx.requests.doorstep')}</option></select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ flex: '1 1 160px' }}>
            <option value="">{t('cx.requests.allStatuses')}</option><option value="active">{t('cx.common.active')}</option>
            {['awaiting_payment', 'open', 'assigned', 'en_route', 'in_progress', 'invoiced', 'completed', 'cancelled', 'expired'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </div>
      </div>
      <div className="card">
        {loading && !data ? <Spinner /> : !data?.requests?.length ? <Empty title={t('cx.requests.empty')} /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('cx.requests.created')}</th><th>{t('cx.requests.type')}</th><th>{t('cx.common.traveler')}</th><th>{t('cx.role.garage')}</th><th>{t('cx.requests.source')}</th><th>{t('cx.common.status')}</th><th>{t('cx.requests.payment')}</th><th className="num">{t('cx.common.total')}</th><th className="num">{t('cx.requests.commission')}</th><th>{t('cx.requests.rating')}</th></tr></thead>
            <tbody>{data.requests.map((r) => (
              <tr key={r._id}>
                <td><small>{dateTime(r.createdAt)}</small></td>
                <td><span className="ic">{r.kind === 'sos' ? <Siren size={16} /> : <CalendarClock size={16} />}{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)}</span><br /><small>{r.landmark}</small></td>
                <td>{r.traveler?.name || ''}<br /><small>{r.traveler?.phone}</small></td>
                <td>{r.garage?.name || '—'}</td>
                <td>{r.source}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{r.payment?.status === 'paid' ? <span className="badge ok">{r.payment.method}</span> : <small className="muted">{r.payment?.status}</small>}</td>
                <td className="num">{r.invoice?.total ? money(r.invoice.total) : '—'}</td>
                <td className="num">{r.invoice?.commission ? money(r.invoice.commission) : '—'}</td>
                <td>{r.review?.rating ? '★'.repeat(r.review.rating) : ''}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
