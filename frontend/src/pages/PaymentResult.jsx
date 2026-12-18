import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { money } from '../lib/format';
import { Spinner } from '../components/ui';

export default function PaymentResult({ success }) {
  const [params] = useSearchParams();
  const { user, refresh } = useAuth();
  const [state, setState] = useState(success ? 'verifying' : 'failed');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const ran = useRef(false);

  useEffect(() => {
    if (!success || ran.current) return;
    ran.current = true;
    const data = params.get('data');
    if (!data) { setState('failed'); setError('Missing payment data'); return; }
    api.post('/payments/esewa/verify', { data })
      .then((res) => { setResult(res); setState('done'); refresh(); })
      .catch((e) => { setError(e.message); setState('failed'); });
  }, [success, params, refresh]);

  const back = result?.payment?.purpose === 'service' && result.payment.request ? `/app/requests/${result.payment.request}` : result?.payment?.purpose === 'subscription' ? '/garage/subscription' : homeFor(user);

  return (
    <div className="container narrow" style={{ paddingTop: '4rem' }}>
      <div className="card" style={{ textAlign: 'center' }}>
        {state === 'verifying' && (<><Spinner /><p>Verifying your eSewa payment…</p></>)}
        {state === 'done' && (
          <>
            <div style={{ fontSize: '3rem' }}>✅</div>
            <h2>Payment successful</h2>
            <p>{money(result.payment.amount)} · Ref {result.payment.refId || result.payment.transactionUuid}</p>
            <Link className="btn primary" to={back}>Continue</Link>
          </>
        )}
        {state === 'failed' && (
          <>
            <div style={{ fontSize: '3rem' }}>⚠️</div>
            <h2>Payment not completed</h2>
            <p className="muted">{error || 'The payment was cancelled or failed. You have not been charged.'}</p>
            <Link className="btn" to={homeFor(user)}>Back to dashboard</Link>
          </>
        )}
      </div>
    </div>
  );
}
