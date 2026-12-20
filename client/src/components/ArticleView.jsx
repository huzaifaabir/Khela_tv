import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from './SEO.jsx';
import NewsCard from './NewsCard.jsx';
import Sidebar from './Sidebar.jsx';
import AdSlot from './AdSlot.jsx';
const PhotoCardGenerator = lazy(() => import('./PhotoCardGenerator.jsx'));
import { useToast } from './Toast.jsx';
import { asset, videoThumbnail } from '../services/api.js';
import { useSite } from '../contexts/SiteContext.jsx';
import { fmtDate, catPath, newsPath, bn } from '../utils/format.js';

function normalizeNewsHtml(html = '') {
  return String(html).replace(/&nbsp;|&#160;|&#x0*a0;|\u00a0/gi, ' ');
}

function splitContentForAd(html = '') {
  const matches = Array.from(html.matchAll(/<\/p\s*>/gi));
  if (!matches.length) return [html, ''];
  const point = matches[Math.min(2, matches.length - 1)];
  const end = point.index + point[0].length;
  return [html.slice(0, end), html.slice(end)];
}

export default function ArticleView({ article: a, related = [], prev, next, preview }) {
  const { ads } = useSite();
  const showArticleAd = !preview && ads.some((ad) => ad.active && ad.position === 'article-inline');
  const [contentBeforeAd, contentAfterAd] = showArticleAd ? splitContentForAd(a.content) : [a.content, ''];
  const toast = useToast();
  const [photoCardOpen, setPhotoCardOpen] = useState(false);
  const shareOrigin = (import.meta.env.VITE_SHARE_ORIGIN || 'https://khela-tv.onrender.com').replace(/\/+$/, '');
  const url = `${shareOrigin}${newsPath(a.slug)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast.success('লিংক কপি হয়েছে'); } catch { toast.error('কপি করা যায়নি'); } };
  const mediaUrl = a.media?.type === 'image' ? asset(a.media.url) : '';
  const imageUrl = mediaUrl ? (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://') ? mediaUrl : window.location.origin + mediaUrl) : undefined;
  const authorName = [a.author?.firstName, a.author?.lastName].filter(Boolean).join(' ') || a.authorName || 'খেলা টিভি নিউজ ডেস্ক';
  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, description: a.subtitle || a.excerpt,
    image: imageUrl ? [imageUrl] : undefined,
    datePublished: a.publishedAt, dateModified: a.updatedAt, author: { '@type': 'Person', name: a.authorName },
    publisher: { '@type': 'Organization', name: 'Khela.tv', logo: { '@type': 'ImageObject', url: window.location.origin + '/logo.png' } },
    mainEntityOfPage: url, keywords: (a.keywords || []).join(', '),
  };
  return (
    <div className="max-w-7xl mx-auto px-4 py-6 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      {!preview && <SEO title={a.title} description={a.subtitle || a.excerpt} image={a.media?.type === 'image' ? a.media.url : undefined} path={newsPath(a.slug)} type="article" jsonLd={ld} />}
      <article className="min-w-0 max-w-full print-article">
        <div className="print-only-logo" aria-hidden="true"><img src="/logo.png" alt="Khela.tv" /></div>
        <nav className="meta mb-3 flex gap-2 items-center flex-wrap no-print">
          <Link to="/" className="hover:text-brand">হোম</Link> <i className="fa-solid fa-angle-right text-[9px]" />
          <Link to={catPath(a.category.slug)} className="hover:text-brand">{a.category.name}</Link>
          {a.subcategoryName && <><i className="fa-solid fa-angle-right text-[9px]" /><Link to={catPath(a.category.slug, a.subcategorySlug)} className="hover:text-brand">{a.subcategoryName}</Link></>}
        </nav>
        <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">{a.title}</h1>
        {a.subtitle && <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-300 mt-3">{a.subtitle}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-4 py-3 border-y border-slate-200 dark:border-night-line text-sm">
          <span className="inline-flex items-center gap-2 font-semibold">{a.author?.imageUrl ? <img src={asset(a.author.imageUrl)} alt="" className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-night-line" /> : <span className="w-8 h-8 rounded-full bg-slate-200 dark:bg-night-line inline-flex items-center justify-center"><i className="fa-solid fa-user text-slate-500" /></span>}<span>{authorName}{a.authorDesignation ? ',' : ''}</span>{a.authorDesignation && <span className="font-normal text-slate-600 dark:text-slate-300">{a.authorDesignation}</span>}</span>
          <span className="meta"><i className="fa-regular fa-clock" /> {fmtDate(a.publishedAt)}</span>
          <span className="meta"><i className="fa-regular fa-eye" /> {bn(a.views)} বার পঠিত</span>
        </div>
        <div className="flex gap-2 my-4 no-print flex-wrap">
          <a className="btn bg-[#1877F2] text-white" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}><i className="fa-brands fa-facebook-f" /> শেয়ার</a>
          <button onClick={copy} className="btn-ghost"><i className="fa-regular fa-copy" /> লিংক কপি</button>
          <button onClick={() => window.print()} className="btn-ghost"><i className="fa-solid fa-print" /> প্রিন্ট</button>
          <Link to={`${newsPath(a.slug)}/epaper`} className="btn-ghost"><i className="fa-regular fa-newspaper" /> Epaper</Link>
        </div>
        {a.media?.url && (
          <figure className="mb-6">
            {a.media.type === 'video' ? <video src={asset(a.media.url)} poster={a.media.thumbUrl ? asset(a.media.thumbUrl) : videoThumbnail(a.media.url)} controls preload="metadata" className="w-full rounded-xl bg-black" />
              : <img src={asset(a.media.url)} alt={a.media.caption || a.title} className="w-full rounded-xl" />}
            {a.media.caption && <figcaption className="meta mt-2 text-center">{a.media.caption}</figcaption>}
          </figure>
        )}
        <div className="ql-snow min-w-0 max-w-full"><div className="ql-editor article-body" dangerouslySetInnerHTML={{ __html: normalizeNewsHtml(contentBeforeAd) }} />{showArticleAd && <AdSlot position="article-inline" className="my-6 no-print" />}{showArticleAd && contentAfterAd && <div className="ql-editor article-body" dangerouslySetInnerHTML={{ __html: normalizeNewsHtml(contentAfterAd) }} />}</div>
        {a.keywords?.length > 0 && <div className="flex gap-2 flex-wrap mt-8">{a.keywords.map((k) => <Link key={k} to={`/search?q=${encodeURIComponent(k)}`} className="text-xs px-3 py-1 rounded-full bg-slate-200 dark:bg-night-line hover:bg-brand hover:text-white transition">#{k}</Link>)}</div>}
        {a.media?.type === 'image' && !preview && <div className="mt-5 no-print"><button onClick={() => setPhotoCardOpen((v) => !v)} className="btn-primary"><i className="fa-solid fa-panorama" /> ফটোকার্ড তৈরি করুন</button></div>}
        {photoCardOpen && <Suspense fallback={null}><PhotoCardGenerator article={a} onClose={() => setPhotoCardOpen(false)} /></Suspense>}
        {!preview && (prev || next) && (
          <div className="grid sm:grid-cols-2 gap-3 mt-8 no-print">
            {prev ? <Link to={newsPath(prev.slug)} className="card p-3 hover:border-brand"><span className="meta">← আগের খবর</span><p className="font-semibold line-clamp-2">{prev.title}</p></Link> : <span />}
            {next && <Link to={newsPath(next.slug)} className="card p-3 hover:border-brand sm:text-right"><span className="meta">পরের খবর →</span><p className="font-semibold line-clamp-2">{next.title}</p></Link>}
          </div>
        )}
        {related.length > 0 && <section className="mt-10 no-print"><h2 className="section-title"><span>সম্পর্কিত খবর</span></h2><div className="grid gap-5 sm:grid-cols-2">{related.map((n) => <NewsCard key={n._id} n={n} />)}</div></section>}
      </article>
      <Sidebar />
    </div>
  );
}
