import { Navigation, QrCode, ReceiptText, Siren, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext';

const ICONS = [UserPlus, Siren, QrCode, Navigation, ReceiptText];

/**
 * "How it works" as a circular, auto-advancing diagram.
 * steps: [{ title, text }] (five items, matched to ICONS by position).
 * Plays in a loop. Clicking a step jumps to it and the loop carries on from there.
 */
export default function HowItWorks({ steps, seconds = 4 }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const count = steps.length;
  const stepMs = Math.round(seconds * 1000);

  useEffect(() => {
    if (count < 2) return undefined;
    const id = setTimeout(() => setActive((i) => (i + 1) % count), stepMs);
    return () => clearTimeout(id);
  }, [active, count, stepMs]);

  const pick = (i) => setActive(i);
  const Icon = ICONS[active % ICONS.length];
  const step = steps[active] || steps[0];
  const counter = t('step.counter').replace('{n}', active + 1).replace('{total}', count);
  // progress arc runs from the top node to the active one
  const C = 2 * Math.PI * 42;
  const fraction = active / count;

  return (
    <div className="hiw">
      <div className="hiw-circle">
        <div className="hiw-orbit" aria-hidden="true" />
        <div className="hiw-comet" aria-hidden="true"><span /></div>
        <svg className="hiw-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="42" className="track" />
          <circle cx="50" cy="50" r="42" className="progress" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - fraction) }} />
        </svg>

        {steps.map((s, i) => {
          const angle = (-90 + (360 / count) * i) * (Math.PI / 180);
          const NodeIcon = ICONS[i % ICONS.length];
          const state = i === active ? 'on' : i < active ? 'done' : '';
          return (
            <button key={s.title} type="button" className={`hiw-node ${state}`} onClick={() => pick(i)}
              style={{ left: `${50 + 42 * Math.cos(angle)}%`, top: `${50 + 42 * Math.sin(angle)}%` }}
              aria-label={`${t('step.label')} ${i + 1}: ${s.title}`} aria-current={i === active ? 'step' : undefined}>
              <NodeIcon size={22} />
              <b>{i + 1}</b>
            </button>
          );
        })}

        <div className="hiw-center" aria-live="polite">
          <div key={active} className="hiw-detail">
            <span className="hiw-icon"><Icon size={30} /></span>
            <span className="hiw-step">{counter}</span>
            <h3>{step.title}</h3>
          </div>
          <div className="hiw-timer" aria-hidden="true"><span key={active} style={{ animationDuration: `${stepMs}ms` }} /></div>
        </div>
      </div>

      <ol className="hiw-list">
        {steps.map((s, i) => (
          <li key={s.title} className={i === active ? 'on' : i < active ? 'done' : ''}>
            <button type="button" onClick={() => pick(i)}>
              <span className="n">{i + 1}</span>
              <span className="txt"><b>{s.title}</b><small>{s.text}</small></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
