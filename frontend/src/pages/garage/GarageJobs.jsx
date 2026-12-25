import { CalendarClock, Siren, Wrench } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import RequestProgress from '../../components/RequestProgress';
import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { dateTime, money } from '../../lib/format';

const TABS = [['active', 'Active'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['', 'All']];

export default function GarageJobs() {
  const { t } = useI18n();
  const [tab, setTab] = useState('active');
  const { data, loading } = useApi(`/garages/me/jobs${tab ? `?status=${tab}` : ''}`);
  return (
    <>
      <div className="page-head"><div><h1>{t('nav.jobs')}</h1></div></div>
      <div className="card">
        <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {loading && !data ? <Spinner /> : !data?.jobs?.length ? <Empty icon={Wrench} title="No jobs here" /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Job</th><th>Traveler</th><th>Date</th><th>Status</th><th className="num">Total</th><th className="num">Your earning</th></tr></thead>
              <tbody>
                {data.jobs.map((j) => (
                  <tr key={j._id}>
                    <td><Link className="ic" to={`/garage/requests/${j._id}`}>{j.kind === 'sos' ? <Siren size={16} className="icon-inline" /> : <CalendarClock size={16} className="icon-inline" />} {j.kind === 'sos' ? t(`issue.${j.issueType}`) : t(`service.${j.serviceCategory}`)}</Link></td>
                    <td>{j.traveler?.name || j.traveler?.phone}</td>
                    <td>{dateTime(j.createdAt)}</td>
                    <td><StatusBadge status={j.status} /><RequestProgress request={j} role="garage" compact /></td>
                    <td className="num">{j.invoice?.total ? money(j.invoice.total) : '—'}</td>
                    <td className="num">{j.invoice?.garageEarning ? money(j.invoice.garageEarning) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
