import { Plus, Tags, Trash2, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import api from '../../lib/api';
import { JOB_TYPES, RATE_VEHICLES, jobLabel } from '../../lib/constants';

// Common items so a garage only has to fill in brands and prices.
const STARTER = [
  { kind: 'labor', name: 'Puncture repair (tubeless)', vehicle: 'any' },
  { kind: 'labor', name: 'Puncture repair (tube)', vehicle: 'bike' },
  { kind: 'part', name: 'Tube', vehicle: 'bike' },
  { kind: 'part', name: 'Tyre', vehicle: 'bike' },
  { kind: 'part', name: 'Tyre', vehicle: 'car' },
  { kind: 'labor', name: 'Battery jump start', vehicle: 'any' },
  { kind: 'part', name: 'Battery', vehicle: 'bike' },
  { kind: 'part', name: 'Battery', vehicle: 'car' },
  { kind: 'part', name: 'Engine oil (1 L)', vehicle: 'any' },
  { kind: 'labor', name: 'Oil change', vehicle: 'any' },
  { kind: 'part', name: 'Brake pads (set)', vehicle: 'any' },
  { kind: 'labor', name: 'Brake pad fitting', vehicle: 'any' },
  { kind: 'part', name: 'Clutch cable', vehicle: 'bike' },
  { kind: 'part', name: 'Spark plug', vehicle: 'any' },
  { kind: 'labor', name: 'Towing (per km)', vehicle: 'any' },
  { kind: 'labor', name: 'Engine diagnosis', vehicle: 'any' },
];

const blank = () => ({ kind: 'part', name: '', brand: '', vehicle: 'any', priceMin: '', priceMax: '' });

export default function Prices() {
  const { garage, setGarage } = useAuth();
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [estimates, setEstimates] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!garage) return;
    setItems((garage.rateCard || []).map((i) => ({ ...i })));
    setEstimates((garage.estimates || []).map((e) => ({ ...e })));
  }, [garage]);

  if (!garage) return <div className="card"><p>Register your garage first.</p></div>;

  const update = (i, k, v) => setItems(items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const addStarter = () => {
    const have = new Set(items.map((i) => `${i.kind}|${i.name}|${i.vehicle}`));
    const add = STARTER.filter((s) => !have.has(`${s.kind}|${s.name}|${s.vehicle}`)).map((s) => ({ ...blank(), ...s }));
    setItems([...items, ...add]);
    toast(`${add.length} common items added. Fill in brand and prices, delete what you don't offer.`);
  };
  const setEst = (key, k, v) => {
    const found = estimates.find((e) => e.issueType === key);
    setEstimates(found ? estimates.map((e) => (e.issueType === key ? { ...e, [k]: v } : e)) : [...estimates, { issueType: key, min: '', max: '', [k]: v }]);
  };

  const save = async () => {
    const rateCard = items.filter((i) => i.name.trim());
    for (const i of rateCard) {
      if (i.priceMin === '' || i.priceMin == null) return toast.error(`Enter a price for "${i.name}"`);
      if (Number(i.priceMax || i.priceMin) < Number(i.priceMin)) return toast.error(`"${i.name}": max price is lower than min`);
    }
    const est = estimates.filter((e) => e.min !== '' && e.min != null);
    for (const e of est) if (Number(e.max || e.min) < Number(e.min)) return toast.error(`${jobLabel(t, e.issueType)}: max is lower than min`);
    setBusy(true);
    try {
      const res = await api.patch('/garages/me', {
        rateCard: rateCard.map(({ _id, kind, name, brand, vehicle, priceMin, priceMax }) => ({ ...(_id && { _id }), kind, name, brand: brand || '', vehicle, priceMin: Number(priceMin), priceMax: Number(priceMax === '' || priceMax == null ? priceMin : priceMax) })),
        estimates: est.map((e) => ({ issueType: e.issueType, min: Number(e.min), max: Number(e.max === '' || e.max == null ? e.min : e.max) })),
      });
      setGarage(res.garage);
      toast.success('Price list published');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Price list</h1>
          <p>Travelers see these prices on your profile. On a bill, a listed item must stay inside its price range; anything else is marked "not on price list".</p>
        </div>
        <button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Publish prices'}</button>
      </div>

      <div className="split">
        <div className="card stack">
          <div className="card-title">
            <h3 className="ic"><Tags size={18} />Parts & labour ({items.length})</h3>
            <button className="btn ghost sm" onClick={addStarter}>Add common items</button>
          </div>
          <small className="muted">Same price? Fill only the first box. Price depends on size/brand? Give a min and max.</small>
          {items.length === 0 && <p className="muted">No items yet. Tap <b>Add common items</b> to start quickly.</p>}
          {items.map((it, i) => (
            <div key={it._id || i} className="rate-edit">
              <div className="row nowrap">
                <select value={it.kind} onChange={(e) => update(i, 'kind', e.target.value)} aria-label="Type" style={{ flex: '0 0 96px' }}>
                  <option value="part">Part</option><option value="labor">Labour</option>
                </select>
                <input value={it.name} onChange={(e) => update(i, 'name', e.target.value)} placeholder={it.kind === 'part' ? 'Part, e.g. Tubeless tyre 90/90-17' : 'Job, e.g. Wheel alignment'} aria-label="Name" style={{ flex: 1, minWidth: 0 }} />
                <button type="button" className="btn ghost sm" onClick={() => setItems(items.filter((_, idx) => idx !== i))} aria-label="Remove"><Trash2 size={15} /></button>
              </div>
              <div className="rate-edit-grid">
                <input value={it.brand} onChange={(e) => update(i, 'brand', e.target.value)} placeholder={it.kind === 'part' ? 'Brand / company, e.g. MRF' : 'Note (optional)'} aria-label="Brand" />
                <select value={it.vehicle} onChange={(e) => update(i, 'vehicle', e.target.value)} aria-label="Vehicle">
                  {RATE_VEHICLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <input type="number" min="0" inputMode="numeric" value={it.priceMin} onChange={(e) => update(i, 'priceMin', e.target.value)} placeholder="Price NPR" aria-label="Minimum price" />
                <input type="number" min="0" inputMode="numeric" value={it.priceMax} onChange={(e) => update(i, 'priceMax', e.target.value)} placeholder="Max (optional)" aria-label="Maximum price" />
              </div>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setItems([...items, blank()])}><Plus size={16} />Add item</button>
        </div>

        <div className="card stack">
          <h3 className="ic" style={{ margin: 0 }}><Wrench size={18} />Typical cost by job</h3>
          <small className="muted">Usual parts + labour for each job (travel fee is added separately). Shown on your profile and pre-filled in your offers.</small>
          {JOB_TYPES.map((key) => {
            const e = estimates.find((x) => x.issueType === key) || {};
            return (
              <div key={key} className="est-row">
                <span>{jobLabel(t, key)}</span>
                <input type="number" min="0" inputMode="numeric" placeholder="Min" value={e.min ?? ''} onChange={(ev) => setEst(key, 'min', ev.target.value)} aria-label={`${key} minimum`} />
                <input type="number" min="0" inputMode="numeric" placeholder="Max" value={e.max ?? ''} onChange={(ev) => setEst(key, 'max', ev.target.value)} aria-label={`${key} maximum`} />
              </div>
            );
          })}
          <button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Publish prices'}</button>
        </div>
      </div>
    </>
  );
}
