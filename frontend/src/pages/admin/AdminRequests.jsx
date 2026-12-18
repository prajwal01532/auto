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
      <div className="page-head"><div><h1>All requests</h1></div>
        <div className="row">
          <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ flex: '1 1 140px' }}><option value="">All types</option><option value="sos">SOS</option><option value="doorstep">Doorstep</option></select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ flex: '1 1 160px' }}>
            <option value="">All statuses</option><option value="active">Active</option>
            {['awaiting_payment', 'open', 'assigned', 'en_route', 'in_progress', 'invoiced', 'completed', 'cancelled', 'expired'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="card">
        {loading && !data ? <Spinner /> : !data?.requests?.length ? <Empty title="No requests" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Created</th><th>Type</th><th>Traveler</th><th>Garage</th><th>Source</th><th>Status</th><th>Payment</th><th className="num">Total</th><th className="num">Commission</th><th>Rating</th></tr></thead>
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
