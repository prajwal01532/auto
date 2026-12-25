import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Images, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Slider from '../../components/Slider';
import { Empty, Modal, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { DEFAULT_SLIDES } from '../../lib/defaultSlides';

const blank = { title: '', subtitle: '', ctaLabel: '', ctaLink: '', active: true };
const MAX_MB = 5;

function SlideForm({ initial = blank, existingUrl, submitLabel, onSubmit }) {
  const [form, setForm] = useState(initial);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(existingUrl || '');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.error('Choose an image (JPG, PNG or WebP)');
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`Image must be under ${MAX_MB} MB`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !existingUrl) return toast.error('Choose an image for the slide');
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
        {preview ? <img src={preview} alt="Slide preview" /> : (<><ImagePlus size={28} /><b>Choose an image</b><small>JPG, PNG or WebP · landscape 1600×1000 works best · max {MAX_MB} MB</small></>)}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} aria-label="Slide image" />
      </label>
      {preview && <small className="muted">Tap the image to replace it.</small>}
      <label className="field"><span>Title <span className="hint">(optional)</span></span><input value={form.title} onChange={set('title')} maxLength={120} placeholder="e.g. 24/7 help on the Prithvi Highway" /></label>
      <label className="field"><span>Subtitle <span className="hint">(optional)</span></span><input value={form.subtitle} onChange={set('subtitle')} maxLength={240} /></label>
      <div className="form-grid">
        <label className="field">Button text<input value={form.ctaLabel} onChange={set('ctaLabel')} maxLength={40} placeholder="Get help" /></label>
        <label className="field">Button link<input value={form.ctaLink} onChange={set('ctaLink')} maxLength={300} placeholder="/login or https://…" /></label>
      </div>
      <label className="row nowrap" style={{ fontWeight: 600 }}>
        <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Show on the website
      </label>
      <button className="cta" disabled={busy}>{busy ? 'Uploading…' : submitLabel}</button>
    </form>
  );
}

export default function AdminSlides() {
  const { data, loading, reload, setData } = useApi('/admin/slides');
  const [editing, setEditing] = useState(null);
  const slides = data?.slides || [];
  const live = slides.filter((s) => s.active);

  const create = async (fd) => { await api.post('/admin/slides', fd, { timeout: 120000 }); toast.success('Slide added'); reload(); };
  const save = async (fd) => { await api.patch(`/admin/slides/${editing._id}`, fd, { timeout: 120000 }); toast.success('Slide updated'); setEditing(null); reload(); };
  const toggle = async (s) => {
    try { const fd = new FormData(); fd.append('active', String(!s.active)); await api.patch(`/admin/slides/${s._id}`, fd); reload(); } catch (e) { toast.error(e.message); }
  };
  const remove = async (s) => {
    if (!window.confirm('Delete this slide? The image is removed permanently.')) return;
    try { await api.delete(`/admin/slides/${s._id}`); toast.success('Slide deleted'); reload(); } catch (e) { toast.error(e.message); }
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
        <div><h1>Slider images</h1><p>Banner images shown on the home page. Visitors see active slides in this order.</p></div>
        <span className="badge brand">{live.length} live</span>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-title"><h3>Live preview</h3></div>
            {live.length ? <Slider slides={live} /> : (
              <>
                <div className="banner info mb"><span className="msg"><Images size={18} className="icon-inline" /><span>No slides of yours are live, so the home page shows these <b>{DEFAULT_SLIDES.length} built-in slides</b>. As soon as you upload a slide and keep it shown, yours replace them.</span></span></div>
                <Slider slides={DEFAULT_SLIDES} />
              </>
            )}
          </div>
          <div className="card">
            <div className="card-title"><h3>All slides ({slides.length})</h3></div>
            {loading && !data ? <Spinner /> : !slides.length ? <Empty icon={Images} title="No slides uploaded" /> : (
              <div>
                {slides.map((s, i) => (
                  <div key={s._id} className="slide-row" style={{ opacity: s.active ? 1 : 0.6 }}>
                    <img src={s.image.url} alt="" />
                    <div style={{ minWidth: 0 }}>
                      <b style={{ display: 'block', overflowWrap: 'anywhere' }}>{s.title || 'Untitled slide'}</b>
                      <small className="muted">{s.subtitle || 'No subtitle'}</small>
                      <div className="mt" style={{ marginTop: 6 }}><span className={`badge ${s.active ? 'ok' : ''}`}>{s.active ? 'Live' : 'Hidden'}</span></div>
                    </div>
                    <div className="actions">
                      <button className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
                      <button className="btn ghost sm" disabled={i === slides.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
                      <button className="btn ghost sm" onClick={() => toggle(s)}>{s.active ? <><EyeOff size={15} /> Hide</> : <><Eye size={15} /> Show</>}</button>
                      <button className="btn ghost sm" onClick={() => setEditing(s)}><Pencil size={15} /> Edit</button>
                      <button className="btn danger sm" onClick={() => remove(s)} aria-label="Delete"><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-title"><h3>Add a slide</h3></div>
          <SlideForm submitLabel="Upload slide" onSubmit={create} />
        </div>
      </div>

      {editing && (
        <Modal title="Edit slide" onClose={() => setEditing(null)}>
          <SlideForm
            initial={{ title: editing.title, subtitle: editing.subtitle, ctaLabel: editing.ctaLabel, ctaLink: editing.ctaLink, active: editing.active }}
            existingUrl={editing.image.url}
            submitLabel="Save changes"
            onSubmit={save}
          />
        </Modal>
      )}
    </>
  );
}
