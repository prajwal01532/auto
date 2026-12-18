import { Bell, BookOpen, Leaf, Pin, Shield, Wrench } from 'lucide-react';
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

export default function Glovebox() {
  const { t } = useI18n();
  const { data, loading, reload } = useApi('/reminders');
  const { data: vehicles } = useApi('/vehicles');
  const [form, setForm] = useState({ type: 'bluebook', title: '', dueDate: '', vehicle: '', notes: '' });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reminders', { ...form, title: form.title || t(`reminder.${form.type}`), vehicle: form.vehicle || null });
      toast.success('Reminder added');
      setForm({ ...form, title: '', dueDate: '', notes: '' });
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const act = async (fn) => { try { await fn(); reload(); } catch (e) { toast.error(e.message); } };

  return (
    <>
      <div className="page-head">
        <div><h1>{t('nav.glovebox')}</h1><p>Bluebook, pollution check, insurance and servicing dates in one place.</p></div>
        {data?.upcoming > 0 && <span className="badge warn">{data.upcoming} due within 30 days</span>}
      </div>
      <div className="split">
        <div className="card">
          {loading && !data ? <Spinner /> : !data?.reminders?.length ? <Empty icon={Bell} title="No reminders yet" /> : (
            <div className="list">
              {data.reminders.map((r) => {
                const d = daysUntil(r.dueDate);
                const tone = r.done ? '' : d < 0 ? 'danger' : d <= 30 ? 'warn' : 'ok';
                return (
                  <div key={r._id} className="list-item" style={{ opacity: r.done ? 0.55 : 1 }}>
                    <div className="lead">{(() => { const I = ICON[r.type] || Pin; return <I size={20} />; })()}</div>
                    <div className="grow">
                      <div className="title">{r.title}</div>
                      <small>{dateOnly(r.dueDate)}{r.vehicle && ` · ${r.vehicle.plate}`}{r.notes && ` · ${r.notes}`}</small>
                    </div>
                    <span className={`badge ${tone}`}>{r.done ? 'Done' : d < 0 ? `${-d}d overdue` : `in ${d}d`}</span>
                    {!r.done && r.type === 'servicing' && <Link className="btn ghost sm" to="/app/doorstep">Book</Link>}
                    <button className="btn ghost sm" onClick={() => act(() => api.patch(`/reminders/${r._id}`, { done: !r.done }))}>{r.done ? 'Undo' : '✓'}</button>
                    <button className="btn danger sm" onClick={() => act(() => api.delete(`/reminders/${r._id}`))}>✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <form className="card stack" onSubmit={submit}>
          <h3>Add reminder</h3>
          <label className="field">Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {REMINDER_TYPES.map((rt) => <option key={rt} value={rt}>{t(`reminder.${rt}`)}</option>)}
            </select>
          </label>
          <label className="field">Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t(`reminder.${form.type}`)} /></label>
          <label className="field">Due date<input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label>
          <label className="field">Vehicle
            <select value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })}>
              <option value="">— Any —</option>
              {vehicles?.vehicles?.map((v) => <option key={v._id} value={v._id}>{v.plate}</option>)}
            </select>
          </label>
          <label className="field">Notes<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <button className="btn primary">{t('add')}</button>
        </form>
      </div>
    </>
  );
}
