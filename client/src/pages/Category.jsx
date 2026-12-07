import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import api from '../services/api.js';
import SEO from '../components/SEO.jsx';
import NewsCard, { CardSkeleton } from '../components/NewsCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { useSite } from '../contexts/SiteContext.jsx';

export default function Category() {
  const { slug, sub } = useParams();
  const [sp, setSp] = useSearchParams();
  const page = +sp.get('page') || 1;
  const { categories } = useSite();
  const cat = categories.find((c) => c.slug === slug);
  const subc = cat?.subcategories.find((s) => s.slug === sub);
  const [data, setData] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    api.get('/news', { params: { category: slug, sub, page }, signal: controller.signal })
      .then((r) => setData(r.data))
      .catch((e) => { if (e.code !== 'ERR_CANCELED') setData({ items: [], page: 1, pages: 0, error: true }); });
    window.scrollTo(0, 0);
    return () => controller.abort();
  }, [slug, sub, page]);
  const isLatest = slug === 'latest';
  const title = isLatest ? 'সর্বশেষ' : subc ? `${cat.name} › ${subc.name}` : cat?.name || slug;
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <SEO title={title} description={isLatest ? "সব ক্যাটাগরির সর্বশেষ প্রকাশিত খবর" : cat?.description} />
      <h1 className="section-title text-2xl"><span>{title}</span></h1>
      {!data ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}</div>
        : data.error ? <p className="py-16 text-center text-red-600">খবর লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</p>
        : data.items.length === 0 ? <p className="py-16 text-center text-slate-500">এই বিভাগে এখনও কোনো খবর নেই।</p>
        : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{data.items.map((n) => <NewsCard key={n._id} n={n} />)}</div>}
      {data && !data.error && <Pagination page={data.page} pages={data.pages} onChange={(p) => setSp({ page: p })} />}
    </div>
  );
}
