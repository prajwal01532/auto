import { Bell, Bike, Car, Truck, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Empty, Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { VEHICLE_TYPES } from '../../lib/constants';

const TYPE_ICON = { bike: Bike, truck: Truck, ev: Zap };
const blank = { type: 'car', plate: '', make: '', model: '' };

export default function Vehicles() {
  const { t } = useI18n();
  const { data, loading, reload } = useApi('/vehicles');
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.patch(`/vehicles/${editing}`, form);
      else await api.post('/vehicles', form);
      toast.success(t('tv.vehicles.saved'));
      setForm(blank);
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const act = async (fn) => { try { await fn(); reload(); } catch (e) { toast.error(e.message); } };

  return (
    <>
      <div className="page-head"><div><h1>{t('nav.vehicles')}</h1><p>{t('tv.vehicles.sub')}</p></div><Link to="/app/glovebox" className="btn ghost sm mobile-only"><Bell size={15} />{t('nav.glovebox')}</Link></div>
      <div className="split">
        <div className="card">
          {loading && !data ? <Spinner /> : !data?.vehicles?.length ? <Empty icon={Car} title={t('tv.vehicles.empty')} /> : (
            <div className="list">
              {data.vehicles.map((v) => (
                <div key={v._id} className="list-item">
                  <div className="lead">{(() => { const I = TYPE_ICON[v.type] || Car; return <I size={20} />; })()}</div>
                  <div className="grow">
                    <div className="title">{v.plate} {v.isDefault && <span className="badge brand">{t('tv.vehicles.default')}</span>}</div>
                    <small>{t(`vehicle.${v.type}`)} {v.make} {v.model}</small>
                  </div>
                  {!v.isDefault && <button className="btn ghost sm" onClick={() => act(() => api.patch(`/vehicles/${v._id}`, { isDefault: true }))}>{t('tv.vehicles.makeDefault')}</button>}
                  <button className="btn ghost sm" onClick={() => { setEditing(v._id); setForm({ type: v.type, plate: v.plate, make: v.make, model: v.model }); }}>{t('edit')}</button>
                  <button className="btn danger sm" onClick={() => window.confirm(t('tv.vehicles.deleteAsk')) && act(() => api.delete(`/vehicles/${v._id}`))}>{t('delete')}</button>
                </div>
              ))}
            </div>
          )}
        </div>
        <form className="card stack" onSubmit={submit}>
          <h3>{editing ? t('tv.vehicles.edit') : t('tv.vehicles.add')}</h3>
          <div className="chips">
            {VEHICLE_TYPES.map((vt) => <button type="button" key={vt} className={`chip ${form.type === vt ? 'on' : ''}`} onClick={() => setForm({ ...form, type: vt })}>{t(`vehicle.${vt}`)}</button>)}
          </div>
          <label className="field">{t('tv.vehicles.plate')}<input required value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} placeholder="BA 2 PA 1234" /></label>
          <div className="form-grid">
            <label className="field">{t('tv.vehicles.make')}<input value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} placeholder="Hyundai" /></label>
            <label className="field">{t('tv.vehicles.model')}<input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Creta" /></label>
          </div>
          <div className="row">
            <button className="btn primary">{t('save')}</button>
            {editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setForm(blank); }}>{t('cancel')}</button>}
          </div>
        </form>
      </div>
    </>
  );
}
