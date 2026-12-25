/** Signature-style wordmark (script serif, no icon). `dark` = on a dark background (white text). */
export default function Logo({ dark = false }) {
  return (
    <span className="logo-lockup" style={{ color: dark ? '#fff' : 'var(--ink)' }}>
      <span className="wordmark">Sahayog Auto</span>
    </span>
  );
}
