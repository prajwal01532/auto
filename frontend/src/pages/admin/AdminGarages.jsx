import { useState } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Modal, Spinner, Stars, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { dateOnly, dateTime, money } from '../../lib/format';

const TABS = [['pending', 'Pending KYC'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['suspended', 'Suspended'], ['', 'All']];

const Doc = ({ file, label }) =>
  file?.url ? (
    <a href={file.url} target="_blank" rel="noreferrer" title={label}>
      {/\.pdf$/i.test(file.url) ? <div className="doc">📄 {label}</div> : <img src={file.url} alt={label} />}
    </a>
  ) : <div className="doc" style={{ width: 110, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fee2e2', borderRadius: 8, fontSize: '0.8rem' }}>Missing {label}</div>;

function GarageDetail({ id, onClose, onChanged }) {
  const { t } = useI18n();
  const { data, reload } = useApi(`/admin/garages/${id}`);
  const [note, setNote] = useState('');
  if (!data) return <Modal title="Garage" onClose={onClose}><Spinner /></Modal>;
  const g = data.garage;
  const act = async (fn, msg) => {
    try { await fn(); toast.success(msg); reload(); onChanged(); } catch (e) { toast.error(e.message); }
  };
  const setStatus = (status) => act(() => api.patch(`/admin/garages/${id}/kyc`, { status, note: note || undefined }), `Garage ${status}`);

  return (
    <Modal title={g.name} onClose={onClose}>
      <div className="stack">
        <div className="row"><StatusBadge status={g.kycStatus} /> <Stars value={g.rating} count={g.ratingCount} /> {g.subscriptionActive ? <span className="badge ok">Subscribed → {dateOnly(g.subscription.expiresAt)}</span> : <span className="badge danger">No subscription</span>}</div>
        <p style={{ margin: 0 }}>
          <b>Owner:</b> {g.ownerFullName} · {g.owner?.phone}<br />
          <b>Dispatch phone:</b> {g.phone}<br />
          <b>Citizenship #:</b> {g.citizenshipNumber || '—'} · <b>PAN/VAT #:</b> {g.panVatNumber || '—'}<br />
          <b>Address:</b> {g.address || '—'} {g.highway && `· ${g.highway}`}<br />
          <b>Specializations:</b> {g.specializations.map((s) => t(`spec.${s}`)).join(', ')}<br />
          <b>Base inspection:</b> {money(g.baseInspectionRate)} · <b>Jobs:</b> {g.stats?.jobsCompleted || 0}{g.avgResponseMinutes && ` · Avg response ${g.avgResponseMinutes} min`}<br />
          <b>Registered:</b> {dateTime(g.createdAt)}
        </p>
        <div className="thumbs">
          <Doc file={g.documents?.citizenship} label="Citizenship" />
          <Doc file={g.documents?.panVat} label="PAN/VAT" />
          {g.documents?.storefront?.map((f, i) => <Doc key={i} file={f} label={`Storefront ${i + 1}`} />)}
        </div>
        <MapView className="short" center={toLatLng(g.location)} zoom={15} markers={[{ id: 'g', ...toLatLng(g.location), icon: 'garage', popup: g.name }]} />
        <label className="field">Note to garage (shown on rejection/suspension)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={g.kycNote || 'e.g. PAN certificate is blurry, please re-upload'} /></label>
        <div className="row">
          {g.kycStatus !== 'verified' && <button className="btn ok" onClick={() => setStatus('verified')}>✓ Approve (Verified)</button>}
          {g.kycStatus !== 'rejected' && <button className="btn danger" onClick={() => setStatus('rejected')}>Reject</button>}
          {g.kycStatus === 'verified' && <button className="btn danger" onClick={() => setStatus('suspended')}>Suspend</button>}
        </div>
        <hr />
        <div className="row">
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={g.homeServiceCertified} onChange={(e) => act(() => api.patch(`/admin/garages/${id}/kyc`, { homeServiceCertified: e.target.checked }), 'Updated')} />
            Certified for doorstep home service {g.rating < 4.7 && <small className="muted">(rating below 4.7★ target)</small>}
          </label>
        </div>
        <div className="row">
          <small>Record offline subscription payment:</small>
          <button className="btn ghost sm" onClick={() => act(() => api.post(`/admin/garages/${id}/subscription`, { plan: 'monthly' }), '+1 month added')}>+ Monthly</button>
          <button className="btn ghost sm" onClick={() => act(() => api.post(`/admin/garages/${id}/subscription`, { plan: 'annual' }), '+12 months added')}>+ Annual</button>
        </div>
        {data.recentJobs?.length > 0 && (
          <>
            <h3>Recent jobs</h3>
            <div className="table-wrap"><table><tbody>{data.recentJobs.map((j) => (
              <tr key={j._id}><td>{j.kind}</td><td>{j.issueType || j.serviceCategory}</td><td><StatusBadge status={j.status} /></td><td className="num">{j.invoice?.total ? money(j.invoice.total) : '—'}</td><td>{j.review?.rating ? '★'.repeat(j.review.rating) : ''}</td></tr>
            ))}</tbody></table></div>
          </>
        )}
      </div>
    </Modal>
  );
}

export default function AdminGarages() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'pending';
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const { data, loading, reload } = useApi(`/admin/garages?status=${status}&q=${encodeURIComponent(q)}`);

  return (
    <>
      <div className="page-head"><div><h1>KYC & Compliance Queue</h1><p>Inspect Citizenship, PAN/VAT and storefront credentials. Only verified garages appear to travelers.</p></div></div>
      <div className="card">
        <div className="row between">
          <div className="tabs" style={{ flex: 1 }}>{TABS.map(([k, l]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => setParams(k ? { status: k } : { status: '' })}>{l}</button>)}</div>
          <input style={{ maxWidth: 260 }} placeholder="Search name, phone, PAN…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {loading && !data ? <Spinner /> : !data?.garages?.length ? <Empty icon="🛂" title="No garages in this queue" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Garage</th><th>Owner</th><th>Highway</th><th>Specializations</th><th>Subscription</th><th>Rating</th><th>Submitted</th><th>Status</th><th /></tr></thead>
            <tbody>{data.garages.map((g) => (
              <tr key={g._id}>
                <td><b>{g.name}</b><br /><small>{g.phone}</small></td>
                <td>{g.ownerFullName}</td>
                <td>{g.highway || '—'}</td>
                <td><small>{g.specializations.join(', ')}</small></td>
                <td>{g.subscriptionActive ? <span className="badge ok">{g.subscription.plan}</span> : <span className="badge">none</span>}</td>
                <td><Stars value={g.rating} count={g.ratingCount} /></td>
                <td><small>{dateTime(g.createdAt)}</small></td>
                <td><StatusBadge status={g.kycStatus} /></td>
                <td><button className="btn sm" onClick={() => setOpenId(g._id)}>Review</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {openId && <GarageDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}
