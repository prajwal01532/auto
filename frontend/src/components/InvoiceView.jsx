import { money } from '../lib/format';

const KIND = { part: 'Part', labor: 'Labour', inspection: 'Inspection', travel: 'Travel', other: 'Other' };

const SYSTEM = ['inspection', 'travel'];

export default function InvoiceView({ invoice, showCommission = false, showPriceCheck = false }) {
  if (!invoice?.items?.length) return null;
  const c = invoice.currency || 'NPR';
  const advance = invoice.advancePaid || 0;
  const repairs = invoice.items.filter((i) => !SYSTEM.includes(i.kind));
  const repairTotal = repairs.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const unlisted = repairs.filter((i) => !i.listed);
  const hasEstimate = invoice.repairMax != null;
  const over = hasEstimate && repairTotal > invoice.repairMax;
  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
    {showPriceCheck && (hasEstimate || unlisted.length > 0) && (
      <div className={`banner ${over || unlisted.length ? 'warn' : 'ok'}`}>
        <span className="msg"><span>
          {hasEstimate && <>Parts & labour <b>{money(repairTotal, c)}</b> vs. estimate {money(invoice.repairMin, c)}–{Number(invoice.repairMax).toLocaleString('en-IN')}{over ? <> · <b>{money(repairTotal - invoice.repairMax, c)} above</b></> : ' · within estimate'}. </>}
          {unlisted.length > 0 ? <>{unlisted.length} item{unlisted.length > 1 ? 's are' : ' is'} not on the garage's price list. Ask the mechanic to show the part before you pay.</> : repairs.length > 0 && 'Every item is charged at the garage\'s published price.'}
        </span></span>
      </div>
    )}
    <div className="table-wrap">
      <table className="inv">
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount ({c})</th></tr></thead>
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={i}>
              <td>{it.description} <small className="muted">· {KIND[it.kind] || it.kind}</small>
                {!SYSTEM.includes(it.kind) && (it.listed ? <span className="tag ok">Listed price</span> : <span className="tag warn">Not on price list</span>)}
              </td>
              <td className="num">{it.qty}</td>
              <td className="num">{money(it.unitPrice, '')}</td>
              <td className="num">{money(it.qty * it.unitPrice, '')}</td>
            </tr>
          ))}
          <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{money(invoice.total, c)}</b></td></tr>
          {advance > 0 && (
            <>
              <tr><td colSpan={3} className="muted">Advance paid</td><td className="num muted">− {money(advance, c)}</td></tr>
              <tr><td colSpan={3}><b>Balance due</b></td><td className="num"><b>{money(invoice.balanceDue ?? Math.max(0, invoice.total - advance), c)}</b></td></tr>
            </>
          )}
          {showCommission && (
            <>
              <tr><td colSpan={3} className="muted">Platform commission ({Math.round(invoice.commissionRate * 100)}%)</td><td className="num muted">− {money(invoice.commission, c)}</td></tr>
              <tr><td colSpan={3}><b>Your earning</b></td><td className="num"><b>{money(invoice.garageEarning, c)}</b></td></tr>
            </>
          )}
        </tbody>
      </table>
    </div>
    </div>
  );
}
