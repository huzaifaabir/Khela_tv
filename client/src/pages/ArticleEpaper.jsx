import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { asset } from '../services/api.js';
import { fmtDate } from '../utils/format.js';
import NotFound from './NotFound.jsx';

export default function ArticleEpaper() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setArticle(null); setNotFound(false); setError(false);
    api.get(`/news/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((res) => setArticle(res.data.article))
      .catch((e) => {
        if (e.code === 'ERR_CANCELED') return;
        if (e.response?.status === 404) setNotFound(true);
        else setError(true);
      });
    return () => controller.abort();
  }, [slug]);

  if (notFound) return <NotFound />;
  if (error) return <p className="py-20 text-center text-red-600">ই-পেপার তৈরি করা যায়নি। আবার চেষ্টা করুন।</p>;
  if (!article) return <div className="max-w-4xl mx-auto p-8 space-y-4"><div className="skeleton h-16" /><div className="skeleton h-72" /><div className="skeleton h-8" /><div className="skeleton h-4" /></div>;

  const author = article.authorName || 'খেলা টিভি নিউজ ডেস্ক';
  const designation = article.authorDesignation || '';
  const image = article.media?.type === 'image' && article.media.url ? asset(article.media.url) : '';

  return (
    <main className="epaper-shell mx-auto my-6 px-4">
      <div className="epaper-actions no-print">
        <Link to={`/news/${encodeURIComponent(article.slug)}`} className="btn-ghost"><i className="fa-solid fa-arrow-left" /> সংবাদে ফিরে যান</Link>
        <button onClick={() => window.print()} className="btn-primary"><i className="fa-solid fa-print" /> প্রিন্ট / PDF</button>
      </div>
      <article className="epaper-sheet">
        <header className="epaper-masthead">
          <img src="/logo.png" alt="Khela TV" className="epaper-logo" />
          <div className="epaper-date">{fmtDate(article.publishedAt, { hour: undefined, minute: undefined, hour12: undefined })}</div>
        </header>
        <div className="epaper-rule" />
        {image && <figure className="epaper-hero"><img src={image} alt={article.title} />{article.media?.caption && <figcaption>{article.media.caption}</figcaption>}</figure>}
        <h1 className="epaper-headline">{article.title}</h1>
        {article.subtitle && <p className="epaper-subtitle">{article.subtitle}</p>}
        <div className="epaper-byline">{author}{designation ? ` | ${designation}` : ''}</div>
        <div className="epaper-body ql-snow"><div className="ql-editor article-body" dangerouslySetInnerHTML={{ __html: article.content || '' }} /></div>
        <footer className="epaper-footer">খেলা টিভি • Khela TV</footer>
      </article>
    </main>
  );
}
