import React, { useId, useState } from 'react';
import './WebsiteBrandCard.css';

function safeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function safeHexColor(value) {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : '';
}

export default function WebsiteBrandCard({ onAnalyze }) {
  const idPrefix = useId().replace(/:/g, '');
  const titleId = `website-brand-card-${idPrefix}-title`;
  const inputId = `website-brand-card-${idPrefix}-url`;
  const errorId = `website-brand-card-${idPrefix}-error`;
  const themeHeadingId = `website-brand-card-${idPrefix}-theme-heading`;
  const colorsHeadingId = `website-brand-card-${idPrefix}-colors-heading`;
  const sampleHeadingId = `website-brand-card-${idPrefix}-sample-heading`;
  const [url, setUrl] = useState('https://technergy.com.np');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const submittedUrl = url.trim();
    if (!submittedUrl) return;

    setLoading(true);
    setError('');
    setProfile(null);
    setImageFailed(false);

    try {
      if (typeof onAnalyze !== 'function') {
        throw new Error('Website analysis is not connected yet.');
      }
      const result = await onAnalyze(submittedUrl);
      if (result?.error) throw new Error(result.error);
      const returnedProfile = result?.profile && typeof result.profile === 'object'
        ? result.profile
        : result;
      if (!returnedProfile || typeof returnedProfile !== 'object' || Array.isArray(returnedProfile)) {
        throw new Error('No website profile was returned.');
      }
      setProfile(returnedProfile);
    } catch (analysisError) {
      setError(analysisError?.message || 'Could not analyze this website.');
    } finally {
      setLoading(false);
    }
  };

  const imageUrl = safeHttpUrl(profile?.imageUrl);
  const themeColor = safeHexColor(profile?.themeColor);
  const observedColors = Array.isArray(profile?.observedColors)
    ? profile.observedColors
      .map((color) => ({ ...color, hex: safeHexColor(color?.hex) }))
      .filter((color) => color.hex)
    : [];

  return (
    <section className="website-brand-card" aria-labelledby={titleId}>
      <header className="website-brand-card__header">
        <div>
          <p className="website-brand-card__eyebrow">Brand identity</p>
          <h2 id={titleId} className="website-brand-card__title">Inspect a brand website</h2>
          <p className="website-brand-card__intro">
            View identity details and colors found on the supplied website.
          </p>
        </div>
      </header>

      <form className="website-brand-card__form" onSubmit={handleSubmit}>
        <label className="website-brand-card__label" htmlFor={inputId}>Website URL</label>
        <div className="website-brand-card__input-row">
          <input
            id={inputId}
            className="website-brand-card__input"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://technergy.com.np"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
            disabled={loading}
            aria-describedby={error ? errorId : undefined}
          />
          <button className="website-brand-card__submit" type="submit" disabled={loading || !url.trim()}>
            {loading ? 'Inspecting…' : 'Analyze website'}
          </button>
        </div>
      </form>

      {loading && (
        <p className="website-brand-card__loading" role="status" aria-live="polite">
          <span className="website-brand-card__spinner" aria-hidden="true" />
          Inspecting the supplied website…
        </p>
      )}

      {error && <p id={errorId} className="website-brand-card__error" role="alert">{error}</p>}

      {profile && !loading && (
        <div className="website-brand-card__profile" aria-live="polite">
          {profile.offlinePreviewNote && <p className="website-brand-card__offline-note" role="note">{profile.offlinePreviewNote}</p>}
          <div className="website-brand-card__identity">
            <div className="website-brand-card__image-wrap" aria-label="Site image or icon">
              {imageUrl && !imageFailed ? (
                <img
                  className="website-brand-card__image"
                  src={imageUrl}
                  alt="Site image or icon"
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <span className="website-brand-card__image-empty" aria-label="No site image or icon available">—</span>
              )}
            </div>
            <div className="website-brand-card__identity-copy">
              <p className="website-brand-card__section-label">Site title</p>
              <h3 className="website-brand-card__site-title">{profile.title || 'No title found in the page metadata.'}</h3>
              <p className="website-brand-card__description">
                {profile.description || 'No description was found in the page metadata.'}
              </p>
              {safeHttpUrl(profile.sourceUrl) && <a className="website-brand-card__source-link" href={safeHttpUrl(profile.sourceUrl)} target="_blank" rel="noopener noreferrer">Open source website ↗</a>}
            </div>
          </div>

          <div className="website-brand-card__details">
            <section className="website-brand-card__detail-block" aria-labelledby={themeHeadingId}>
              <h4 id={themeHeadingId} className="website-brand-card__section-label">Theme color</h4>
              {themeColor ? (
                <div className="website-brand-card__theme-value">
                  <span className="website-brand-card__swatch" style={{ backgroundColor: themeColor }} aria-hidden="true" />
                  <code>{themeColor.toUpperCase()}</code>
                </div>
              ) : (
                <p className="website-brand-card__empty">No theme color was found in the page metadata.</p>
              )}
            </section>

            <section className="website-brand-card__detail-block" aria-labelledby={colorsHeadingId}>
              <h4 id={colorsHeadingId} className="website-brand-card__section-label">Observed site colors</h4>
              {observedColors.length ? (
                <ul className="website-brand-card__colors">
                  {observedColors.map((color, index) => (
                    <li className="website-brand-card__color" key={`${color.hex}-${index}`}>
                      <span className="website-brand-card__swatch" style={{ backgroundColor: color.hex }} aria-hidden="true" />
                      <code>{color.hex.toUpperCase()}</code>
                      {Number.isFinite(Number(color.occurrences)) && Number(color.occurrences) > 0 && (
                        <span className="website-brand-card__color-count">{Number(color.occurrences)} occurrences</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="website-brand-card__empty">No site colors were found in the fetched styles.</p>
              )}
            </section>
          </div>

          <section className="website-brand-card__sample" aria-labelledby={sampleHeadingId}>
            <h4 id={sampleHeadingId} className="website-brand-card__section-label">Page text sample</h4>
            {profile.pageSummaryText ? (
              <p className="website-brand-card__sample-text">{profile.pageSummaryText}</p>
            ) : (
              <p className="website-brand-card__empty">No page text sample was returned.</p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
