import { ExternalLink, ImageUp, Images, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { groupedKeys, labelFor, placeholdersIn } from '../../lib/contentGroups';
import { dictionaries } from '../../lib/i18n';

const SECTIONS = [
  ['slider', 'ad.content.sec.slider'],
  ['strip', 'ad.content.sec.strip'],
  ['how', 'ad.content.sec.how'],
  ['features', 'ad.content.sec.features'],
  ['why', 'ad.content.sec.why'],
  ['doorstep', 'ad.content.sec.doorstep'],
  ['garages', 'ad.content.sec.garages'],
];
const DEFAULT_SECTIONS = Object.fromEntries(SECTIONS.map(([k]) => [k, true]));
const GROUPS = groupedKeys();
const MAX = 600;

const toMap = (entries = []) => Object.fromEntries(entries.map((e) => [e.key, { en: e.en || '', ne: e.ne || '' }]));
const clean = (map) => Object.fromEntries(Object.entries(map).filter(([, v]) => v.en.trim() || v.ne.trim()).map(([k, v]) => [k, { en: v.en.trim(), ne: v.ne.trim() }]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function Toggle({ checked, onChange, label }) {
  return (
    <label className="cms-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="cms-switch" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

function TextRow({ k, value, onChange }) {
  const { t } = useI18n();
  const def = { en: dictionaries.en[k] ?? '', ne: dictionaries.ne[k] ?? '' };
  const edited = Boolean(value?.en || value?.ne);
  const long = Math.max(def.en.length, def.ne.length) > 60;
  const needs = placeholdersIn(def.en);
  const Field = long ? 'textarea' : 'input';
  const set = (lng) => (e) => onChange(k, { en: value?.en || '', ne: value?.ne || '', [lng]: e.target.value });
  return (
    <div className={`cms-row${edited ? ' edited' : ''}`}>
      <div className="cms-label">
        <b>{labelFor(k)}</b>
        {edited && <span className="cms-badge">{t('ad.content.changed')}</span>}
        {edited && (
          <button type="button" className="cms-reset" onClick={() => onChange(k, { en: '', ne: '' })} title={t('ad.content.resetTitle')}>
            <RotateCcw size={14} /> {t('ad.content.reset')}
          </button>
        )}
      </div>
      <div className="cms-inputs">
        <label className="field">{t('ad.content.english')}
          <Field rows={long ? 3 : undefined} maxLength={MAX} value={value?.en || ''} placeholder={def.en} onChange={set('en')} />
        </label>
        <label className="field">{t('ad.content.nepaliField')}
          <Field rows={long ? 3 : undefined} maxLength={MAX} lang="ne" value={value?.ne || ''} placeholder={def.ne || def.en} onChange={set('ne')} />
        </label>
      </div>
      {needs.length > 0 && <small className="cms-hint">{t('ad.content.keepHint').replace('{fields}', needs.join(t('ad.and')))}</small>}
    </div>
  );
}

export default function AdminContent() {
  const { t, applyContent } = useI18n();
  const { data, error, reload } = useApi('/content');
  const [saved, setSaved] = useState(null);
  const [texts, setTexts] = useState({});
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [autoplay, setAutoplay] = useState({ howSeconds: 4, featuresSeconds: 5, doorstepSeconds: 4.5 });
  const [query, setQuery] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [aboutImage, setAboutImage] = useState(null);

  const load = (c) => {
    const state = { texts: toMap(c?.entries), sections: { ...DEFAULT_SECTIONS, ...(c?.sections || {}) }, autoplay: { howSeconds: c?.autoplay?.howSeconds ?? 4, featuresSeconds: c?.autoplay?.featuresSeconds ?? 5, doorstepSeconds: c?.autoplay?.doorstepSeconds ?? 4.5 } };
    setSaved(state);
    setTexts(state.texts);
    setSections(state.sections);
    setAutoplay(state.autoplay);
    setAboutImage(c?.aboutImage || null);
  };
  useEffect(() => { if (data) load(data.content); }, [data]);

  const draft = { texts: clean(texts), sections, autoplay: { howSeconds: Number(autoplay.howSeconds), featuresSeconds: Number(autoplay.featuresSeconds), doorstepSeconds: Number(autoplay.doorstepSeconds) } };
  const dirty = saved && !same(draft, { ...saved, texts: clean(saved.texts) });

  // warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => GROUPS.map((g) => ({
    ...g,
    keys: g.keys.filter((k) => {
      if (onlyChanged && !(texts[k]?.en || texts[k]?.ne)) return false;
      if (!q) return true;
      return [labelFor(k), dictionaries.en[k], dictionaries.ne[k], texts[k]?.en, texts[k]?.ne, g.title].some((s) => s && String(s).toLowerCase().includes(q));
    }),
  })).filter((g) => g.keys.length), [q, onlyChanged, texts]);

  if (error && !saved) {
    return (
      <div className="card empty">
        <h3>{t('ad.content.loadError')}</h3>
        <p className="muted">{error}</p>
        <button type="button" className="btn primary" onClick={reload}>{t('ad.content.tryAgain')}</button>
      </div>
    );
  }
  if (!saved) return <Spinner />;

  const changeText = (k, v) => setTexts((prev) => ({ ...prev, [k]: v }));
  const changedCount = Object.keys(clean(texts)).length;

  const save = async () => {
    // a text whose built-in version has {amount} etc. must keep it, or the number disappears from the page
    for (const [k, v] of Object.entries(draft.texts)) {
      for (const lng of ['en', 'ne']) {
        const missing = v[lng] && placeholdersIn(dictionaries.en[k]).filter((p) => !v[lng].includes(p));
        if (missing && missing.length) return toast.error(t('ad.content.mustKeep').replace('{label}', labelFor(k)).replace('{lang}', lng === 'en' ? t('ad.content.english') : t('ad.content.nepali')).replace('{fields}', missing.join(t('ad.and'))));
      }
    }
    for (const key of ['howSeconds', 'featuresSeconds', 'doorstepSeconds']) {
      const v = Number(autoplay[key]);
      if (!Number.isFinite(v) || v < 2 || v > 20) return toast.error(t('ad.content.speedRange'));
    }
    setBusy(true);
    try {
      const body = {
        entries: Object.entries(draft.texts).map(([key, v]) => ({ key, en: v.en, ne: v.ne })),
        sections,
        autoplay: { howSeconds: Number(autoplay.howSeconds), featuresSeconds: Number(autoplay.featuresSeconds), doorstepSeconds: Number(autoplay.doorstepSeconds) },
      };
      const res = await api.put('/admin/content', body);
      load(res.content);
      applyContent(res.content); // the live site (this tab included) uses it straight away
      toast.success(t('ad.content.updated'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const discard = () => { setTexts(saved.texts); setSections(saved.sections); setAutoplay(saved.autoplay); };

  const uploadImage = async (file) => {
    if (file && !file.type.startsWith('image/')) return toast.error(t('ad.chooseImage'));
    setImgBusy(true);
    try {
      const fd = new FormData();
      if (file) fd.append('image', file);
      const res = await api.put('/admin/content/about-image', fd, { timeout: 120000 });
      setAboutImage(res.content.aboutImage);
      applyContent({ ...res.content });
      toast.success(file ? t('ad.content.picUpdated') : t('ad.content.picRemoved'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setImgBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('ad.content.title')}</h1>
          <p>{t('ad.content.sub')}</p>
        </div>
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
          <a className="btn" href="/" target="_blank" rel="noreferrer"><ExternalLink size={16} /> {t('ad.content.viewSite')}</a>
          <button type="button" className="btn primary" onClick={save} disabled={busy || !dirty}><Save size={16} /> {busy ? t('ad.saving') : t('ad.saveChanges')}</button>
        </div>
      </div>

      <div className="grid grid-2 mb">
        <div className="card stack">
          <h3>{t('ad.content.sections')}</h3>
          <p className="muted" style={{ margin: 0 }}>{t('ad.content.sectionsHint')}</p>
          <div className="cms-toggles">
            {SECTIONS.map(([k, label]) => <Toggle key={k} label={t(label)} checked={sections[k] !== false} onChange={(v) => setSections({ ...sections, [k]: v })} />)}
          </div>
          <div className="grid grid-2">
            <label className="field">{t('ad.content.howSeconds')}
              <input type="number" min="2" max="20" step="0.5" value={autoplay.howSeconds} onChange={(e) => setAutoplay({ ...autoplay, howSeconds: e.target.value })} />
            </label>
            <label className="field">{t('ad.content.featuresSeconds')}
              <input type="number" min="2" max="20" step="0.5" value={autoplay.featuresSeconds} onChange={(e) => setAutoplay({ ...autoplay, featuresSeconds: e.target.value })} />
            </label>
            <label className="field">{t('ad.content.doorstepSeconds')}
              <input type="number" min="2" max="20" step="0.5" value={autoplay.doorstepSeconds} onChange={(e) => setAutoplay({ ...autoplay, doorstepSeconds: e.target.value })} />
            </label>
          </div>
          <small className="muted">{t('ad.content.loopHint')}</small>
        </div>

        <div className="card stack">
          <h3>{t('ad.content.pictures')}</h3>
          <p className="muted" style={{ margin: 0 }}>{t('ad.content.picturesHint')}</p>
          <img className="cms-img" src={aboutImage?.url || '/slides/garage.svg'} alt={t('ad.content.picAlt')} />
          <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
            <label className="upload-row" style={{ flex: 1 }}>
              <ImageUp size={17} /><span>{imgBusy ? t('ad.uploading') : aboutImage ? t('ad.content.replacePic') : t('ad.content.uploadPic')}</span>
              <input type="file" accept="image/*" disabled={imgBusy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadImage(f); }} />
            </label>
            {aboutImage && <button type="button" className="btn" disabled={imgBusy} onClick={() => uploadImage(null)}><Trash2 size={16} /> {t('ad.content.remove')}</button>}
          </div>
          <Link className="btn" to="/admin/slides"><Images size={16} /> {t('ad.content.manageSlides')}</Link>
        </div>
      </div>

      <div className="card cms-texts">
        <div className="cms-tools">
          <h3 style={{ margin: 0 }}>{t('ad.content.texts')} <small className="muted">{t('ad.content.changedCount').replace('{n}', changedCount)}</small></h3>
          <label className="cms-search"><Search size={16} /><input type="search" placeholder={t('ad.content.searchPh')} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <Toggle label={t('ad.content.onlyChanged')} checked={onlyChanged} onChange={setOnlyChanged} />
        </div>

        {groups.length === 0 && <p className="muted center">{t('ad.content.noMatch')}</p>}
        {groups.map((g, i) => {
          const changed = g.keys.filter((k) => texts[k]?.en || texts[k]?.ne).length;
          return (
            <details key={g.id} className="cms-group" open={Boolean(q) || onlyChanged || i === 0}>
              <summary>
                <span><b>{g.title}</b><small>{g.where}</small></span>
                <span className="cms-count">{changed ? t('ad.content.groupChanged').replace('{n}', changed) : ''}{t('ad.content.groupTexts').replace('{n}', g.keys.length)}</span>
              </summary>
              <div className="cms-rows">
                {g.keys.map((k) => <TextRow key={k} k={k} value={texts[k]} onChange={changeText} />)}
              </div>
            </details>
          );
        })}
      </div>

      {dirty && (
        <div className="cms-savebar" role="status">
          <span>{t('ad.content.unsaved')}</span>
          <button type="button" className="btn" onClick={discard} disabled={busy}>{t('ad.content.discard')}</button>
          <button type="button" className="btn primary" onClick={save} disabled={busy}><Save size={16} /> {busy ? t('ad.saving') : t('ad.saveChanges')}</button>
        </div>
      )}
    </>
  );
}
