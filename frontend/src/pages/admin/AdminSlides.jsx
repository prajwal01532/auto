import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Images, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Slider from '../../components/Slider';
import { Empty, Modal, Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { DEFAULT_SLIDES } from '../../lib/defaultSlides';

const blank = { title: '', subtitle: '', ctaLabel: '', ctaLink: '', active: true };
const MAX_MB = 5;

function SlideForm({ initial = blank, existingUrl, submitLabel, onSubmit }) {
  const { t } = useI18n();
  const [form, setForm] = useState(initial);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(existingUrl || '');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.error(t('ad.chooseImage'));
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(t('ad.slides.tooBig').replace('{n}', MAX_MB));
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !existingUrl) return toast.error(t('ad.slides.needImage'));
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (file) fd.append('image', file);
      await onSubmit(fd);
      if (!existingUrl) { setForm(blank); setFile(null); setPreview(''); }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <label className="drop">
        {preview ? <img src={preview} alt={t('ad.slides.previewAlt')} /> : (<><ImagePlus size={28} /><b>{t('ad.slides.choose')}</b><small>{t('ad.slides.chooseHint').replace('{n}', MAX_MB)}</small></>)}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} aria-label={t('ad.slides.imageAria')} />
      </label>
      {preview && <small className="muted">{t('ad.slides.tapReplace')}</small>}
      <label className="field"><span>{t('ad.slides.fTitle')} <span className="hint">{t('ad.optional')}</span></span><input value={form.title} onChange={set('title')} maxLength={120} placeholder={t('ad.slides.titlePh')} /></label>
      <label className="field"><span>{t('ad.slides.fSubtitle')} <span className="hint">{t('ad.optional')}</span></span><input value={form.subtitle} onChange={set('subtitle')} maxLength={240} /></label>
      <div className="form-grid">
        <label className="field">{t('ad.slides.btnText')}<input value={form.ctaLabel} onChange={set('ctaLabel')} maxLength={40} placeholder={t('ad.slides.btnTextPh')} /></label>
        <label className="field">{t('ad.slides.btnLink')}<input value={form.ctaLink} onChange={set('ctaLink')} maxLength={300} placeholder={t('ad.slides.btnLinkPh')} /></label>
      </div>
      <label className="row nowrap" style={{ fontWeight: 600 }}>
        <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> {t('ad.slides.showOnSite')}
      </label>
      <button className="cta" disabled={busy}>{busy ? t('ad.uploading') : submitLabel}</button>
    </form>
  );
}

export default function AdminSlides() {
  const { t } = useI18n();
  const { data, loading, reload, setData } = useApi('/admin/slides');
  const [editing, setEditing] = useState(null);
  const slides = data?.slides || [];
  const live = slides.filter((s) => s.active);
  const [noteBefore, noteAfter = ''] = t('ad.slides.builtinNote').split('{b}');

  const create = async (fd) => { await api.post('/admin/slides', fd, { timeout: 120000 }); toast.success(t('ad.slides.added')); reload(); };
  const save = async (fd) => { await api.patch(`/admin/slides/${editing._id}`, fd, { timeout: 120000 }); toast.success(t('ad.slides.updated')); setEditing(null); reload(); };
  const toggle = async (s) => {
    try { const fd = new FormData(); fd.append('active', String(!s.active)); await api.patch(`/admin/slides/${s._id}`, fd); reload(); } catch (e) { toast.error(e.message); }
  };
  const remove = async (s) => {
    if (!window.confirm(t('ad.slides.confirmDelete'))) return;
    try { await api.delete(`/admin/slides/${s._id}`); toast.success(t('ad.slides.deleted')); reload(); } catch (e) { toast.error(e.message); }
  };
  const move = async (i, dir) => {
    const ids = slides.map((s) => s._id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try { setData(await api.put('/admin/slides/order', { ids })); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>{t('ad.slides.title')}</h1><p>{t('ad.slides.sub')}</p></div>
        <span className="badge brand">{t('ad.slides.liveCount').replace('{n}', live.length)}</span>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-title"><h3>{t('ad.slides.preview')}</h3></div>
            {live.length ? <Slider slides={live} /> : (
              <>
                <div className="banner info mb"><span className="msg"><Images size={18} className="icon-inline" /><span>{noteBefore}<b>{t('ad.slides.builtinCount').replace('{n}', DEFAULT_SLIDES.length)}</b>{noteAfter}</span></span></div>
                <Slider slides={DEFAULT_SLIDES} />
              </>
            )}
          </div>
          <div className="card">
            <div className="card-title"><h3>{t('ad.slides.all').replace('{n}', slides.length)}</h3></div>
            {loading && !data ? <Spinner /> : !slides.length ? <Empty icon={Images} title={t('ad.slides.empty')} /> : (
              <div>
                {slides.map((s, i) => (
                  <div key={s._id} className="slide-row" style={{ opacity: s.active ? 1 : 0.6 }}>
                    <img src={s.image.url} alt="" />
                    <div style={{ minWidth: 0 }}>
                      <b style={{ display: 'block', overflowWrap: 'anywhere' }}>{s.title || t('ad.slides.untitled')}</b>
                      <small className="muted">{s.subtitle || t('ad.slides.noSubtitle')}</small>
                      <div className="mt" style={{ marginTop: 6 }}><span className={`badge ${s.active ? 'ok' : ''}`}>{s.active ? t('ad.slides.live') : t('ad.slides.hidden')}</span></div>
                    </div>
                    <div className="actions">
                      <button className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('ad.slides.moveUp')}><ArrowUp size={15} /></button>
                      <button className="btn ghost sm" disabled={i === slides.length - 1} onClick={() => move(i, 1)} aria-label={t('ad.slides.moveDown')}><ArrowDown size={15} /></button>
                      <button className="btn ghost sm" onClick={() => toggle(s)}>{s.active ? <><EyeOff size={15} /> {t('ad.slides.hide')}</> : <><Eye size={15} /> {t('ad.slides.show')}</>}</button>
                      <button className="btn ghost sm" onClick={() => setEditing(s)}><Pencil size={15} /> {t('edit')}</button>
                      <button className="btn danger sm" onClick={() => remove(s)} aria-label={t('delete')}><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('ad.slides.add')}</h3></div>
          <SlideForm submitLabel={t('ad.slides.upload')} onSubmit={create} />
        </div>
      </div>

      {editing && (
        <Modal title={t('ad.slides.edit')} onClose={() => setEditing(null)}>
          <SlideForm
            initial={{ title: editing.title, subtitle: editing.subtitle, ctaLabel: editing.ctaLabel, ctaLink: editing.ctaLink, active: editing.active }}
            existingUrl={editing.image.url}
            submitLabel={t('ad.saveChanges')}
            onSubmit={save}
          />
        </Modal>
      )}
    </>
  );
}
