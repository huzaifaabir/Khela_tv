export default function BrandLoader({ fullScreen = false }) {
  return (
    <div className={`brand-loader ${fullScreen ? 'brand-loader-screen' : ''}`} role="status" aria-live="polite">
      <div className="brand-loader-mark">
        <span className="brand-loader-ring" aria-hidden="true" />
        <img src="/logo.png" alt="Khela.tv" className="brand-loader-logo" />
      </div>
    </div>
  );
}
