import { CalendarClock, Map as MapIcon, ShieldCheck, Siren } from 'lucide-react';
import { Link } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { BarChart, Spinner, Stat, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import { money, timeAgo } from '../../lib/format';

export default function AdminHome() {
  const { t } = useI18n();
  const stats = useApi('/admin/stats');
  const tele = useApi('/admin/telemetry');
  useSocketEvent('admin:request', () => { tele.reload(); stats.reload(); });
  if (!stats.data) return <Spinner />;
  const s = stats.data;
  const sos = s.revenue.commissions.sos || { commission: 0, gmv: 0, jobs: 0 };
  const door = s.revenue.commissions.doorstep || { commission: 0, gmv: 0, jobs: 0 };
  const activeCount = s.requests.filter((r) => ['awaiting_payment', 'open', 'assigned', 'en_route', 'in_progress', 'invoiced'].includes(r._id.status)).reduce((a, r) => a + r.count, 0);
  const totalIssues = s.issueBreakdown.reduce((a, r) => a + r.count, 0) || 1;
  const active = tele.data?.active || [];
  const garages = tele.data?.garages || [];

  return (
    <>
      <div className="page-head"><div><h1>Super Admin Control Center</h1><p>Live highway density, SOS telemetry and platform economics.</p></div></div>
      <div className="grid grid-4 mb">
        <Stat label="Active requests" value={activeCount} sub={s.avgSosResponseMinutes != null ? `Avg SOS response ${s.avgSosResponseMinutes} min` : 'No responses yet'} />
        <Stat label="Subscribed garages" value={s.garages.activeSubscribed} sub={`${s.garages.verified || 0} verified · ${s.garages.pending || 0} pending KYC`} />
        <Stat label="Motorists" value={s.users.traveler || 0} sub={`${s.users.garage || 0} garage accounts`} />
        <Stat label="Platform revenue" value={money(sos.commission + door.commission + s.revenue.subscriptions.total)} sub={`GMV ${money(sos.gmv + door.gmv)}`} />
      </div>
      <div className="grid grid-3 mb">
        <Stat label="SOS commissions" value={money(sos.commission)} sub={`${sos.jobs} completed rescues`} />
        <Stat label="Doorstep commissions" value={money(door.commission)} sub={`${door.jobs} completed bookings`} />
        <Stat label="SaaS subscriptions" value={money(s.revenue.subscriptions.total)} sub={`${s.revenue.subscriptions.count} payments`} />
      </div>
      {(s.garages.pending || 0) > 0 && <div className="banner warn mb"><span className="msg"><ShieldCheck size={18} className="icon-inline" /><span>{s.garages.pending} garage(s) waiting for KYC review.</span></span><Link className="btn sm primary" to="/admin/garages?status=pending">Review now</Link></div>}

      <div className="split mb">
        <div className="card">
          <div className="card-title"><h3><MapIcon size={18} />Live SOS telemetry</h3><span className="row"><span className="badge danger">● SOS</span><span className="badge">● Doorstep</span><span className="badge brand">● Garage</span></span></div>
          <MapView className="tall" center={{ lat: 27.9, lng: 84.6 }} zoom={8} follow={false} markers={[
            ...garages.map((g) => ({ id: g._id, ...toLatLng(g.location), icon: g.isOnline ? 'garage' : 'garageOff', popup: <><b>{g.name}</b><br />★ {g.rating || 'New'} · {g.isOnline ? 'Online' : 'Offline'}</> })),
            ...active.map((r) => ({ id: r._id, ...toLatLng(r.location), icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: <><b>{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)}</b><br />{t(`status.${r.status}`)} · {timeAgo(r.createdAt)}<br />{r.garage?.name}</> })),
          ]} />
        </div>
        <div className="stack">
          <div className="card">
            <h3>Breakdown hotspots (30 days)</h3>
            {s.issueBreakdown.length === 0 ? <small className="muted">No SOS yet</small> : s.issueBreakdown.map((r) => (
              <div key={r._id} style={{ marginBottom: 8 }}>
                <div className="row between"><small>{t(`issue.${r._id}`)}</small><small>{r.count}</small></div>
                <div style={{ background: 'var(--soft)', borderRadius: 4, height: 8 }}><div style={{ width: `${(r.count / totalIssues) * 100}%`, background: 'var(--sos)', height: 8, borderRadius: 4 }} /></div>
              </div>
            ))}
          </div>
          <div className="card">
            <h3>Requests per day</h3>
            <BarChart data={s.daily.map((d) => ({ ...d, total: d.sos + d.doorstep }))} valueKey="total" />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title"><h3>Active requests</h3><Link to="/admin/requests">All requests →</Link></div>
        {active.length === 0 ? <small className="muted">Nothing active right now.</small> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Type</th><th>Landmark</th><th>Garage</th><th>Age</th><th>Status</th></tr></thead>
            <tbody>{active.map((r) => (
              <tr key={r._id}><td><span className="ic">{r.kind === 'sos' ? <Siren size={16} /> : <CalendarClock size={16} />}{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)}</span></td><td>{r.landmark || '—'}</td><td>{r.garage?.name || '—'}</td><td>{timeAgo(r.createdAt)}</td><td><StatusBadge status={r.status} /></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
