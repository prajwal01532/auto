import { money } from '../lib/format';

export default function InvoiceView({ invoice, showCommission = false }) {
  if (!invoice?.items?.length) return null;
  const c = invoice.currency || 'NPR';
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={i}>
              <td>{it.description} <small className="muted">· {it.kind}</small></td>
              <td className="num">{it.qty}</td>
              <td className="num">{money(it.unitPrice, c)}</td>
              <td className="num">{money(it.qty * it.unitPrice, c)}</td>
            </tr>
          ))}
          <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{money(invoice.total, c)}</b></td></tr>
          {showCommission && (
            <>
              <tr><td colSpan={3} className="muted">Platform commission ({Math.round(invoice.commissionRate * 100)}%)</td><td className="num muted">− {money(invoice.commission, c)}</td></tr>
              <tr><td colSpan={3}><b>Your earning</b></td><td className="num"><b>{money(invoice.garageEarning, c)}</b></td></tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
