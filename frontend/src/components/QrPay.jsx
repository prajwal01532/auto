import { Check, Copy, Download, ImageUp, QrCode } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useI18n } from '../context/I18nContext';
import { useApi } from '../hooks/useApi';
import api from '../lib/api';
import { money } from '../lib/format';

const WALLETS = [
  { key: 'esewa', label: 'eSewa', color: '#60bb46' },
  { key: 'khalti', label: 'Khalti', color: '#5c2d91' },
];

/** label: the full, already translated aria-label. */
function CopyBtn({ value, label }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(value)); } catch { /* older browsers: still show feedback */ }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return <button type="button" className="btn ghost sm" onClick={copy} aria-label={label}>{done ? <Check size={15} /> : <Copy size={15} />}{done ? t('cx.qr.copied') : t('cx.qr.copy')}</button>;
}

/** Cloudinary: force a download instead of opening the image. */
const downloadUrl = (url) => (url?.includes('/upload/') ? url.replace('/upload/', '/upload/fl_attachment/') : url);

/**
 * Pay the platform wallet by eSewa/Khalti QR, then submit the transaction ID (+ optional screenshot).
 * purpose: 'advance' | 'service' | 'subscription'
 */
export default function QrPay({ purpose, amount, currency = 'NPR', requestId, plan, submitLabel, onDone }) {
  const { t } = useI18n();
  const { data } = useApi('/settings/public');
  const s = data?.settings;
  const [wallet, setWallet] = useState('esewa');
  const [transactionId, setTransactionId] = useState('');
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const qr = s?.[`${wallet}Qr`]?.url;
  const number = s?.paymentNumber || '9749210465';
  const W = WALLETS.find((w) => w.key === wallet);
  const step1 = t(qr ? 'cx.qr.step1Gallery' : 'cx.qr.step1').replace('{wallet}', W.label).split('{number}');
  const step2 = t('cx.qr.step2').split('{amount}');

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
        <div><small>{t('cx.qr.amountToPay')}</small><span className="fare">{money(amount, currency)}</span></div>
        <CopyBtn value={amount} label={t('cx.qr.copyAmount')} />
      </div>

      <div className="seg" role="tablist" aria-label={t('cx.qr.wallet')}>
        {WALLETS.map((w) => (
          <button key={w.key} type="button" role="tab" aria-selected={wallet === w.key} className={wallet === w.key ? 'on' : ''} onClick={() => setWallet(w.key)}>
            <span className="wallet-dot" style={{ background: w.color }} />{w.label}
          </button>
        ))}
      </div>

      <div className="qr-box">
        {qr ? <img src={qr} alt={t('cx.qr.qrAlt').replace('{wallet}', W.label)} /> : <div className="qr-missing"><QrCode size={40} /><small>{t('cx.qr.sendToId').replace('{wallet}', W.label)}</small></div>}
      </div>

      <div className="wallet-id">
        <div style={{ minWidth: 0 }}>
          <small>{W.label} ID</small>
          <b>{number}</b>
          {s?.paymentName && <small>{s.paymentName}</small>}
        </div>
        <CopyBtn value={number} label={t('cx.qr.copyNumber')} />
      </div>
      {qr && <a className="btn ghost sm block" href={downloadUrl(qr)} download><Download size={15} /> {t('cx.qr.saveQr')}</a>}

      <ol className="qr-steps">
        <li>{step1[0]}<b>{number}</b>{step1[1]}</li>
        <li>{step2[0]}<b>{money(amount, currency)}</b>{step2[1]}</li>
        <li>{t('cx.qr.step3').replace('{wallet}', W.label)}</li>
      </ol>

      <label className="field">{t('cx.qr.txnId')}
        <input value={transactionId} onChange={(e) => setTransactionId(e.target.value.trim())} placeholder={t('cx.qr.example').replace('{sample}', wallet === 'esewa' ? '0008ABC' : 'Ax7Kp2…')} required minLength={4} maxLength={60} autoComplete="off" />
      </label>
      <label className="upload-row">
        <ImageUp size={18} />
        <span>{proof ? proof.name : t('cx.qr.addProof')}</span>
        <input type="file" accept="image/*" onChange={(e) => setProof(e.target.files?.[0] || null)} />
      </label>

      <button className="cta" disabled={busy || transactionId.length < 4}>{busy ? t('cx.qr.submitting') : submitLabel || t('cx.qr.iPaid').replace('{amount}', money(amount, currency))}</button>
      <small className="muted center">{t('cx.qr.warning').replace('{wallet}', W.label)}</small>
    </form>
  );
}
