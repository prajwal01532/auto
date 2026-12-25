import { useI18n } from '../context/I18nContext';
import { money } from '../lib/format';

const KIND = { part: 'cx.inv.kind.part', labor: 'cx.inv.kind.labor', inspection: 'cx.inv.kind.inspection', travel: 'cx.inv.kind.travel', other: 'cx.inv.kind.other' };

const SYSTEM = ['inspection', 'travel'];

export default function InvoiceView({ invoice, showCommission = false, showPriceCheck = false }) {
  const { t } = useI18n();
  if (!invoice?.items?.length) return null;
  const c = invoice.currency || 'NPR';
  const advance = invoice.advancePaid || 0;
  const repairs = invoice.items.filter((i) => !SYSTEM.includes(i.kind));
  const repairTotal = repairs.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const unlisted = repairs.filter((i) => !i.listed);
  const hasEstimate = invoice.repairMax != null;
  const over = hasEstimate && repairTotal > invoice.repairMax;
  const vsEstimate = t('cx.inv.vsEstimate').replace('{range}', `${money(invoice.repairMin, c)}–${Number(invoice.repairMax).toLocaleString('en-IN')}`).split('{total}');
  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
    {showPriceCheck && (hasEstimate || unlisted.length > 0) && (
      <div className={`banner ${over || unlisted.length ? 'warn' : 'ok'}`}>
        <span className="msg"><span>
          {hasEstimate && <>{vsEstimate[0]}<b>{money(repairTotal, c)}</b>{vsEstimate[1]}{over ? <> · <b>{t('cx.inv.above').replace('{amount}', money(repairTotal - invoice.repairMax, c))}</b></> : ` · ${t('cx.inv.within')}`}. </>}
          {unlisted.length > 0 ? (unlisted.length > 1 ? t('cx.inv.unlistedMany').replace('{n}', unlisted.length) : t('cx.inv.unlistedOne')) : repairs.length > 0 && t('cx.inv.allListed')}
        </span></span>
      </div>
    )}
    <div className="table-wrap">
      <table className="inv">
        <thead><tr><th>{t('cx.inv.item')}</th><th className="num">{t('cx.inv.qty')}</th><th className="num">{t('cx.inv.rate')}</th><th className="num">{t('cx.inv.amount').replace('{currency}', c)}</th></tr></thead>
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={i}>
              <td>{it.description} <small className="muted">· {KIND[it.kind] ? t(KIND[it.kind]) : it.kind}</small>
                {!SYSTEM.includes(it.kind) && (it.listed ? <span className="tag ok">{t('cx.inv.listed')}</span> : <span className="tag warn">{t('cx.inv.unlisted')}</span>)}
              </td>
              <td className="num">{it.qty}</td>
              <td className="num">{money(it.unitPrice, '')}</td>
              <td className="num">{money(it.qty * it.unitPrice, '')}</td>
            </tr>
          ))}
          <tr><td colSpan={3}><b>{t('cx.common.total')}</b></td><td className="num"><b>{money(invoice.total, c)}</b></td></tr>
          {advance > 0 && (
            <>
              <tr><td colSpan={3} className="muted">{t('fs.advance')}</td><td className="num muted">− {money(advance, c)}</td></tr>
              <tr><td colSpan={3}><b>{t('cx.inv.balanceDue')}</b></td><td className="num"><b>{money(invoice.balanceDue ?? Math.max(0, invoice.total - advance), c)}</b></td></tr>
            </>
          )}
          {showCommission && (
            <>
              <tr><td colSpan={3} className="muted">{t('cx.inv.commission').replace('{rate}', Math.round(invoice.commissionRate * 100))}</td><td className="num muted">− {money(invoice.commission, c)}</td></tr>
              <tr><td colSpan={3}><b>{t('cx.inv.earning')}</b></td><td className="num"><b>{money(invoice.garageEarning, c)}</b></td></tr>
            </>
          )}
        </tbody>
      </table>
    </div>
    </div>
  );
}
