import { Check, Copy, Download, ImageUp, QrCode } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useApi } from '../hooks/useApi';
import api from '../lib/api';
import { money } from '../lib/format';

const WALLETS = [
  { key: 'esewa', label: 'eSewa', color: '#60bb46' },
  { key: 'khalti', label: 'Khalti', color: '#5c2d91' },
];

function CopyBtn({ value, label }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(value)); } catch { /* older browsers: still show feedback */ }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return <button type="button" className="btn ghost sm" onClick={copy} aria-label={`Copy ${label}`}>{done ? <Check size={15} /> : <Copy size={15} />}{done ? 'Copied' : 'Copy'}</button>;
}

/** Cloudinary: force a download instead of opening the image. */
const downloadUrl = (url) => (url?.includes('/upload/') ? url.replace('/upload/', '/upload/fl_attachment/') : url);

/**
 * Pay the platform wallet by eSewa/Khalti QR, then submit the transaction ID (+ optional screenshot).
 * purpose: 'advance' | 'service' | 'subscription'
 */
export default function QrPay({ purpose, amount, currency = 'NPR', requestId, plan, submitLabel, onDone }) {
  const { data } = useApi('/settings/public');
  const s = data?.settings;
  const [wallet, setWallet] = useState('esewa');
  const [transactionId, setTransactionId] = useState('');
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const qr = s?.[`${wallet}Qr`]?.url;
  const number = s?.paymentNumber || '9749210465';
  const W = WALLETS.find((w) => w.key === wallet);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ purpose, wallet, transactionId, requestId, plan }).forEach(([k, v]) => v && fd.append(k, v));
      if (proof) fd.append('proof', proof);
      const res = await api.post('/payments/qr', fd, { timeout: 120000 });
      onDone?.(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="qrpay" onSubmit={submit}>
      <div className="qrpay-amount">
        <div><small>Amount to pay</small><span className="fare">{money(amount, currency)}</span></div>
        <CopyBtn value={amount} label="amount" />
      </div>

      <div className="seg" role="tablist" aria-label="Wallet">
        {WALLETS.map((w) => (
          <button key={w.key} type="button" role="tab" aria-selected={wallet === w.key} className={wallet === w.key ? 'on' : ''} onClick={() => setWallet(w.key)}>
            <span className="wallet-dot" style={{ background: w.color }} />{w.label}
          </button>
        ))}
      </div>

      <div className="qr-box">
        {qr ? <img src={qr} alt={`${W.label} QR code`} /> : <div className="qr-missing"><QrCode size={40} /><small>Send to the {W.label} ID below</small></div>}
      </div>

      <div className="wallet-id">
        <div style={{ minWidth: 0 }}>
          <small>{W.label} ID</small>
          <b>{number}</b>
          {s?.paymentName && <small>{s.paymentName}</small>}
        </div>
        <CopyBtn value={number} label="wallet number" />
      </div>
      {qr && <a className="btn ghost sm block" href={downloadUrl(qr)} download><Download size={15} /> Save QR to gallery</a>}

      <ol className="qr-steps">
        <li>Open your {W.label} app and scan the QR{qr ? ' (or choose it from your gallery)' : ''}, or send money to <b>{number}</b>.</li>
        <li>Pay exactly <b>{money(amount, currency)}</b>.</li>
        <li>Copy the transaction ID from the {W.label} receipt and paste it below.</li>
      </ol>

      <label className="field">Transaction ID
        <input value={transactionId} onChange={(e) => setTransactionId(e.target.value.trim())} placeholder={wallet === 'esewa' ? 'e.g. 0008ABC' : 'e.g. Ax7Kp2…'} required minLength={4} maxLength={60} autoComplete="off" />
      </label>
      <label className="upload-row">
        <ImageUp size={18} />
        <span>{proof ? proof.name : 'Add payment screenshot (recommended)'}</span>
        <input type="file" accept="image/*" onChange={(e) => setProof(e.target.files?.[0] || null)} />
      </label>

      <button className="cta" disabled={busy || transactionId.length < 4}>{busy ? 'Submitting…' : submitLabel || `I have paid ${money(amount, currency)}`}</button>
      <small className="muted center">We check every payment against our {W.label} statement. False payment details lead to cancellation and account suspension.</small>
    </form>
  );
}
