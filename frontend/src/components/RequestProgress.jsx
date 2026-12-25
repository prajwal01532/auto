import { Ban, CheckCircle2, CreditCard, Navigation, Radio, ReceiptText, UserCheck, Wrench } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

// The real order of a request's life (see the backend's REQUEST_STATUS); cancelled/expired end it early.
const STEPS = [
  { status: 'awaiting_payment', key: 'pay', Icon: CreditCard },
  { status: 'open', key: 'offers', Icon: Radio },
  { status: 'assigned', key: 'assigned', Icon: UserCheck },
  { status: 'en_route', key: 'way', Icon: Navigation },
  { status: 'in_progress', key: 'work', Icon: Wrench },
  { status: 'invoiced', key: 'bill', Icon: ReceiptText },
  { status: 'completed', key: 'done', Icon: CheckCircle2 },
];
const ENDED = ['cancelled', 'expired'];

/** Work out the steps to show, which one is current, and whether the request ended early. */
function progressOf(request) {
  const status = request?.status || 'open';
  const history = (request?.timeline || []).map((e) => e.status);
  // requests that never needed an advance (e.g. offline SMS SOS) skip the payment step
  const hadPayment = status === 'awaiting_payment' || history.includes('awaiting_payment');
  const steps = hadPayment ? STEPS : STEPS.slice(1);
  const ended = ENDED.includes(status);
  let index = steps.findIndex((s) => s.status === status);
  if (ended) {
    // where it stopped: the furthest step it reached before ending
    const reached = steps.map((s, i) => (history.includes(s.status) ? i : -1));
    index = Math.max(0, ...reached);
  }
  if (index < 0) index = 0;
  return { steps, index, ended, status };
}

/**
 * Visual tracker of a request: where it is now and what happens next.
 * role: 'traveler' or 'garage' (changes the "what to do now" hint). compact: thin bar for lists.
 */
export default function RequestProgress({ request, role = 'traveler', compact = false }) {
  const { t } = useI18n();
  const { steps, index, ended, status } = progressOf(request);
  const current = steps[index];
  const counter = t('prog.counter').replace('{n}', index + 1).replace('{total}', steps.length);

  if (compact) {
    return (
      <div className={`rp-mini${ended ? ' ended' : ''}`} aria-label={`${counter}: ${t(`prog.${current.key}`)}`}>
        <div className="rp-segs" aria-hidden="true">
          {steps.map((s, i) => <i key={s.key} className={i < index || (i === index && status === 'completed') ? 'done' : i === index ? 'now' : ''} />)}
        </div>
        <small>{ended ? t(`status.${status}`) : `${counter} · ${t(`prog.${current.key}`)}`}</small>
      </div>
    );
  }

  const NowIcon = ended ? Ban : current.Icon;
  return (
    <div className={`card rp${ended ? ' ended' : ''}`}>
      <ol className="rp-steps" style={{ '--n': steps.length }}>
        {steps.map((s, i) => {
          const state = ended ? (i <= index ? 'stopped' : '') : i < index || status === 'completed' ? 'done' : i === index ? 'now' : '';
          const StepIcon = s.Icon;
          return (
            <li key={s.key} className={state} aria-current={i === index ? 'step' : undefined}>
              <span className="rp-dot"><StepIcon size={16} /></span>
              <span className="rp-label">{t(`prog.${s.key}`)}</span>
            </li>
          );
        })}
      </ol>
      <div className="rp-now" aria-live="polite">
        <span className="rp-now-icon"><NowIcon size={20} /></span>
        <div>
          <b>{ended ? t(`status.${status}`) : `${counter} · ${t(`prog.${current.key}`)}`}</b>
          <p>{t(`prog.${role === 'garage' ? 'g' : 't'}.${status}`)}</p>
        </div>
      </div>
    </div>
  );
}
