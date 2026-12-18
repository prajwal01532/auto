/** Brand mark + wordmark. `dark` = on a dark background (white text). */
export default function Logo({ dark = true, size = 30, wordmark = true }) {
  return (
    <span className="logo-lockup" style={{ color: dark ? '#fff' : 'var(--ink)' }}>
      <img src="/favicon.svg" width={size} height={size} alt="" />
      {wordmark && <span className="wordmark">Sahayog<span>Auto</span></span>}
    </span>
  );
}
