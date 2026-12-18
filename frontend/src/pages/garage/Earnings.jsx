import { BarChart, Spinner, Stat } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { money } from '../../lib/format';

export default function Earnings() {
  const { data, loading } = useApi('/garages/me/earnings');
  if (loading && !data) return <Spinner />;
  const { today, month, allTime, daily } = data;
  return (
    <>
      <div className="page-head"><div><h1>Earnings</h1><p>Net of platform commission.</p></div></div>
      <div className="grid grid-3 mb">
        <Stat label="Today" value={money(today.net)} sub={`${today.jobs} jobs · gross ${money(today.gross)}`} />
        <Stat label="This month" value={money(month.net)} sub={`${month.jobs} jobs · gross ${money(month.gross)}`} />
        <Stat label="All time" value={money(allTime.net)} sub={`${allTime.jobs} jobs · commission ${money(allTime.commission)}`} />
      </div>
      <div className="card">
        <h3>Last 30 days (net)</h3>
        <BarChart data={daily} valueKey="net" format={(v) => money(v)} />
        <div className="row between"><small>{daily[0]?._id}</small><small>{daily[daily.length - 1]?._id}</small></div>
      </div>
    </>
  );
}
