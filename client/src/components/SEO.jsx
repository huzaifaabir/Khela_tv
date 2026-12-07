import { Helmet } from 'react-helmet-async';
import { useSite } from '../contexts/SiteContext.jsx';
import { asset } from '../services/api.js';
export default function SEO({ title, description, image, path, type = 'website', jsonLd }) {
  const { settings } = useSite();
  const name = settings?.site.siteName || 'Khela.tv';
  const full = title ? `${title} | ${name}` : `${name} — ${settings?.site.tagline || ''}`;
  const desc = description || settings?.site.description || '';
  const origin = window.location.origin;
  const img = image ? (asset(image).startsWith('http') ? asset(image) : origin + asset(image)) : origin + '/logo.png';
  const url = origin + (path ?? window.location.pathname);
  return (
    <Helmet>
      <title>{full}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      <meta property="og:type" content={type} /><meta property="og:title" content={title || name} /><meta property="og:description" content={desc} />
      <meta property="og:image" content={img} /><meta property="og:url" content={url} /><meta property="og:site_name" content={name} />
      <meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content={title || name} /><meta name="twitter:image" content={img} />
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}
