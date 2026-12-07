import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api.js';
import ArticleView from '../components/ArticleView.jsx';
import NotFound from './NotFound.jsx';
export default function Article() {
  const { slug } = useParams();
  const [d, setD] = useState(null);
  const [nf, setNf] = useState(false);
  useEffect(() => { setD(null); setNf(false); window.scrollTo(0, 0); api.get(`/news/${encodeURIComponent(slug)}`).then((r) => setD(r.data)).catch(() => setNf(true)); }, [slug]);
  if (nf) return <NotFound />;
  if (!d) return <div className="max-w-4xl mx-auto px-4 py-10 space-y-3"><div className="skeleton h-10" /><div className="skeleton h-64" /><div className="skeleton h-4" /><div className="skeleton h-4 w-3/4" /></div>;
  return <ArticleView {...d} />;
}
