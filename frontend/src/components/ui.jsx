import { Inbox, X } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />;

/** icon: a lucide component. Falls back to an inbox glyph. */
export function Empty({ icon: Icon = Inbox, title, children }) {
  return (
    <div className="empty">
      <div className="icon">{typeof Icon === 'string' ? <span>{Icon}</span> : <Icon size={26} />}</div>
      <div><b>{title}</b></div>
      {children && <div className="mt">{children}</div>}
    </div>
  );
}

const STATUS_TONE = {
  awaiting_payment: 'warn', open: 'warn', assigned: 'info', en_route: 'info', in_progress: 'brand', invoiced: 'brand', completed: 'ok', cancelled: '', expired: '',
  pending: 'warn', verified: 'ok', rejected: 'danger', suspended: 'danger', complete: 'ok', initiated: 'warn', failed: 'danger',
  accepted: 'ok', withdrawn: '', pending_review: 'warn',
};

export function StatusBadge({ status }) {
  const { t } = useI18n();
  const label = t(`status.${status}`);
  return <span className={`badge ${STATUS_TONE[status] ?? ''}`}>{label.startsWith('status.') ? status.replace(/_/g, ' ') : label}</span>;
}

export function Stat({ label, value, sub }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between mb">
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button className="btn ghost sm" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stars({ value = 0, count }) {
  return (
    <span title={`${value} / 5`}>
      <span style={{ color: '#f59e0b' }}>★</span> {value ? Number(value).toFixed(1) : 'New'}
      {count ? <small> ({count})</small> : null}
    </span>
  );
}

export function BarChart({ data, valueKey, labelKey = '_id', format = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey] || 0));
  if (!data.length) return <Empty title="No data yet" />;
  return (
    <div className="bar-chart">
      {data.map((d) => (
        <div key={d[labelKey]} className="bar" style={{ height: `${((d[valueKey] || 0) / max) * 100}%` }} title={`${d[labelKey]}: ${format(d[valueKey] || 0)}`} />
      ))}
    </div>
  );
}
