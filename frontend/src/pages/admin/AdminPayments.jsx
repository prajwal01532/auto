import { Empty, Spinner, StatusBadge } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { dateTime, money } from '../../lib/format';

export default function AdminPayments() {
  const { data, loading } = useApi('/admin/payments');
  return (
    <>
      <div className="page-head"><div><h1>Payments</h1><p>eSewa transactions for subscriptions and services.</p></div></div>
      <div className="card">
        {loading && !data ? <Spinner /> : !data?.payments?.length ? <Empty title="No payments yet" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>User</th><th>Purpose</th><th>Garage</th><th>Transaction</th><th>eSewa ref</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>{data.payments.map((p) => (
              <tr key={p._id}>
                <td><small>{dateTime(p.createdAt)}</small></td><td>{p.user?.phone}</td><td>{p.purpose}{p.plan && ` (${p.plan})`}</td><td>{p.garage?.name || '—'}</td>
                <td><small>{p.transactionUuid}</small></td><td><small>{p.refId || '—'}</small></td><td><StatusBadge status={p.status} /></td><td className="num">{money(p.amount)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
