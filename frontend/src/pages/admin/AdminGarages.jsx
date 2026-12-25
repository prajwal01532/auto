import { FileText, Check, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Modal, Spinner, Stars, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { dateOnly, dateTime, googleMapsUrl, kmBetween, money } from '../../lib/format';

const TABS = [['pending', 'ad.garages.tab.pending'], ['verified', 'ad.garages.tab.verified'], ['rejected', 'ad.garages.tab.rejected'], ['suspended', 'ad.garages.tab.suspended'], ['', 'ad.garages.tab.all']];

const Doc = ({ file, label }) => {
  const { t } = useI18n();
  return file?.url ? (
    <a href={file.url} target="_blank" rel="noreferrer" title={label}>
      {/\.pdf$/i.test(file.url) ? <div className="doc"><FileText size={16} />&nbsp;{label}</div> : <img src={file.url} alt={label} />}
    </a>
  ) : <div className="doc" style={{ width: 100, height: 76, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fee2e2', borderRadius: 8, fontSize: '0.8rem' }}>{t('ad.garages.missingDoc').replace('{label}', label)}</div>;
};

/** Lets the admin confirm the pin is the real garage: compare with the owner's Google Maps link and open both. */
function LocationCheck({ g }) {
  const { t } = useI18n();
  const pin = toLatLng(g.location);
  const link = g.mapsLinkLocation?.lat != null ? { lat: g.mapsLinkLocation.lat, lng: g.mapsLinkLocation.lng } : null;
  const gapM = link ? Math.round(kmBetween(pin, link) * 1000) : null;
  return (
    <div className="card flat stack" style={{ padding: '0.85rem' }}>
      <h3 className="ic" style={{ margin: 0 }}><MapPin size={17} />{t('ad.garages.loc.title')}</h3>
      {g.mapsLink ? (
        gapM == null ? <div className="banner warn">{t('ad.garages.loc.unread')}</div>
          : gapM <= 150 ? <div className="banner ok">{t('ad.garages.loc.match').replace('{m}', gapM)}</div>
            : <div className="banner danger">{t('ad.garages.loc.far').replace('{dist}', gapM >= 1000 ? t('ad.unit.km').replace('{n}', (gapM / 1000).toFixed(1)) : t('ad.unit.m').replace('{n}', gapM))}</div>
      ) : <div className="banner info">{t('ad.garages.loc.none')}</div>}
      <MapView className="short" center={pin} zoom={16} fit markers={[{ id: 'g', ...pin, icon: 'garage', popup: t('ad.garages.loc.pinPopup').replace('{name}', g.name) }, ...(link ? [{ id: 'l', ...link, icon: 'me', popup: t('ad.garages.loc.mapsLink') }] : [])]} />
      <div className="map-legend" style={{ marginTop: 0 }}><span><i style={{ background: '#ea580c' }} />{t('ad.garages.loc.garagePin')}</span>{link && <span><i style={{ background: '#2563eb' }} />{t('ad.garages.loc.mapsLink')}</span>}</div>
      <small className="coords">{pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}{g.address && <> · {g.address}</>}</small>
      <div className="btn-row">
        <a className="btn ghost sm" href={googleMapsUrl(pin)} target="_blank" rel="noreferrer"><ExternalLink size={14} />{t('ad.garages.loc.openPin')}</a>
        {g.mapsLink && /^https?:\/\//i.test(g.mapsLink) ? <a className="btn ghost sm" href={g.mapsLink} target="_blank" rel="noreferrer"><ExternalLink size={14} />{t('ad.garages.loc.ownerLink')}</a> : g.mapsLink ? <span className="badge" style={{ alignSelf: 'center' }}>{g.mapsLink}</span> : null}
      </div>
    </div>
  );
}

function GarageDetail({ id, onClose, onChanged }) {
  const { t } = useI18n();
  const { data, reload } = useApi(`/admin/garages/${id}`);
  const [note, setNote] = useState('');
  if (!data) return <Modal title={t('ad.garage')} onClose={onClose}><Spinner /></Modal>;
  const g = data.garage;
  const act = async (fn, msg) => {
    try { await fn(); toast.success(msg); reload(); onChanged(); } catch (e) { toast.error(e.message); }
  };
  const setStatus = (status) => act(() => api.patch(`/admin/garages/${id}/kyc`, { status, note: note || undefined }), t(`ad.garages.toast.${status}`));

  return (
    <Modal title={g.name} onClose={onClose}>
      <div className="stack">
        <div className="row"><StatusBadge status={g.kycStatus} /> <Stars value={g.rating} count={g.ratingCount} /> {g.subscriptionActive ? <span className="badge ok">{t('ad.garages.subscribedUntil').replace('{date}', dateOnly(g.subscription.expiresAt))}</span> : <span className="badge danger">{t('ad.garages.noSubscription')}</span>}</div>
        <p style={{ margin: 0 }}>
          <b>{t('ad.garages.f.owner')}</b> {g.ownerFullName} · {g.owner?.phone}<br />
          <b>{t('ad.garages.f.dispatch')}</b> {g.phone}<br />
          <b>{t('ad.garages.f.citizenship')}</b> {g.citizenshipNumber || '—'} · <b>{t('ad.garages.f.panVat')}</b> {g.panVatNumber || '—'}<br />
          <b>{t('ad.garages.f.address')}</b> {g.address || '—'} {g.highway && `· ${g.highway}`}<br />
          <b>{t('ad.garages.f.specs')}</b> {g.specializations.map((s) => t(`spec.${s}`)).join(', ')}<br />
          <b>{t('ad.garages.f.baseRate')}</b> {money(g.baseInspectionRate)} · <b>{t('ad.garages.f.jobs')}</b> {g.stats?.jobsCompleted || 0}{g.avgResponseMinutes > 0 && t('ad.garages.f.avgResponse').replace('{n}', g.avgResponseMinutes)}<br />
          <b>{t('ad.garages.f.registered')}</b> {dateTime(g.createdAt)}
        </p>
        <div className="thumbs">
          <Doc file={g.documents?.citizenship} label={t('ad.garages.doc.citizenship')} />
          <Doc file={g.documents?.panVat} label="PAN/VAT" />
          {g.documents?.storefront?.map((f, i) => <Doc key={i} file={f} label={t('ad.garages.doc.storefront').replace('{n}', i + 1)} />)}
        </div>
        <LocationCheck g={g} />
        <label className="field">{t('ad.garages.note')}<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={g.kycNote || t('ad.garages.notePh')} /></label>
        <div className="row">
          {g.kycStatus !== 'verified' && <button className="btn ok" onClick={() => setStatus('verified')}><Check size={16} />{t('ad.garages.approve')}</button>}
          {g.kycStatus !== 'rejected' && <button className="btn danger" onClick={() => setStatus('rejected')}>{t('ad.garages.reject')}</button>}
          {g.kycStatus === 'verified' && <button className="btn danger" onClick={() => setStatus('suspended')}>{t('ad.garages.suspend')}</button>}
        </div>
        <hr />
        <div className="row">
          <label className="row nowrap" style={{ gap: 8, alignItems: 'flex-start' }}>
            <input type="checkbox" checked={g.homeServiceCertified} onChange={(e) => act(() => api.patch(`/admin/garages/${id}/kyc`, { homeServiceCertified: e.target.checked }), t('ad.garages.updated'))} />
            {t('ad.garages.homeCertified')} {g.rating < 4.7 && <small className="muted">{t('ad.garages.ratingBelow')}</small>}
          </label>
        </div>
        <div className="row">
          <small>{t('ad.garages.offlineSub')}</small>
          <button className="btn ghost sm" onClick={() => act(() => api.post(`/admin/garages/${id}/subscription`, { plan: 'monthly' }), t('ad.garages.monthAdded'))}>{t('ad.garages.addMonthly')}</button>
          <button className="btn ghost sm" onClick={() => act(() => api.post(`/admin/garages/${id}/subscription`, { plan: 'annual' }), t('ad.garages.yearAdded'))}>{t('ad.garages.addAnnual')}</button>
        </div>
        {data.recentJobs?.length > 0 && (
          <>
            <h3>{t('ad.garages.recentJobs')}</h3>
            <div className="table-wrap"><table><tbody>{data.recentJobs.map((j) => (
              <tr key={j._id}><td>{j.kind === 'sos' || j.kind === 'doorstep' ? t(`ad.kind.${j.kind}`) : j.kind}</td><td>{j.issueType ? t(`issue.${j.issueType}`) : j.serviceCategory ? t(`service.${j.serviceCategory}`) : ''}</td><td><StatusBadge status={j.status} /></td><td className="num">{j.invoice?.total ? money(j.invoice.total) : '—'}</td><td>{j.review?.rating ? '★'.repeat(j.review.rating) : ''}</td></tr>
            ))}</tbody></table></div>
          </>
        )}
      </div>
    </Modal>
  );
}

export default function AdminGarages() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'pending';
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const { data, loading, reload } = useApi(`/admin/garages?status=${status}&q=${encodeURIComponent(q)}`);

  return (
    <>
      <div className="page-head"><div><h1>{t('ad.garages.title')}</h1><p>{t('ad.garages.sub')}</p></div></div>
      <div className="card">
        <div className="row between mb" style={{ alignItems: 'stretch' }}>
          <div className="tabs" style={{ flex: '1 1 320px', marginBottom: 0 }}>{TABS.map(([k, l]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => setParams(k ? { status: k } : { status: '' })}>{t(l)}</button>)}</div>
          <input style={{ flex: '1 1 200px', maxWidth: 320 }} placeholder={t('ad.garages.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {loading && !data ? <Spinner /> : !data?.garages?.length ? <Empty icon={ShieldCheck} title={t('ad.garages.empty')} /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('ad.garage')}</th><th>{t('ad.owner')}</th><th>{t('ad.garages.th.highway')}</th><th>{t('ad.garages.th.specs')}</th><th>{t('ad.garages.th.subscription')}</th><th>{t('ad.garages.th.rating')}</th><th>{t('ad.garages.th.submitted')}</th><th>{t('ad.status')}</th><th /></tr></thead>
            <tbody>{data.garages.map((g) => (
              <tr key={g._id}>
                <td><b>{g.name}</b><br /><small>{g.phone}</small></td>
                <td>{g.ownerFullName}</td>
                <td>{g.highway || '—'}</td>
                <td><small>{g.specializations.map((s) => t(`spec.${s}`)).join(', ')}</small></td>
                <td>{g.subscriptionActive ? <span className="badge ok">{['monthly', 'annual'].includes(g.subscription.plan) ? t(`plan.${g.subscription.plan}`) : g.subscription.plan}</span> : <span className="badge">{t('ad.garages.none')}</span>}</td>
                <td><Stars value={g.rating} count={g.ratingCount} /></td>
                <td><small>{dateTime(g.createdAt)}</small></td>
                <td><StatusBadge status={g.kycStatus} /></td>
                <td><button className="btn sm primary" onClick={() => setOpenId(g._id)}>{t('ad.garages.review')}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {openId && <GarageDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}
