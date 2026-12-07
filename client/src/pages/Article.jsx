import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api.js';
import ArticleView from '../components/ArticleView.jsx';
import NotFound from './NotFound.jsx';
export default function Article() {
  const { slug } = useParams();
  const [d, setD] = useState(null);
  const [nf, setNf] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setD(null);
    setNf(false);
    setError(false);
    window.scrollTo(0, 0);
    api.get(`/news/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((r) => setD(r.data))
      .catch((e) => {
        if (e.code === 'ERR_CANCELED') return;
        if (e.response?.status === 404) setNf(true);
        else setError(true);
      });
    return () => controller.abort();
  }, [slug]);
  if (nf) return <NotFound />;
  if (error) return <p className="text-center py-20 text-red-600">খবরটি লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</p>;
  if (!d) return <div className="max-w-4xl mx-auto px-4 py-10 space-y-3"><div className="skeleton h-10" /><div className="skeleton h-64" /><div className="skeleton h-4" /><div className="skeleton h-4 w-3/4" /></div>;
  return <ArticleView {...d} />;
}
