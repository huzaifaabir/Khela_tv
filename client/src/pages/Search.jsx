import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api.js';
import SEO from '../components/SEO.jsx';
import NewsCard, { CardSkeleton } from '../components/NewsCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { bn } from '../utils/format.js';
export default function Search() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '', page = +sp.get('page') || 1;
  const [data, setData] = useState(null);
  useEffect(() => { setData(null); api.get('/search', { params: { q, page } }).then((r) => setData(r.data)); }, [q, page]);
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <SEO title={`সার্চ: ${q}`} />
      <h1 className="section-title text-2xl"><span>“{q}” এর ফলাফল</span>{data && <span className="text-sm font-normal text-slate-500">{bn(data.total)}টি খবর</span>}</h1>
      {!data ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}</div>
        : data.items.length === 0 ? <div className="py-20 text-center text-slate-500"><i className="fa-regular fa-face-frown text-4xl mb-3" /><p>কোনো খবর পাওয়া যায়নি। অন্য কীওয়ার্ড দিয়ে চেষ্টা করুন।</p></div>
        : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{data.items.map((n) => <NewsCard key={n._id} n={n} />)}</div>}
      {data && <Pagination page={data.page} pages={data.pages} onChange={(p) => setSp({ q, page: p })} />}
    </div>
  );
}
