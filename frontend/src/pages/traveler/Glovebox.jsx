import { Bell, BookOpen, Check, Leaf, Pin, RotateCcw, Shield, Trash2, Wrench } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Empty, Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { REMINDER_TYPES } from '../../lib/constants';
import { dateOnly, daysUntil } from '../../lib/format';

const ICON = { bluebook: BookOpen, pollution: Leaf, servicing: Wrench, insurance: Shield, custom: Pin };
const RING = 2 * Math.PI * 22;
const WINDOW_DAYS = 90; // the ring starts filling 90 days before the due date

/** Which group a reminder is in: overdue, due within 30 days, later, or done. */
const groupOf = (r) => {
  if (r.done) return 'done';
  const d = daysUntil(r.dueDate);
  return d < 0 ? 'overdue' : d <= 30 ? 'soon' : 'later';
};

/** Countdown ring: fuller and warmer as the date gets closer; red when late, green tick when done. */
function DueRing({ reminder, t }) {
  const group = groupOf(reminder);
  const d = daysUntil(reminder.dueDate);
  const fraction = group === 'done' || group === 'overdue' ? 1 : Math.min(1, Math.max(0.06, 1 - d / WINDOW_DAYS));
  return (
    <span className={`due-ring ${group}`} aria-hidden="true">
      <svg viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="22" className="track" />
        <circle cx="26" cy="26" r="22" className="fill" style={{ strokeDasharray: RING, strokeDashoffset: RING * (1 - fraction) }} />
      </svg>
      <span className="due-num">
        {group === 'done' ? <Check size={18} /> : d === 0 ? '!' : <><b>{Math.abs(d)}</b><small>{t('glove.days')}</small></>}
      </span>
    </span>
  );
}

export default function Glovebox() {
  const { t } = useI18n();
  const { data, loading, reload } = useApi('/reminders');
  const { data: vehicles } = useApi('/vehicles');
  const [form, setForm] = useState({ type: 'bluebook', title: '', dueDate: '', vehicle: '', notes: '' });
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);

  const reminders = data?.reminders || [];
  const counts = reminders.reduce((acc, r) => ({ ...acc, [groupOf(r)]: (acc[groupOf(r)] || 0) + 1 }), {});
  const shown = filter === 'all' ? reminders : reminders.filter((r) => groupOf(r) === filter);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/reminders', { ...form, title: form.title || t(`reminder.${form.type}`), vehicle: form.vehicle || null });
      toast.success(t('glove.added'));
      setForm({ ...form, title: '', dueDate: '', notes: '' });
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const act = async (fn) => { try { await fn(); reload(); } catch (e) { toast.error(e.message); } };

  const status = (r) => {
    const d = daysUntil(r.dueDate);
    if (r.done) return t('glove.done');
    if (d === 0) return t('glove.today');
    return d < 0 ? t('glove.daysLate').replace('{n}', -d) : t('glove.daysLeft').replace('{n}', d);
  };

  return (
    <>
      <div className="page-head"><div><h1>{t('nav.glovebox')}</h1><p>{t('glove.sub')}</p></div></div>

      {/* summary tiles double as filters */}
      <div className="gb-tiles" role="group">
        {['overdue', 'soon', 'later', 'done'].map((k) => (
          <button key={k} type="button" className={`gb-tile ${k}${filter === k ? ' on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(filter === k ? 'all' : k)}>
            <b>{counts[k] || 0}</b><span>{t(`glove.${k}`)}</span>
          </button>
        ))}
      </div>

      <div className="split">
        <div className="card">
          {loading && !data ? <Spinner /> : !reminders.length ? (
            <Empty icon={Bell} title={t('glove.empty')}><small>{t('glove.emptyHint')}</small></Empty>
          ) : !shown.length ? (
            <Empty icon={Bell} title={t('glove.noneHere')}><button type="button" className="btn sm" onClick={() => setFilter('all')}>{t('glove.showAll')}</button></Empty>
          ) : (
            <div className="gb-list">
              {shown.map((r) => {
                const I = ICON[r.type] || Pin;
                return (
                  <div key={r._id} className={`gb-item ${groupOf(r)}`}>
                    <DueRing reminder={r} t={t} />
                    <div className="grow">
                      <div className="title"><I size={15} /> {r.title}</div>
                      <small>{dateOnly(r.dueDate)}{r.vehicle && ` · ${r.vehicle.plate}`}{r.notes && ` · ${r.notes}`}</small>
                      <span className="gb-status">{status(r)}</span>
                    </div>
                    <div className="gb-actions">
                      {!r.done && r.type === 'servicing' && <Link className="btn primary sm" to="/app/doorstep">{t('glove.book')}</Link>}
                      <button type="button" className="icon-btn" title={r.done ? t('glove.undo') : t('glove.markDone')} aria-label={r.done ? t('glove.undo') : t('glove.markDone')}
                        onClick={() => act(() => api.patch(`/reminders/${r._id}`, { done: !r.done }))}>
                        {r.done ? <RotateCcw size={16} /> : <Check size={16} />}
                      </button>
                      <button type="button" className="icon-btn danger" title={t('glove.remove')} aria-label={t('glove.remove')}
                        onClick={() => window.confirm(`${t('glove.remove')}: ${r.title}?`) && act(() => api.delete(`/reminders/${r._id}`))}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form className="card stack" onSubmit={submit}>
          <h3>{t('glove.add')}</h3>
          <div>
            <small className="muted">{t('glove.type')}</small>
            <div className="gb-types" role="radiogroup" aria-label={t('glove.type')}>
              {REMINDER_TYPES.map((rt) => {
                const I = ICON[rt] || Pin;
                return (
                  <button key={rt} type="button" role="radio" aria-checked={form.type === rt} className={`gb-type${form.type === rt ? ' on' : ''}`} onClick={() => setForm({ ...form, type: rt })}>
                    <I size={20} /><span>{t(`reminder.${rt}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="field">{t('glove.title')}<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t(`reminder.${form.type}`)} minLength={2} maxLength={100} /></label>
          <label className="field">{t('glove.due')}<input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label>
          <label className="field">{t('glove.vehicle')}
            <select value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })}>
              <option value="">{t('glove.any')}</option>
              {vehicles?.vehicles?.map((v) => <option key={v._id} value={v._id}>{v.plate}</option>)}
            </select>
          </label>
          <label className="field">{t('glove.notes')}<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={300} /></label>
          <button className="btn primary" disabled={busy}>{busy ? t('book.wait') : t('add')}</button>
        </form>
      </div>
    </>
  );
}
