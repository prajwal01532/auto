import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

const AUTOPLAY_MS = 5000;

function Cta({ slide }) {
  if (!slide.ctaLabel || !slide.ctaLink) return null;
  return slide.ctaLink.startsWith('/')
    ? <Link className="btn primary sm" to={slide.ctaLink}>{slide.ctaLabel}</Link>
    : <a className="btn primary sm" href={slide.ctaLink} target="_blank" rel="noreferrer">{slide.ctaLabel}</a>;
}

/** Touch-swipeable, auto-playing image carousel. */
export default function Slider({ slides }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const startX = useRef(null);
  const count = slides.length;
  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (count < 2 || paused || reduce) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [count, paused]);

  if (!count) return null;

  const onTouchStart = (e) => { startX.current = e.touches[0].clientX; setPaused(true); };
  const onTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - (startX.current ?? 0);
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    startX.current = null;
    setPaused(false);
  };

  return (
    <div className="slider" role="region" aria-roledescription={t('cx.slider.carousel')} aria-label={t('cx.slider.label')}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(index - 1); if (e.key === 'ArrowRight') go(index + 1); }}>
      <div className="track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, i) => (
          <div key={s._id} className="slide" aria-hidden={i !== index} aria-roledescription={t('cx.slider.slide')} aria-label={t('cx.slider.position').replace('{n}', i + 1).replace('{total}', count)}>
            <img src={s.image.url} alt={s.title || ''} loading={i === 0 ? 'eager' : 'lazy'} draggable="false" />
            {(s.title || s.subtitle || s.ctaLabel) && (
              <div className="caption">
                {s.title && <h3>{s.title}</h3>}
                {s.subtitle && <p>{s.subtitle}</p>}
                {i === index && <Cta slide={s} />}
              </div>
            )}
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <button className="nav-btn prev" onClick={() => go(index - 1)} aria-label={t('cx.slider.prev')}><ChevronLeft size={20} /></button>
          <button className="nav-btn next" onClick={() => go(index + 1)} aria-label={t('cx.slider.next')}><ChevronRight size={20} /></button>
          <div className="dots">
            {slides.map((s, i) => <button key={s._id} className={i === index ? 'on' : ''} onClick={() => go(i)} aria-label={t('cx.slider.goTo').replace('{n}', i + 1)} aria-current={i === index} />)}
          </div>
        </>
      )}
    </div>
  );
}
