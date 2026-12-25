import { CalendarClock, ChevronRight, Siren } from 'lucide-react';
import { Link } from 'react-router-dom';
import RequestProgress from '../../components/RequestProgress';
import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import { dateTime, money } from '../../lib/format';

export default function MyRequests() {
  const { t } = useI18n();
  const { data, loading, reload } = useApi('/requests/mine');
  useSocketEvent('request:update', reload);
  if (loading && !data) return <Spinner />;
  const requests = data?.requests || [];
  return (
    <>
      <div className="page-head"><div><h1>{t('nav.requests')}</h1><p>Your SOS rescues and service bookings.</p></div></div>
      <div className="card">
        {requests.length === 0 ? (
          <Empty icon={Siren} title="No requests yet"><Link className="btn primary" to="/app">Get roadside help</Link></Empty>
        ) : (
          <div className="list">
            {requests.map((r) => (
              <Link key={r._id} to={`/app/requests/${r._id}`} className="list-item">
                <div className={`lead ${r.kind === 'sos' ? 'sos' : 'brand'}`}>{r.kind === 'sos' ? <Siren size={20} /> : <CalendarClock size={20} />}</div>
                <div className="grow">
                  <div className="title">{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)}</div>
                  <small>{dateTime(r.createdAt)}{r.garage && ` · ${r.garage.name}`}{r.landmark && ` · ${r.landmark}`}</small>
                  <RequestProgress request={r} compact />
                </div>
                {r.invoice?.total ? <b>{money(r.invoice.total, r.invoice.currency)}</b> : null}
                <StatusBadge status={r.status} />
                <ChevronRight size={18} color="var(--muted)" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
